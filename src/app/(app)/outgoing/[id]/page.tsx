import { Fragment } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { db } from '@/lib/supabase/server'
import { fullName } from '@/lib/auth'
import { PrintButton } from '@/components/print-button'
import { routeIncoming, uploadScan } from '../../actions'

export default async function IncomingDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params
  const { error } = await searchParams
  const sb = await db()
  const { data: r } = await sb.from('tbl_incoming').select('*').eq('ind_id', id).maybeSingle()
  if (!r) notFound()
  const { data: staff = [] } = await sb.from('tbl_users').select('user_fname,user_minitial,user_lname').order('user_lname')
  const stored = r.ind_upload?.startsWith('incoming/') ? r.ind_upload : null // legacy ../uploads paths need migrating
  const signed = stored ? (await sb.storage.from('scans').createSignedUrl(stored, 300)).data?.signedUrl : null
  const { data: rel } = await sb.from('tbl_incoming').select('ind_id,ind_docalp,ind_docsub,ind_docdte').eq('ind_ctrlnum', r.ind_ctrlnum).neq('ind_id', r.ind_id).order('ind_id')
  const num = `${r.ind_ctrlnum}${r.ind_docalp ? `-${r.ind_docalp}` : ''}`
  const rows: [string, string | null][] = [
    ['Type', r.ind_doctyp], ['Subject', r.ind_docsub], ['From', r.ind_docfrm], ['Sender / office', r.ind_docsrc], ['Source', r.ind_docloc],
    ['Received by', r.ind_docrec], ['Date received', r.ind_docdte], ['Deadline', r.ind_docded === 'Yes' ? r.ind_docdod : 'None'],
    ['Routed to', r.ind_docadr], ['Date routed', r.ind_docsig], ['Remarks', r.ind_docrem],
  ]
  return (
    <>
      {error && <div className="err">{error}</div>}
      <div className="sheet">
        <div className="ctl big">{num}</div>
        <dl>{rows.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v || "-"}</dd></Fragment>)}</dl>
      </div>
      {!!rel?.length && (
        <div className="sheet">
          <strong>Related documents under {r.ind_ctrlnum}</strong>
          <table><tbody>{rel.map((x) => (
            <tr key={x.ind_id}><td><Link className="ctl" href={`/incoming/${x.ind_id}`}>{r.ind_ctrlnum}{x.ind_docalp ? `-${x.ind_docalp}` : ''}</Link></td><td>{x.ind_docsub}</td><td>{x.ind_docdte}</td></tr>
          ))}</tbody></table>
        </div>
      )}
      <div className="noprint">
        <PrintButton />
        {signed ? <> <a href={signed} target="_blank" rel="noreferrer">Open scanned file</a></> : null}
        <h2>Route</h2>
        <form className="grid" action={routeIncoming}>
          <input type="hidden" name="id" value={id} />
          <label>Route to<select name="docadr" defaultValue={r.ind_docadr ?? ''}><option value="" disabled>Choose staff</option>
            {staff!.map((u) => { const n = fullName(u); return <option key={n}>{n}</option> })}</select></label>
          <label>Date routed<input type="date" name="docsig" /></label>
          <label style={{ gridColumn: '1 / -1' }}>Remarks<textarea name="docrem" rows={3} defaultValue={r.ind_docrem ?? ''} required /></label>
          <button className="primary">Save routing</button>
        </form>
        {!stored && (
          <form className="grid" action={uploadScan}>
            <input type="hidden" name="id" value={id} /><input type="hidden" name="kind" value="incoming" />
            <label>Scanned file (PDF, PNG, JPEG, WebP, max 10 MB)<input type="file" name="file" accept="application/pdf,image/png,image/jpeg,image/webp" required /></label>
            <button className="primary">Upload scan</button>
          </form>
        )}
        <p><Link href={`/incoming/${id}/insert`}>Insert a related document ({r.ind_ctrlnum}-…)</Link></p>
      </div>
    </>
  )
}
