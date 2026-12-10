'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { db } from '@/lib/supabase/server'
import { requireLevel } from '@/lib/auth'

const s = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' }) // YYYY-MM-DD
const fail = (to: string, m: string): never => redirect(`${to}${to.includes('?') ? '&' : '?'}error=${encodeURIComponent(m)}`)

export async function signOut() {
  await (await db()).auth.signOut()
  redirect('/login')
}

export async function registerIncoming(f: FormData) {
  await requireLevel(3)
  const parent = s(f, 'parent')
  const back = parent ? `/incoming/${parent}/insert` : '/incoming'
  if (!s(f, 'docsub')) fail(back, 'Subject is required.')
  if (s(f, 'docded') === 'Yes' && !s(f, 'docdod')) fail(back, 'Enter the deadline date.')
  const { data, error } = await (await db()).rpc('register_incoming', {
    p: Object.fromEntries(['doctyp', 'docsub', 'docfrm', 'docsrc', 'docrec', 'docdte', 'docloc', 'docded', 'docdod'].map((k) => [k, s(f, k)])),
    parent: parent ? Number(parent) : null,
  })
  if (error) fail(back, error.message)
  revalidatePath('/incoming')
  redirect(`/incoming/${data.ind_id}`)
}

// Route: records remarks and recipient, and takes the document off the queue.
export async function routeIncoming(f: FormData) {
  await requireLevel(3)
  const id = s(f, 'id'), back = `/incoming/${id}`
  if (!s(f, 'docrem') || !s(f, 'docadr')) fail(back, 'Remarks and recipient are required.')
  const { error } = await (await db()).from('tbl_incoming')
    .update({ ind_docrem: s(f, 'docrem'), ind_docadr: s(f, 'docadr'), ind_docsig: s(f, 'docsig') || today(), ind_docres: 'Yes' }).eq('ind_id', id)
  if (error) fail(back, error.message)
  revalidatePath('/incoming'); redirect(back)
}

export async function registerOutgoing(f: FormData) {
  await requireLevel(3)
  const parent = s(f, 'parent')
  const back = parent ? `/outgoing/${parent}/insert?type=${encodeURIComponent(s(f, 'doctype'))}` : '/outgoing'
  if (!s(f, 'docsub')) fail(back, 'Subject is required.')
  const { error } = await (await db()).rpc('register_outgoing', {
    p: Object.fromEntries(['doctype', 'docsub', 'docdte', 'docloc'].map((k) => [k, s(f, k)])),
    parent: parent ? Number(parent) : null,
  })
  if (error) fail(back, error.message)
  revalidatePath('/outgoing'); redirect('/outgoing')
}

// Update: action taken, document filed, and sent date (today).
export async function markSent(f: FormData) {
  await requireLevel(3)
  const { error } = await (await db()).from('tbl_outgoing')
    .update({ oud_docacttkn: s(f, 'docact'), oud_docfld: s(f, 'docfld'), oud_docsnt: today() }).eq('oud_id', s(f, 'id'))
  if (error) fail('/outgoing', error.message)
  revalidatePath('/outgoing'); redirect('/outgoing')
}

const TYPES: Record<string, string> = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

export async function uploadScan(f: FormData) {
  await requireLevel(3)
  const kind = s(f, 'kind') === 'outgoing' ? 'outgoing' : 'incoming'
  const id = s(f, 'id'), back = kind === 'incoming' ? `/incoming/${id}` : '/outgoing'
  const file = f.get('file')
  if (!(file instanceof File) || !file.size) fail(back, 'Choose a file.')
  const ext = TYPES[(file as File).type]
  if (!ext) fail(back, 'Use a PDF, PNG, JPEG or WebP file.')
  if ((file as File).size > 10 * 1024 * 1024) fail(back, 'File is over 10 MB.')
  const sb = await db()
  const path = `${kind}/${id}/${crypto.randomUUID()}.${ext}`
  const up = await sb.storage.from('scans').upload(path, file as File, { contentType: (file as File).type })
  if (up.error) fail(back, up.error.message)
  const [table, idCol, col] = kind === 'incoming' ? ['tbl_incoming', 'ind_id', 'ind_upload'] : ['tbl_outgoing', 'oud_id', 'oud_upload']
  const { error } = await sb.from(table).update({ [col]: path }).eq(idCol, id)
  if (error) fail(back, error.message)
  revalidatePath(back); redirect(back)
}
