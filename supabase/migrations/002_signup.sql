-- Self sign-up. New accounts start at level 0 (pending) and see no documents until a super admin sets level 1-3.
create or replace function public.current_level() returns int
language sql stable security definer set search_path = public as $$
  select case when user_level ~ '^[1-9][0-9]*$' then user_level::int end from tbl_users where auth_id = auth.uid() limit 1
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into tbl_users (auth_id, user_uname, user_level, user_fname, user_mname, user_minitial, user_lname, user_position, user_desig, user_unit)
  values (new.id, new.email, '0', m->>'fname', '', coalesce(m->>'minitial', ''), m->>'lname',
          coalesce(m->>'position', ''), coalesce(m->>'desig', ''), coalesce(m->>'unit', ''));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- A pending user must be able to read their own row (to see the "waiting for approval" screen).
create policy usr_self on tbl_users for select to authenticated using (auth_id = auth.uid());

-- Make yourself the first super admin (run once with your own email):
-- update tbl_users set user_level = '1' where user_uname = 'you@example.com';

-- Newer Supabase projects do not auto-grant new public tables to API roles. Grant explicitly (RLS still applies).
grant select, insert, update, delete on tbl_incoming, tbl_outgoing to authenticated;
grant insert, update, delete on tbl_users to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.register_incoming(jsonb, int), public.register_outgoing(jsonb), public.current_level() to authenticated;
