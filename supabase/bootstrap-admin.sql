-- Run manually after migrations on a new project. Create and confirm the
-- first account in Supabase Auth first. Replace both placeholders below.
do $$
declare
  target_id uuid := '00000000-0000-0000-0000-000000000000';
  target_name text := 'REPLACE_ADMIN_NAME';
begin
  if target_id = '00000000-0000-0000-0000-000000000000'
     or target_name = 'REPLACE_ADMIN_NAME'
     or length(trim(target_name)) not between 1 and 150 then
    raise exception 'Set the Auth user ID and display name first';
  end if;
  lock table quiz.profiles in share row exclusive mode;
  if exists (select 1 from quiz.profiles) then
    raise exception 'First-time setup only. Profiles already exist';
  end if;
  insert into quiz.profiles(id,display_name,role)
    select id,trim(target_name),'admin' from auth.users
    where id=target_id and email is not null and email_confirmed_at is not null;
  if not found then
    raise exception 'Confirmed Auth user not found';
  end if;
end $$;
