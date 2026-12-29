begin;
alter table quiz.questions
  drop constraint if exists questions_options_check,
  drop constraint if exists questions_correct_option_id_check,
  add constraint question_choice_count check(jsonb_array_length(options)>=2),
  add constraint question_answer_present check (
    correct_option_id ~ '^[A-Z]+$' and
    options @> jsonb_build_array(jsonb_build_object('id',correct_option_id))
  );

-- One-based ordinality, like spreadsheet columns A ... Z, AA ... AZ, BA ...
create function quiz.choice_label(n integer) returns text
language plpgsql immutable strict set search_path=pg_catalog as $$
declare result text := '';
begin
  while n>0 loop
    result:=chr(65+(n-1)%26)||result;
    n:=(n-1)/26;
  end loop;
  return result;
end $$;
revoke all on function quiz.choice_label(integer) from public,anon,authenticated;

create or replace function quiz.save_answer(uid uuid,aid uuid,qid uuid,choice text,flag boolean)
returns boolean language plpgsql set search_path=quiz,pg_catalog as $$
declare a attempts;
begin
  select * into a from attempts where id=aid and user_id=uid and status='in_progress' for update;
  if not found then return false; end if;
  if clock_timestamp()>=a.expires_at then perform finish(uid,aid,false);return false;end if;
  update attempt_questions set selected_option_id=choice,flagged=flag
    where attempt_id=aid and id=qid and
      (choice is null or (question_snapshot->'options') @>
        jsonb_build_array(jsonb_build_object('id',choice)));
  return found;
end $$;

create or replace function quiz.begin_exam(uid uuid,eid uuid) returns uuid
language plpgsql set search_path=quiz,pg_catalog as $$
declare
 e exams; aid uuid; serial_no int; pool_size int; picked int[]; initial int[];
 k int; j int;
begin
 if not exists(select from profiles where id=uid and role='student' and status='active') then return null; end if;
 select * into e from exams where id=eid and status='published'
   and now()>=start_at and now()<end_at for update;
 if not found then return null; end if;
 select id into aid from attempts where user_id=uid and exam_id=eid;
 if found then return aid; end if;
 select coalesce(max(paper_number),0)+1 into serial_no from attempts where exam_id=eid;
 if e.editor is null then
   aid:=begin_legacy_exam(uid,eid);
   update attempts set paper_number=serial_no where id=aid;
   return aid;
 end if;
 if e.editor->>'paperCodes'='false' then serial_no:=null; end if;
 k:=e.question_count;
 pool_size:=jsonb_array_length(e.editor->'cards');
 if k>pool_size then raise exception 'Invalid exam pool'; end if;
 select array_agg(n order by n) into picked from (
   select n from generate_series(1,pool_size) n
   order by case when e.mode='random' then random() else n end limit k
 ) r;
 if e.mode='random' and pool_size>k then
   initial:=picked;
   while exists(select from attempts where exam_id=eid and paper_set=picked) loop
     j:=k;
     while j>0 and picked[j]=pool_size-k+j loop j:=j-1; end loop;
     if j=0 then
       picked:=array(select generate_series(1,k));
     else
       picked[j]:=picked[j]+1;
       for pos in (j+1)..k loop picked[pos]:=picked[pos-1]+1; end loop;
     end if;
     exit when picked=initial;
   end loop;
 end if;
 insert into attempts(user_id,exam_id,expires_at,paper_number,paper_set)
 values(uid,eid,least(e.end_at,now()+make_interval(mins=>e.duration_minutes)),serial_no,picked)
 returning id into aid;
 insert into attempt_questions(attempt_id,position,question_snapshot)
 select aid,row_number() over(order by case when (e.editor->>'shuffle')::boolean then random() else n end),
 jsonb_build_object('content',card->>'content','key',card->>'key','explanation',card->>'explanation',
 'options',(select jsonb_agg(jsonb_build_object('id',choice_label(idx::int),'text',answer)
 order by case when (e.editor->>'mixOptions')::boolean then random() else idx end)
 from jsonb_array_elements_text(card->'answers') with ordinality as o(answer,idx)))
 from (select n,e.editor->'cards'->(n-1) as card from unnest(picked) n) selected;
 return aid;
end $$;
commit;
