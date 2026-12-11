# Private stats page (owner only)

The page lives at `/admin`. It isn't linked anywhere. Anyone who isn't on the admin list sees the normal "page not found".

How it's locked: the page sends your sign-in token to `/api/admin/stats`. The server checks the token with Supabase and only answers if your user id is in the `ADMIN_USER_IDS` Vercel setting. Counts are read on the server with `SUPABASE_SECRET_KEY`, which never reaches the browser.

## One-off setup (works from a phone)

1. Copy your user id from Supabase: open supabase.com/dashboard, pick the project, then **Authentication > Users**. Tap your own row (your email) and copy the **User UID** (it looks like `1a2b3c4d-...`).
2. Add it to Vercel: open vercel.com, pick the project, then **Settings > Environment Variables > Add**.
   - Key: `ADMIN_USER_IDS`
   - Value: the UID you copied. For more than one admin, separate them with commas.
   - Environments: Production and Preview.
   - Save.
3. Redeploy so it takes effect: **Deployments**, tap ⋯ on the latest one, then **Redeploy**.
4. Sign in to thoughts on your phone, then go to `/admin` on the same site.

`SUPABASE_SECRET_KEY` must also be set (it already is if rated debates work).
