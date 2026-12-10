import Link from 'next/link'
import { db } from '@/lib/supabase/server'
import { OUT_TYPES } from './constants'
import { registerOutgoing, markSent, uploadScan } from '../actions'
import { CheckBox } from '@/components/check-box'

const PAGE = 20

export default async function Outgoing({ searchParams }: { searchParams: Promise<{ q?: string; p?: string; view?: string; error?: string }> }) {
  const { q = '', p = '1', view, error } = await searchParams
  const page = Math.max(1, Number(p) || 1)
  const sb = await db()
  let query = sb.from('tbl_outgoing').select('*', { count: 'exact' }).order('oud_id', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1)
  const term = q.replace(/[,()%*]/g, ' ').trim()
  if (term) query = query.or(`oud_docsub.ilike.%${term}%,oud_ctrlnum.ilike.%${term}%`)
  if (view === 'pending') query = query.or('oud_docsnt.is.null,oud_docsnt.eq.')
  const { data, count: total, error: qerr } = await query
  const rows = data ?? []
  const count = total ?? 0
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE))

  return (
    <>
      <h1>Outgoing documents</h1>
      {qerr && <div className="err">Could not load documents: {qerr.message}</div>}
      {error && <div className="err">{error}</div>}
      <details>
        <summary>Register an outgoing document</summary>
        <form className="grid" action={registerOutgoing}>
          <label>Document type<select name="doctype">{OUT_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Date<input type="date" name="docdte" defaultValue={new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })} readOnly/></label>
          <label>Addressed to<input name="docloc" required/></label>
          <label style={{ gridColumn: '1 / -1' }}>Subject<input name="docsub" required /></label>
          <CheckBox />
        </form>
      </details>
      <form className="tools" action="/outgoing">
        <input name="q" defaultValue={q} placeholder="Search subject or control number" />
        <select name="view" defaultValue={view ?? ''}><option value="">All</option><option value="pending">Not yet sent</option></select>
        <button className="primary">Search</button>
      </form>
      <table>
        <thead><tr><th>Control no.</th><th>Document Type</th><th>No.</th><th>Subject</th><th>Addressed to</th><th>Status</th><th>Upload Document</th><th>Insert</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.oud_id}>
              <td className="ctl">{r.oud_ctrlnum}{r.oud_alphaseries ? `-${r.oud_alphaseries}` : ''}</td>
              <td>{r.oud_doctype}</td><td>{r.oud_docnum}{r.oud_alphanum ? `-${r.oud_alphanum}` : ''}</td><td>{r.oud_docsub}</td><td>{r.oud_docloc}</td>
              <td>
                {r.oud_docsnt ? <><span className="stamp done">Sent {r.oud_docsnt}</span><div>{r.oud_docacttkn}</div><div>Filed: {r.oud_docfld}</div></> : (
                  <form action={markSent} style={{ display: 'grid', gap: 6 }}>
                    <input type="hidden" name="id" value={r.oud_id} />
                    <input name="docact" placeholder="Action taken" required /><input name="docfld" placeholder="Document filed" required />
                    <button className="primary">Mark as sent</button>
                  </form>
                )}
              </td>
              <td>
                {!r.oud_upload && (
                  <form action={uploadScan} style={{ marginTop: 6 }}>
                    <input type="hidden" name="id" value={r.oud_id} /><input type="hidden" name="kind" value="outgoing" />
                    <input type="file" name="file" accept="application/pdf,image/png,image/jpeg,image/webp" required /> <button className="primary">Upload</button>
                  </form>
                )}
              </td>
              <td className="primary"><Link href={`/outgoing/${r.oud_id}/insert`}>Insert</Link></td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={6}>No documents match. Clear the search or register a new document.</td></tr>}
        </tbody>
      </table>
      <p>Page {page} of {pages} ({count} documents)</p>
    </>
  )
}
