import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { db } from '@/lib/supabase/server'

async function signup(f: FormData) {
  'use server'
  const v = (k: string) => String(f.get(k) ?? '').trim()
  const email = v('email').toLowerCase(), password = String(f.get('password') ?? '')
  const bad = (m: string) => redirect(`/signup?error=${encodeURIComponent(m)}`)
  if (!email || !v('fname') || !v('lname')) bad('Enter your name and email.')
  if (password.length < 8) bad('Use a password of at least 8 characters.')
  const h = await headers()
  const origin = h.get('origin') ?? `https://${h.get('host')}`
  const { data, error } = await (await db()).auth.signUp({
    email, password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: { fname: v('fname'), lname: v('lname'), minitial: v('minitial'), position: v('position'), desig: v('desig'), unit: v('unit') },
    },
  })
  if (error) bad(error.message)
  redirect(data.session ? '/incoming' : '/signup?sent=1')
}

export default async function Signup({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const { error, sent } = await searchParams
  if (sent) return (
    <div className="login"><h1>Check your email</h1>
      <p>We sent a confirmation link. After you confirm, a super administrator must approve your account before you can see documents.</p>
      <Link href="/login">Back to sign in</Link></div>
  )
  return (
    <div className="login" style={{ maxWidth: 440 }}>
      <h1>Create an account</h1>
      {error && <div className="err">{error}</div>}
      <form action={signup}>
        <label>First name<input name="fname" required /></label>
        <label>Middle initial<input name="minitial" maxLength={2} /></label>
        <label>Last name<input name="lname" required /></label>
        <label>Position<input name="position" /></label>
        <label>Designation<input name="desig" /></label>
        <label>Unit<input name="unit" /></label>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password (8+ characters)<input name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
        <button className="primary" style={{ alignSelf: 'stretch' }}>Create account</button>
      </form>
      <p>Already registered? <Link href="/login">Sign in</Link></p>
    </div>
  )
}
