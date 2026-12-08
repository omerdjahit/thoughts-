# Switching on accounts and the shared database

Until these steps are done, the app works exactly as before: everything stays on each person's device.
Once they're done, people can create an account (display name, 18+) and everyone sees each other's
thoughts, replies and vote totals. All free: Supabase free tier + Vercel Hobby.

You never need to paste anything secret into chat. The two values you copy below are public by design
(they're sent to every browser); the database is protected by the security rules in `supabase/setup.sql`.

## 1. Create the free Supabase project (about 5 minutes)
1. Go to https://supabase.com and sign up (GitHub sign-in is easiest). Choose the **Free** plan.
2. Click **New project**. Name it `thoughts`, make up a database password (save it in your password manager),
   and pick the region **London (eu-west-2)**. Click **Create new project** and wait a minute or two.

## 2. Create the tables (1 minute)
1. In the left sidebar open **SQL Editor**, then **New query**.
2. Open `supabase/setup.sql` from the repository on GitHub, click the **Copy raw file** button, and paste it into the editor.
3. Click **Run**. You should see "Success. No rows returned". (Running it again later is safe; it never deletes anything.)

## 3. Auth settings (2 minutes)
1. **Authentication > URL Configuration**: set **Site URL** to the live app address, e.g. `https://thoughts-xxxx.vercel.app`.
   Under **Redirect URLs** add your preview address with wildcards, e.g. `https://thoughts-*-odj1.vercel.app/**`, so email links also work on previews.
2. **Authentication > Sign In / Providers > Email**: for the friends demo, turn **Confirm email** off.
   Supabase's free email sender only sends a few emails an hour, so with it on, friends may wait for confirmation emails.
   Turn it back on before a public launch (with a free SMTP provider).

## 4. Copy the two public values
1. Open **Project Settings > API Keys**. Copy the **Publishable key** (starts with `sb_publishable_`).
2. Open **Project Settings > Data API** (or the **Connect** button at the top). Copy the **Project URL** (looks like `https://abcd.supabase.co`).

## 5. Add them to Vercel
1. In Vercel, open the thoughts project > **Settings > Environment Variables**.
2. Add `NEXT_PUBLIC_SUPABASE_URL` = the Project URL. Tick Production, Preview and Development.
3. Add `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = the Publishable key. Tick all three.
4. Go to **Deployments**, open the latest one, click **⋯ > Redeploy**. (Settings only apply to new deployments.)

## 6. Check it works
Open the app, tap the person icon (top right) and create an account. Post a thought, then open the app on another
phone or browser: the thought should appear there, with your display name.

## Good to know
- Free Supabase projects **pause after a week with no visitors**. If the app suddenly shows only starter thoughts,
  open the Supabase dashboard and click **Restore project**.
- Demo vote counts on starter thoughts are still on. To show real counts only, add `NEXT_PUBLIC_DEMO_VOTES` = `off`
  in Vercel and redeploy.
