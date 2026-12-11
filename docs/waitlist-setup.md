# Switching on the waitlist

The landing page (the home page, `/`) has a "get notified when the app launches" email box (the iPhone and
Android apps). It saves into the `waitlist` table below, so earlier waitlist sign-ups and referral links still count. Until these steps are done it works in
**preview mode**: sign-ups are only saved on the visitor's own device, so you can try it but nothing is collected.
Everything here is free (Supabase free tier + Vercel Hobby). You never need to paste anything secret into chat.

## If accounts are already switched on (you followed docs/accounts-setup.md)
You only need step 2 below. The waitlist uses the same Supabase project and the same two Vercel settings.

## 1. Create the free Supabase project (skip if you already have one)
1. Go to https://supabase.com and sign up (GitHub sign-in is easiest). Choose the **Free** plan.
2. Click **New project**, name it `thoughts`, make up a database password (keep it in your password manager),
   pick the region **London (eu-west-2)**, then **Create new project**. Wait a minute or two.

## 2. Create the waitlist table (1 minute)
1. In the left sidebar open **SQL Editor**, then **New query**.
2. Open `supabase/waitlist.sql` in the repository on GitHub, click **Copy raw file**, and paste it into the editor.
3. Click **Run**. You should see "Success. No rows returned". Running it again later is safe.

## 3. Connect it to the site (skip if accounts are already switched on)
1. In Supabase, **Project Settings > API Keys**: copy the **Publishable key** (starts with `sb_publishable_`).
2. **Project Settings > Data API** (or the **Connect** button at the top): copy the **Project URL** (`https://abcd.supabase.co`).
3. In Vercel, open the thoughts project > **Settings > Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL` = the Project URL (tick Production, Preview, Development)
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = the Publishable key (tick all three)
4. **Deployments** > latest > **⋯ > Redeploy**.

Note: these two values also switch on accounts and shared thoughts in the app. If you're not ready for that,
also run `supabase/setup.sql` (same way as step 2) so the app's tables exist.

## 4. Check it works
Open the home page, join with your email. You should see "You're on the list" with a place number (#1)
and no "Preview mode" note. Open your referral link in a private window and join with another email: your
first spot now shows "1 friend has joined with your link".

## Seeing who signed up
- **Table Editor > waitlist** lists every email, who referred them, and anyone who wants a community bubble.
- For quick numbers, paste this into **SQL Editor** and Run:
  ```sql
  select count(*) as signups,
         count(*) filter (where referred_by is not null) as from_referrals,
         count(*) filter (where wants_bubble) as want_a_bubble
  from public.waitlist;
  ```
- The `source` column shows where people came from. Add `?src=tiktok` (or instagram, reddit…) to the links you post
  and you'll see which posts bring sign-ups.
- Optional, also free: in Vercel open the project > **Analytics** > **Enable** to count page visits, so you can
  compare visitors with sign-ups.

## Good to know
- Free Supabase projects pause after a week with no visitors. If sign-ups stop working, open the Supabase
  dashboard and click **Restore project**.
- Each friend who joins with your link moves you up 5 places. Change the 5 in `supabase/waitlist.sql`
  (`waitlist_boost`) and `REFERRAL_BOOST` in `src/lib/waitlist.ts` together.
- Nobody can read the list from the website: the page can only join and look up its own place.
