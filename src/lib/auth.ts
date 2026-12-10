import { cache } from 'react'
import { redirect } from 'next/navigation'
import { db } from './supabase/server'

export const fullName = (u: { user_fname?: string | null; user_minitial?: string | null; user_lname?: string | null }) =>
  [u.user_fname, u.user_minitial ? u.user_minitial.replace(/\.$/, '') + '.' : '', u.user_lname].filter(Boolean).join(' ')

export const getProfile = cache(async () => {
  const sb = await db()
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return null
  const { data } = await sb.from('tbl_users')
    .select('user_id,user_fname,user_minitial,user_lname,user_level').eq('auth_id', user.id).maybeSingle()
  return data ? { ...data, level: Number(data.user_level), name: fullName(data) } : null
})

/** Lower number = more privileged. requireLevel(3) = any signed-in staff, requireLevel(1) = super admin only. */
export async function requireLevel(max: 1 | 2 | 3 = 3) {
  const me = await getProfile()
  if (!me) redirect('/login?error=noprofile')
  if (!(me.level >= 1 && me.level <= max)) redirect('/incoming?error=forbidden')
  return me
}
