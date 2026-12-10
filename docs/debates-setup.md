# Switching on 1v1 debates

Debates come in two kinds:

- **Practice** (against the AI, or "pass and play" with a friend on one device). Never rated. Needs only step 1.
- **Rated, live** (quick match against real people, Elo ratings). Needs accounts switched on (docs/accounts-setup.md)
  and all three steps.

Everything here is free. You never need to paste anything secret into chat.

## 1. The AI judge: a free Gemini key (2 minutes)
1. Go to https://aistudio.google.com and sign in with a Google account.
2. Click **Get API key** > **Create API key**. No card is needed; stay on the free tier.
3. In Vercel, open the thoughts project > **Settings > Environment Variables** and add
   `GEMINI_API_KEY` = the key (tick Production, Preview, Development).
4. **Deployments** > latest > **⋯ > Redeploy**.

The free tier has daily limits (each judged debate uses 2 requests; each AI practice turn uses 1), which is
plenty for a demo. Note: Google may use free-tier text to improve its models. Revisit before real users join.
Optional: `GEMINI_MODEL` picks a different model (default `gemini-flash-latest`).

## 2. The debate tables (1 minute)
1. In Supabase, **SQL Editor** > **New query**.
2. Paste `supabase/debates.sql` from the repository and click **Run**. Running it again later is safe.

## 3. Let the judge record results (1 minute)
Only the server may record a verdict and change ratings, so it needs Supabase's secret key.
1. In Supabase, **Project Settings > API Keys**: copy the **Secret key** (starts with `sb_secret_`;
   or the older `service_role` key).
2. In Vercel add `SUPABASE_SECRET_KEY` = that key (tick all three). Do **not** add `NEXT_PUBLIC_` in front:
   it must never reach the browser.
3. Redeploy.

## Trying it
Open the preview in two browsers (or one normal and one private window), signed in as two different accounts.
Press **Quick match** in both, about 10 seconds apart.
