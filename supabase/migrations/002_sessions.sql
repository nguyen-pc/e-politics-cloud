begin;
create table quiz.sessions (
  token_hash text primary key,
  user_id uuid not null references quiz.profiles(id) on delete cascade,
  expires_at timestamptz not null
);
create index sessions_by_user on quiz.sessions(user_id);
create index sessions_by_expiry on quiz.sessions(expires_at);
alter table quiz.sessions enable row level security;
revoke all on quiz.sessions from public,anon,authenticated;
commit;