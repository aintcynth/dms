import Link from 'next/link'
import { notFound } from 'next/navigation'
import { db } from '@/lib/supabase/server'
import { alphaSuffix } from '@/lib/alpha'
import { OUT_TYPES } from '../../constants'
import { registerOutgoing } from '../../../actions'

// Step 1: choose the document type. Step 2 (?type=...): see the numbers, enter subject and recipient.
export default async function InsertOutgoing({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; type?: string }> }) {
  const { id } = await params
  const { error, type } = await searchParams
  const sb = await db()
  const { data: p } = await sb.from('tbl_outgoing').select('*').eq('oud_id', id).maybeSingle()
  if (!p) notFound()
  const { count: c1 } = await sb.from('tbl_outgoing').select('oud_id', { count: 'exact', head: true }).eq('oud_ctrlnum', p.oud_ctrlnum).neq('oud_alphaseries', '')
  const ctrl = `${p.oud_ctrlnum}-${alphaSuffix((c1 ?? 0) + 1)}`
  const chosen = type && OUT_TYPES.includes(type) ? type : null

  let docno = ''
  if (chosen) {
    // nearest earlier document of the chosen type (same rule as the database function)
    const { data: n } = await sb.from('tbl_outgoing').select('oud_docnum,oud_ctrlyear').eq('oud_doctype', chosen).lte('oud_id', Number(id)).order('oud_id', { ascending: false }).limit(1).maybeSingle()
    if (!n) docno = `${chosen} 1`
    else {
      const { count } = await sb.from('tbl_outgoing').select('oud_id', { count: 'exact', head: true }).eq('oud_ctrlyear', n.oud_ctrlyear).eq('oud_doctype', chosen).eq('oud_docnum', n.oud_docnum).neq('oud_alphanum', '')
      docno = `${chosen} ${n.oud_docnum}-${alphaSuffix((count ?? 0) + 1)}`
    }
  }

  return (
    <>
      <h1>Insert document</h1>
      {error && <div className="err">{error}</div>}
      <div className="sheet">
        <dl>
          <dt>Inserting after</dt><dd><Link href="/outgoing">{p.oud_ctrlnum}{p.oud_alphaseries ? `-${p.oud_alphaseries}` : ''}</Link>: {p.oud_docsub}</dd>
          <dt>Control number</dt><dd className="ctl">{ctrl}</dd>
          <dt>Date of document</dt><dd>{p.oud_docdte}</dd>
          {chosen && <><dt>Document type</dt><dd>{chosen}</dd><dt>Document number</dt><dd><strong>{docno}</strong></dd></>}
        </dl>
      </div>
      {!chosen ? (
        <form className="grid" method="get">
          <label>Document type
            <select name="type" required defaultValue=""><option value="" disabled>Choose…</option>{OUT_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <button className="primary">Continue</button>
        </form>
      ) : (
        <form className="grid" action={registerOutgoing}>
          <input type="hidden" name="parent" value={id} />
          <input type="hidden" name="doctype" value={chosen} />
          <label style={{ gridColumn: '1 / -1' }}>Subject<input name="docsub" required /></label>
          <label>Recipient<input name="docloc" required /></label>
          <button className="primary">Insert {ctrl}</button>
          <Link href={`/outgoing/${id}/insert`}>Change document type</Link>
        </form>
      )}
    </>
  )
}
