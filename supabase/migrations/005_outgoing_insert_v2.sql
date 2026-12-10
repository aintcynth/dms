-- Outgoing Insert, matching the legacy two-step form (ODInsert.php -> InsOutgoing.php):
--  * control number: parent's yy-nnnn plus the next control letter (-A, -B ... -AA)
--  * document type: chosen by the user (may differ from the parent's)
--  * document number: the number of the NEAREST EARLIER document of that type (id <= parent) plus the next letter, e.g. Memorandum 5-A, 5-B
--    with no earlier document of that type the number is 1
--  * date: copied from the parent
create or replace function public.register_outgoing(p jsonb, parent int default null)
returns tbl_outgoing language plpgsql as $$
declare yy text := to_char(now() at time zone 'Asia/Manila', 'YY'); seq int; num int; r tbl_outgoing; b tbl_outgoing; n tbl_outgoing;
        dnum int; dcnt text; dalp text;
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
    select * into n from tbl_outgoing where oud_doctype = p->>'doctype' and oud_id <= parent order by oud_id desc limit 1;
    if found then
      dnum := n.oud_docnum; dcnt := n.oud_doccnt;
      dalp := public.alpha_suffix((select count(*) from tbl_outgoing
        where oud_ctrlyear = n.oud_ctrlyear and oud_doctype = n.oud_doctype and oud_docnum = n.oud_docnum and coalesce(oud_alphanum, '') <> '')::int + 1);
    else
      dnum := 1; dcnt := '1'; dalp := '';
    end if;
    insert into tbl_outgoing (oud_ctrlyear, oud_ctrlseries, oud_ctrlnum, oud_alphaseries, oud_doctype, oud_docnum, oud_alphanum, oud_doccnt, oud_docsub, oud_docdte, oud_docloc, oud_docsnt)
    values (b.oud_ctrlyear, b.oud_ctrlseries, b.oud_ctrlnum,
      public.alpha_suffix((select count(*) from tbl_outgoing where oud_ctrlnum = b.oud_ctrlnum and coalesce(oud_alphaseries, '') <> '')::int + 1),
      p->>'doctype', dnum, dalp, dcnt, p->>'docsub', b.oud_docdte, p->>'docloc', '')
    returning * into r;
  end if;
  return r;
end $$;
