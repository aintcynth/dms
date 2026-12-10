import Link from 'next/link'
import { redirect } from 'next/navigation'
import { db } from '@/lib/supabase/server'
import { getProfile } from '@/lib/auth'
import { signOut } from './actions'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getProfile()
  if (!me) redirect('/login?error=noprofile')
  if (me.level < 1) return (
    <main><h1>Waiting for approval</h1>
      <p>Your account is confirmed. A super administrator needs to approve it before you can see documents.</p>
      <form action={signOut}><button className="primary">Sign out</button></form></main>
  )
  const sb = await db()
  const [inc, out] = await Promise.all([
    sb.from('tbl_incoming').select('*', { count: 'exact', head: true }).or('ind_docres.eq.No,ind_docrem.eq.'),
    sb.from('tbl_outgoing').select('*', { count: 'exact', head: true }).or('oud_docsnt.is.null,oud_docsnt.eq.'),
  ])
  return (
    <>
      <nav className="bar">
        <strong>Documents Tracking</strong>
        <Link href="/incoming">Incoming{!!inc.count && <span className="pend">{inc.count}</span>}</Link>
        <Link href="/outgoing">Outgoing{!!out.count && <span className="pend">{out.count}</span>}</Link>
        <span className="sp" />
        <span>{me.name}</span>
        <form action={signOut}><button>Sign out</button></form>
      </nav>
      <main>{children}</main>
    </>
  )
}
