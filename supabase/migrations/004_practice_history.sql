begin;
create table quiz.practice_history (
  user_id uuid not null references quiz.profiles(id) on delete cascade,
  id uuid not null,
  completed_at timestamptz not null default now(),
  topics text[] not null,
  total int not null check (total between 1 and 200),
  correct int not null check (correct between 0 and total),
  questions jsonb not null check (jsonb_array_length(questions)=total),
  primary key (user_id,id)
);
create index practice_history_recent on quiz.practice_history(user_id,completed_at desc,id);
alter table quiz.practice_history enable row level security;
revoke all on quiz.practice_history from public,anon,authenticated;
commit;
