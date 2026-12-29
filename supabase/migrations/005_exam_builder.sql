begin;
alter table quiz.exams
 add column editor jsonb,
 add column revision integer not null default 0,
 add column exit_limit integer default 2 check(exit_limit between 0 and 9),
 add column auto_submit boolean not null default true,
 add column show_answers boolean not null default false,
 add column description text not null default '';
alter table quiz.attempts
 add column paper_number integer,
 add column paper_set int[],
 add constraint paper_number_per_exam unique(exam_id,paper_number),
 drop constraint if exists attempts_exit_events_check;
create index paper_sets on quiz.attempts(exam_id,paper_set);

-- Keep the old question source for exams that predate the editor.
alter function quiz.begin_exam(uuid,uuid) rename to begin_legacy_exam;
create function quiz.begin_exam(uid uuid,eid uuid) returns uuid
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
 -- After a collision walk the combinations in order, wrapping only if exhausted.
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
 'options',(select jsonb_agg(jsonb_build_object('id',substr('ABCD',idx::int,1),'text',answer)
 order by case when (e.editor->>'mixOptions')::boolean then random() else idx end)
 from jsonb_array_elements_text(card->'answers') with ordinality as o(answer,idx)))
 from (select n,e.editor->'cards'->(n-1) as card from unnest(picked) n) selected;
 return aid;
end $$;
revoke all on function quiz.begin_exam(uuid,uuid) from public,anon,authenticated;

create or replace function quiz.record_exit(uid uuid,aid uuid,event_id uuid) returns void
language plpgsql set search_path=quiz,pg_catalog as $$
declare a attempts; e exams;
begin
 select * into a from attempts where id=aid and user_id=uid and status='in_progress' for update;
 if not found or event_id is null or event_id=any(a.exit_events) then return;end if;
 if clock_timestamp()>=a.expires_at then perform finish(uid,aid,false); return;end if;
 select * into e from exams where id=a.exam_id;
 if e.exit_limit is null or cardinality(a.exit_events)>=e.exit_limit+1 then return; end if;
 update attempts set exit_events=array_append(exit_events,event_id) where id=aid;
 if e.auto_submit and cardinality(a.exit_events)=e.exit_limit then perform finish(uid,aid,true);end if;
end$$;
commit;
