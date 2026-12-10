import Link from 'next/link'
import { db } from '@/lib/supabase/server'
import { registerIncoming } from '../actions'
import { TYPES, LOCS , MODE, PERSONNEL} from './constants'
import { CheckBox } from '@/components/check-box'

const PAGE = 20

export default async function Incoming({ searchParams }: { searchParams: Promise<{ q?: string; p?: string; view?: string; error?: string }> }) {
  const { q = '', p = '1', view, error } = await searchParams
  const page = Math.max(1, Number(p) || 1)
  const sb = await db()
  let query = sb.from('tbl_incoming').select('*', { count: 'exact' }).order('ind_id', { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1)
  const term = q.replace(/[,()%*]/g, ' ').trim()
  if (term) query = query.or(`ind_docsub.ilike.%${term}%,ind_ctrlnum.ilike.%${term}%,ind_docfrm.ilike.%${term}%`)
  if (view === 'pending') query = query.or('ind_docres.eq.No,ind_docrem.eq.')
  const { data, count: total, error: qerr } = await query
  const rows = data ?? []
  const count = total ?? 0
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE))
  const href = (n: number) => `/incoming?${new URLSearchParams({ ...(q && { q }), ...(view && { view }), p: String(n) })}`

  return (
    <>
      <h1>Incoming documents</h1>
      {qerr && <div className="err">Could not load documents: {qerr.message}</div>}
      {error && <div className="err">{error === 'forbidden' ? 'You do not have access to that page.' : error}</div>}
      <details>
        <summary>Register a document</summary>
        <form className="grid" action={registerIncoming}>
          <label>Document type<select name="doctyp">{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Source<select name="docloc">{LOCS.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>From<input name="docfrm" placeholder="e.g. PTC-Cagayan" /></label>
          <label>Personal/Email<select name="docsrc">{MODE.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Received by<select name="docrec"><option value="" disabled>Choose staff</option>{PERSONNEL.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Date received<input type="date" name="docdte" defaultValue={new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })} readOnly/></label>
          <label>Has deadline<select name="docded"><option>No</option><option>Yes</option></select></label>
          <label>Deadline<input type="date" name="docdod" /></label>
          <label style={{ gridColumn: '1 / -1' }}>Subject<input name="docsub" required /></label>
          <CheckBox />
        </form>
      </details>
      <form className="tools" action="/incoming">
        <input name="q" defaultValue={q} placeholder="Search subject, control number or sender" />
        <select name="view" defaultValue={view ?? ''}><option value="">All</option><option value="pending">Needs routing</option></select>
        <button className="primary">Search</button>
      </form>
      <table>
        <thead><tr><th>Control no.</th><th>Subject</th><th>From</th><th>Type</th><th>Received</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.ind_id}>
              <td><Link className="ctl" href={`/incoming/${r.ind_id}`}>{r.ind_ctrlnum}{r.ind_docalp ? `-${r.ind_docalp}` : ''}</Link></td>
              <td>{r.ind_docsub}</td><td>{r.ind_docfrm}</td><td>{r.ind_doctyp}</td><td>{r.ind_docdte}</td>
              <td>{r.ind_docres === 'Yes' && r.ind_docrem ? <span className="stamp done">Routed</span> : <span className="stamp">Needs routing</span>}</td>
              <td><Link href={`/incoming/${r.ind_id}/insert`}>Insert</Link></td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={7}>No documents match. Clear the search or register a new document.</td></tr>}
        </tbody>
      </table>
      <p>{page > 1 && <Link href={href(page - 1)}>Previous</Link>} Page {page} of {pages} ({count} documents) {page < pages && <Link href={href(page + 1)}>Next</Link>}</p>
    </>
  )
}
