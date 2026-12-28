begin;
create schema quiz;
revoke all on schema quiz from public,anon,authenticated;
set local search_path=quiz,pg_catalog;
create table profiles(id uuid primary key references auth.users,display_name text not null,role text not null check(role in ('admin','student')),status text default 'active' check(status in ('active','disabled')),created_at timestamptz default now(),updated_at timestamptz default now());
create table categories(id uuid primary key default gen_random_uuid(),name text unique not null,description text default '',created_at timestamptz default now(),updated_at timestamptz default now());
create table questions(id uuid primary key default gen_random_uuid(),category_id uuid not null references categories,content text not null,options jsonb not null check(jsonb_array_length(options)=4),correct_option_id text not null check(correct_option_id in ('A','B','C','D')),explanation text,practice_eligible boolean not null,archived_at timestamptz,created_at timestamptz default now(),updated_at timestamptz default now());
create index on questions(category_id,practice_eligible);
create table exams(id uuid primary key default gen_random_uuid(),title text not null,mode text check(mode in ('fixed','random')),category_id uuid references categories,question_count int check(question_count>0),duration_minutes int check(duration_minutes>0),passing_score numeric check(passing_score between 0 and 10),join_code text unique not null,start_at timestamptz not null,end_at timestamptz not null check(end_at>start_at),status text default 'draft' check(status in ('draft','published','closed')),release_results boolean default true,created_at timestamptz default now(),updated_at timestamptz default now());
create index on exams(status,end_at);
create table exam_questions(exam_id uuid references exams on delete cascade,question_id uuid references questions,primary key(exam_id,question_id));
create index on exam_questions(question_id);
create table attempts(id uuid primary key default gen_random_uuid(),user_id uuid not null references profiles,exam_id uuid not null references exams,started_at timestamptz default now(),expires_at timestamptz not null,submitted_at timestamptz,status text default 'in_progress' check(status in ('in_progress','submitted','expired')),score numeric,correct_count int,unique(user_id,exam_id));
create index on attempts(status,expires_at);
create index on attempts(exam_id);
create table attempt_questions(id uuid primary key default gen_random_uuid(),attempt_id uuid references attempts,position int,question_snapshot jsonb not null,selected_option_id text,flagged boolean default false,unique(attempt_id,position));
create table limits(bucket text primary key,hits int,until_at timestamptz);
do $$declare t text;begin
foreach t in array array['profiles','categories','questions','exams','exam_questions','attempts','attempt_questions','limits'] loop
execute format('alter table quiz.%I enable row level security',t);
end loop;end$$;

create function begin_exam(uid uuid,eid uuid) returns uuid language plpgsql set search_path=quiz,pg_catalog as $$
declare e exams; aid uuid; n int;
begin
if not exists(select from profiles where id=uid and role='student' and status='active') then return null;end if;
select * into e from exams where id=eid and status='published' and now()>=start_at and now()<end_at for share;
if not found then return null;end if;
insert into attempts(user_id,exam_id,expires_at) values(uid,eid,least(e.end_at,now()+make_interval(mins=>e.duration_minutes))) on conflict do nothing returning id into aid;
if aid is null then return (select id from attempts where user_id=uid and exam_id=eid);end if;
insert into attempt_questions(attempt_id,position,question_snapshot)
select aid,row_number() over(order by sort_key),jsonb_build_object('content',content,'options',(select jsonb_agg(value order by random()) from jsonb_array_elements(options)),'key',correct_option_id,'explanation',explanation)
from (select q.*,case when e.mode='random' then random() else row_number() over(order by q.created_at,q.id) end sort_key from questions q join exam_questions x on x.question_id=q.id where x.exam_id=eid and not practice_eligible order by sort_key limit e.question_count) pool;
get diagnostics n=row_count;
if n<>e.question_count then raise exception 'invalid pool';end if;
return aid;end$$;

create function finish(uid uuid,aid uuid,force_submit boolean) returns void language plpgsql set search_path=quiz,pg_catalog as $$
declare a attempts; hits int; total int;
begin
select * into a from attempts where id=aid and user_id=uid and status='in_progress' for update;
if not found or (not force_submit and a.expires_at>clock_timestamp()) then return;end if;
select count(*) filter(where selected_option_id=question_snapshot->>'key'),count(*) into hits,total from attempt_questions where attempt_id=aid;
update attempts set submitted_at=least(clock_timestamp(),expires_at),status=case when clock_timestamp()>=expires_at then 'expired' else 'submitted' end,correct_count=hits,score=round(10.0*hits/total,2) where id=aid;
end$$;
create function save_answer(uid uuid,aid uuid,qid uuid,choice text,flag boolean) returns boolean language plpgsql set search_path=quiz,pg_catalog as $$
declare a attempts;
begin
select * into a from attempts where id=aid and user_id=uid and status='in_progress' for update;
if not found then return false;end if;
if clock_timestamp()>=a.expires_at then perform finish(uid,aid,false);return false;end if;
update attempt_questions set selected_option_id=choice,flagged=flag where attempt_id=aid and id=qid and (choice is null or choice in ('A','B','C','D'));
return found;end$$;
revoke all on all functions in schema quiz from public,anon,authenticated;
revoke all on all tables in schema quiz from public,anon,authenticated;
commit;
