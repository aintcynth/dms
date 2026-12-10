-- Outgoing "Insert": a related document keeps the parent's control number AND document number, and takes two letters:
--   oud_alphaseries  -> control number letter   26-0001-A, -B ...   (shared control number)
--   oud_alphanum     -> document number letter  Memorandum 5-A, 5-B ... (shared document number)
-- Counting existing lettered siblings continues legacy chains that started at A.
drop function if exists public.register_outgoing(jsonb);

create or replace function public.register_outgoing(p jsonb, parent int default null)
returns tbl_outgoing language plpgsql as $$
declare yy text := to_char(now() at time zone 'Asia/Manila', 'YY'); seq int; num int; r tbl_outgoing; b tbl_outgoing;
begin
  perform pg_advisory_xact_lock(hashtext('tbl_outgoing'));
  if parent is null then
    select coalesce(max(nullif(oud_ctrlseries, '')::int), 0) + 1 into seq from tbl_outgoing where oud_ctrlyear = yy;
    select coalesce(max(oud_docnum), 0) + 1 into num from tbl_outgoing where oud_doctype = p->>'doctype' and oud_ctrlyear = yy;
    insert into tbl_outgoing (oud_ctrlyear, oud_ctrlseries, oud_ctrlnum, oud_alphaseries, oud_doctype, oud_docnum, oud_alphanum, oud_doccnt, oud_docsub, oud_docdte, oud_docloc, oud_docsnt)
    values (yy, lpad(seq::text, 4, '0'), yy || '-' || lpad(seq::text, 4, '0'), '', p->>'doctype', num, '', num::text, p->>'docsub', p->>'docdte', p->>'docloc', '')
    returning * into r;
  else
    select * into b from tbl_outgoing where oud_id = parent;
    if not found then raise exception 'Parent document not found'; end if;
    insert into tbl_outgoing (oud_ctrlyear, oud_ctrlseries, oud_ctrlnum, oud_alphaseries, oud_doctype, oud_docnum, oud_alphanum, oud_doccnt, oud_docsub, oud_docdte, oud_docloc, oud_docsnt)
    values (b.oud_ctrlyear, b.oud_ctrlseries, b.oud_ctrlnum,
      public.alpha_suffix((select count(*) from tbl_outgoing where oud_ctrlnum = b.oud_ctrlnum and coalesce(oud_alphaseries, '') <> '')::int + 1),
      b.oud_doctype, b.oud_docnum,
      public.alpha_suffix((select count(*) from tbl_outgoing where oud_ctrlyear = b.oud_ctrlyear and oud_doctype = b.oud_doctype and oud_docnum = b.oud_docnum and coalesce(oud_alphanum, '') <> '')::int + 1),
      b.oud_doccnt, p->>'docsub', coalesce(nullif(p->>'docdte', ''), b.oud_docdte), p->>'docloc', '')
    returning * into r;
  end if;
  return r;
end $$;

grant execute on function public.register_outgoing(jsonb, int) to authenticated;
