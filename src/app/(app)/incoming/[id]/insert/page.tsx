import Link from 'next/link'
import { notFound } from 'next/navigation'
import { db } from '@/lib/supabase/server'
import { alphaSuffix } from '@/lib/alpha'
import { TYPES, LOCS } from '../../constants'
import { registerIncoming } from '../../../actions'

export default async function InsertIncoming({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params
  const { error } = await searchParams
  const sb = await db()
  const { data: p } = await sb.from('tbl_incoming').select('*').eq('ind_id', id).maybeSingle()
  if (!p) notFound()
  const { count } = await sb.from('tbl_incoming').select('ind_id', { count: 'exact', head: true }).eq('ind_ctrlnum', p.ind_ctrlnum).neq('ind_docalp', '')
  const next = `${p.ind_ctrlnum}-${alphaSuffix((count ?? 0) + 1)}`
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' })

  return (
    <>
      <h1>Insert a related document</h1>
      {error && <div className="err">{error}</div>}
      <div className="sheet">
        <div>Under control number <Link className="ctl" href={`/incoming/${id}`}>{p.ind_ctrlnum}</Link>: {p.ind_docsub}</div>
        <div className="ctl big">{next}</div>
        <small style={{ color: 'var(--mute)' }}>The letter is final when you save. If someone else inserts at the same moment, you get the next free one.</small>
      </div>
      <form className="grid" action={registerIncoming}>
        <input type="hidden" name="parent" value={id} />
        <label>Document type<select name="doctyp" defaultValue={p.ind_doctyp ?? ''}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Source<select name="docloc" defaultValue={p.ind_docloc ?? ''}>{LOCS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>From<input name="docfrm" defaultValue={p.ind_docfrm ?? ''} /></label>
        <label>Sender / office<input name="docsrc" defaultValue={p.ind_docsrc ?? ''} /></label>
        <label>Received by<input name="docrec" /></label>
        <label>Date received<input type="date" name="docdte" defaultValue={today} /></label>
        <label>Has deadline<select name="docded"><option>No</option><option>Yes</option></select></label>
        <label>Deadline<input type="date" name="docdod" /></label>
        <label style={{ gridColumn: '1 / -1' }}>Subject<input name="docsub" required /></label>
        <button className="primary">Insert {next}</button>
      </form>
    </>
  )
}
