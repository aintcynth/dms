-- Links legacy tbl_users rows to Supabase Auth. Passwords live in auth.users from now on.
alter table tbl_users add column if not exists auth_id uuid unique references auth.users(id) on delete set null;

create or replace function public.current_level() returns int
language sql stable security definer set search_path = public as $$
  select case when user_level ~ '^\d+$' then user_level::int end from tbl_users where auth_id = auth.uid() limit 1
$$;

-- 1 -> A, 26 -> Z, 27 -> AA
create or replace function public.alpha_suffix(n int) returns text language plpgsql immutable as $$
declare s text := ''; m int := n;
begin while m > 0 loop m := m - 1; s := chr(65 + m % 26) || s; m := m / 26; end loop; return s; end $$;

-- Atomic control numbers (yy-nnnn). parent => related document: same number, next letter (26-0001-A).
create or replace function public.register_incoming(p jsonb, parent int default null)
returns tbl_incoming language plpgsql as $$
declare yy text := to_char(now() at time zone 'Asia/Manila', 'YY'); seq int; r tbl_incoming; b tbl_incoming;
begin
  perform pg_advisory_xact_lock(hashtext('tbl_incoming'));
  if parent is null then
    select coalesce(max(nullif(ind_ctrlseries, '')::int), 0) + 1 into seq from tbl_incoming where ind_ctrlyear = yy;
    insert into tbl_incoming (ind_ctrlyear, ind_ctrlseries, ind_ctrlnum, ind_docalp, ind_doctyp, ind_docsub, ind_docfrm,
      ind_docsrc, ind_docrec, ind_docdte, ind_docloc, ind_docded, ind_docdod, ind_docres, ind_docrem)
    values (yy, lpad(seq::text, 4, '0'), yy || '-' || lpad(seq::text, 4, '0'), '', p->>'doctyp', p->>'docsub', p->>'docfrm',
      p->>'docsrc', p->>'docrec', p->>'docdte', p->>'docloc', p->>'docded', p->>'docdod', 'No', '')
    returning * into r;
  else
    select * into b from tbl_incoming where ind_id = parent;
    if not found then raise exception 'Parent document not found'; end if;
    insert into tbl_incoming (ind_ctrlyear, ind_ctrlseries, ind_ctrlnum, ind_docalp, ind_doctyp, ind_docsub, ind_docfrm,
      ind_docsrc, ind_docrec, ind_docdte, ind_docloc, ind_docded, ind_docdod, ind_docres, ind_docrem)
    values (b.ind_ctrlyear, b.ind_ctrlseries, b.ind_ctrlnum,
      public.alpha_suffix((select count(*) from tbl_incoming where ind_ctrlnum = b.ind_ctrlnum and coalesce(ind_docalp, '') <> '')::int + 1),
      p->>'doctyp', p->>'docsub', coalesce(nullif(p->>'docfrm', ''), b.ind_docfrm), coalesce(nullif(p->>'docsrc', ''), b.ind_docsrc),
      p->>'docrec', p->>'docdte', coalesce(nullif(p->>'docloc', ''), b.ind_docloc), 'No', '', 'No', '')
    returning * into r;
  end if;
  return r;
end $$;

-- Outgoing: control number yy-nnnn, plus a per-document-type running number per year.
create or replace function public.register_outgoing(p jsonb)
returns tbl_outgoing language plpgsql as $$
declare yy text := to_char(now() at time zone 'Asia/Manila', 'YY'); seq int; num int; r tbl_outgoing;
begin
  perform pg_advisory_xact_lock(hashtext('tbl_outgoing'));
  select coalesce(max(nullif(oud_ctrlseries, '')::int), 0) + 1 into seq from tbl_outgoing where oud_ctrlyear = yy;
  select coalesce(max(oud_docnum), 0) + 1 into num from tbl_outgoing where oud_doctype = p->>'doctype' and oud_ctrlyear = yy;
  insert into tbl_outgoing (oud_ctrlyear, oud_ctrlseries, oud_ctrlnum, oud_doctype, oud_docnum, oud_doccnt, oud_docsub, oud_docdte, oud_docloc, oud_docsnt)
  values (yy, lpad(seq::text, 4, '0'), yy || '-' || lpad(seq::text, 4, '0'), p->>'doctype', num, num::text, p->>'docsub', p->>'docdte', p->>'docloc', '')
  returning * into r;
  return r;
end $$;

-- Row level security. Levels: 1 super admin, 2 admin, 3 user. Any known user reads/writes documents; only level 1 deletes.
alter table tbl_incoming enable row level security;
alter table tbl_outgoing enable row level security;
alter table tbl_users enable row level security;

create policy inc_select on tbl_incoming for select to authenticated using (public.current_level() is not null);
create policy inc_insert on tbl_incoming for insert to authenticated with check (public.current_level() is not null);
create policy inc_update on tbl_incoming for update to authenticated using (public.current_level() is not null);
create policy inc_delete on tbl_incoming for delete to authenticated using (public.current_level() = 1);

create policy out_select on tbl_outgoing for select to authenticated using (public.current_level() is not null);
create policy out_insert on tbl_outgoing for insert to authenticated with check (public.current_level() is not null);
create policy out_update on tbl_outgoing for update to authenticated using (public.current_level() is not null);
create policy out_delete on tbl_outgoing for delete to authenticated using (public.current_level() = 1);

create policy usr_select on tbl_users for select to authenticated using (public.current_level() is not null);
create policy usr_write on tbl_users for all to authenticated using (public.current_level() = 1) with check (public.current_level() = 1);

-- Password hashes must never reach the browser. Drop user_pword once all users are imported.
revoke all on tbl_users, tbl_incoming, tbl_outgoing from anon;
revoke select on tbl_users from authenticated;
grant select (user_id, user_uname, user_level, user_fname, user_mname, user_minitial, user_lname, user_position, user_desig, user_unit, auth_id) on tbl_users to authenticated;

-- Private bucket for scans (PDF/PNG/JPEG/WebP, 10 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('scans', 'scans', false, 10485760, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;
create policy scans_select on storage.objects for select to authenticated using (bucket_id = 'scans' and public.current_level() is not null);
create policy scans_insert on storage.objects for insert to authenticated with check (bucket_id = 'scans' and public.current_level() is not null);
