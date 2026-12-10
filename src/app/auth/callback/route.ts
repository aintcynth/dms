import { NextResponse, type NextRequest } from 'next/server'
import { db } from '@/lib/supabase/server'

// Email confirmation links land here with ?code=...
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code')
  if (code) {
    const { error } = await (await db()).auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL('/incoming', req.url))
  }
  return NextResponse.redirect(new URL('/login?error=invalid', req.url))
}
