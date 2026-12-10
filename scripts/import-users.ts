// One-off: creates a Supabase Auth user (<username>@dms.local) for every legacy tbl_users row and links auth_id.
// Legacy PHP bcrypt hashes are not reused; each user gets a temporary password printed below. Run once.
import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'

async function main() {
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
  const { data: users, error } = await sb.from('tbl_users').select('user_id,user_uname').is('auth_id', null)
  if (error) throw error
  for (const u of users ?? []) {
    const password = randomBytes(9).toString('base64url')
    const { data, error: e } = await sb.auth.admin.createUser({ email: `${u.user_uname.toLowerCase()}@dms.local`, password, email_confirm: true })
    if (e || !data.user) { console.error(u.user_uname, e?.message); continue }
    await sb.from('tbl_users').update({ auth_id: data.user.id }).eq('user_id', u.user_id)
    console.log(`${u.user_uname}\t${password}`)
  }
}

main().catch((e) => { console.error(e); process.exit(1) })
