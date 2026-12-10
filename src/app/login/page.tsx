import Link from 'next/link'
import { db } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

async function login(f: FormData) {
  'use server'
  const email = String(f.get('email') ?? '').trim().toLowerCase()
  const password = String(f.get('password') ?? '')
  if (!email || !password) redirect('/login?error=empty')
  const { error } = await (await db()).auth.signInWithPassword({ email, password })
  if (error) redirect(`/login?error=${error.code === 'email_not_confirmed' ? 'unconfirmed' : 'invalid'}`)
  redirect('/incoming')
}

const msg: Record<string, string> = {
  invalid: 'Wrong email or password.', empty: 'Enter your email and password.',
  unconfirmed: 'Confirm your email first. Open the link we sent you.',
  noprofile: 'Your account has no staff profile. Ask a super administrator to link it.',
}

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  return (
    <div className="login">
      <h1>Documents Tracking System</h1>
      <p style={{ color: 'var(--mute)', marginTop: -8 }}>TESDA Cagayan Provincial Office, Region II</p>
      {error && <div className="err">{msg[error] ?? 'Sign in failed.'}</div>}
      <form action={login}>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="primary" style={{ alignSelf: 'stretch' }}>Sign in</button>
      </form>
      <p>No account? <Link href="/signup">Create one</Link></p>
    </div>
  )
}
