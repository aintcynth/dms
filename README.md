# DMS (Next.js + Supabase)

1. `cp .env.example .env.local`, then set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
2. In the Supabase SQL editor run `001_dms.sql`, then `002_signup.sql`.
3. Supabase Dashboard > Authentication > URL Configuration: set Site URL to your app (http://localhost:3000) and add `http://localhost:3000/auth/callback` to Redirect URLs.
4. `npm i && npm run dev`, open /signup, create your account, confirm the email.
5. Make yourself super admin (SQL editor): `update tbl_users set user_level = '1' where user_uname = 'you@example.com';`

Levels: 0 pending (no access), 1 super admin, 2 admin, 3 user. `scripts/import-users.ts` is optional and needs a service-role key; skip it for email sign-up.
