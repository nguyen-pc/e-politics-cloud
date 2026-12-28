begin;
alter table quiz.profiles add column student_code text unique
  check(student_code is null or (role='student' and student_code ~ '^[A-Z0-9][A-Z0-9_-]{3,31}$'));
create sequence quiz.student_numbers;
create function quiz.assign_student_code() returns trigger language plpgsql
set search_path=quiz,pg_catalog as $$
declare n text;
begin
 if new.role='student' and new.student_code is null then
  loop
   n:=nextval('quiz.student_numbers')::text;
   new.student_code:='CSM'||lpad(n,greatest(4,length(n)),'0');
   exit when not exists(select 1 from profiles where student_code=new.student_code);
  end loop;
 end if;
 return new;
end$$;
revoke all on function quiz.assign_student_code() from public,anon,authenticated;
create trigger assign_student before insert on quiz.profiles for each row execute function quiz.assign_student_code();
do $$declare r record; n text;
begin
 for r in select id from quiz.profiles where role='student' order by created_at,id loop
  n:=nextval('quiz.student_numbers')::text;
  update quiz.profiles set student_code='CSM'||lpad(n,greatest(4,length(n)),'0') where id=r.id;
 end loop;
end$$;

alter table quiz.attempts add column exit_events uuid[] not null default '{}' check(cardinality(exit_events)<=3);
create function quiz.record_exit(uid uuid,aid uuid,event_id uuid) returns void
language plpgsql set search_path=quiz,pg_catalog as $$
declare a attempts;
begin
 select * into a from attempts where id=aid and user_id=uid and status='in_progress' for update;
 if not found or event_id is null or event_id=any(a.exit_events) then return; end if;
 if clock_timestamp()>=a.expires_at then perform finish(uid,aid,false); return;end if;
 update attempts set exit_events=array_append(exit_events,event_id) where id=aid;
 if cardinality(a.exit_events)=2 then perform finish(uid,aid,true);end if;
end$$;
revoke all on function quiz.record_exit(uuid,uuid,uuid) from public,anon,authenticated;
commit;