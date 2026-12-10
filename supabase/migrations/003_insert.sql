-- Related ("Insert") documents keep the parent's control number and take the next letter: 26-0001-A, -B ... -Z, -AA.
-- Counting every sibling that already has a letter works for new data and for legacy chains that started at A.
-- Now also stores the deadline fields for related documents.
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
      coalesce(nullif(p->>'doctyp', ''), b.ind_doctyp), p->>'docsub',
      coalesce(nullif(p->>'docfrm', ''), b.ind_docfrm), coalesce(nullif(p->>'docsrc', ''), b.ind_docsrc),
      p->>'docrec', p->>'docdte', coalesce(nullif(p->>'docloc', ''), b.ind_docloc),
      coalesce(nullif(p->>'docded', ''), 'No'), p->>'docdod', 'No', '')
    returning * into r;
  end if;
  return r;
end $$;
