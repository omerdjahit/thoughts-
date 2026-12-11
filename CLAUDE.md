@AGENTS.md

# thoughts? — project guide for Claude

A topic-first social discovery app: a living, zoomable map of thoughts, a one-at-a-time feed, and branching conversations. "Ideas over identities."

## Read before working
- `docs/decisions.md` — agreed decisions. Overrides the spec where they differ.
- `docs/spec.md` — product behaviour (the source of truth for how things work).
- `docs/vision/slide-*.jpg` — visual reference (slides 2–11). Example counts in the art are illustrative.
- `content/starter-content.md` — seed topics and thoughts. Edit it, then run `npm run seed`.

## Hard rules
- Five primary tabs, in this order: Explore, For You, Battle, Profile, Activity (Omer, 11 Dec 2026). Battle is the 1v1 debates lobby (`/debates`; a live game at `/debate` keeps it lit). Profile is private to you: topics you follow (Edit opens the onboarding picker via `components/EditTopics.tsx`), debate rating, thinking profile, saved thoughts, settings. Search and compose are utilities.
- Explore has exactly two map modes, World Map and Your Map, each full canvas. Never split-screen.
- No follower counts, no people-first features, no fake engagement numbers. Show real counts or none.
- One shared content store: a vote/save/reply in one view must show in every view.
- Thought types: Question, Perspective, Idea. Questions get no agree/disagree on themselves.
- Zero extra spend: free tiers only, no paid APIs.
- Brand: lowercase "thoughts" with lavender "?" (#A78BFA), near-black base #101019.

## Stack
Next.js (App Router) + TypeScript + Tailwind v4, Zustand for client state. Deployed on Vercel.

Accounts/shared data: Supabase (free tier), optional. `lib/supabase.ts` (client, `backendEnabled`), `lib/backend.ts` (all DB calls),
`lib/auth.ts`, `store/account.ts` (`requireAccount`), `components/BackendSync.tsx` (loads, live updates, vote totals),
`components/AccountSheet.tsx`. First-visit journey: `components/onboarding/Onboarding.tsx` (+ `store/onboarding.ts`, `lib/onboarding.ts`);
follows at any topic level via `lib/follows.ts`. Posting filters: `lib/moderation.ts`. Per-person prefs (mutes, blocks, reports,
followed conversations, drafts, collections, settings): `store/social.ts`. Community bubbles: `store/bubbles.ts` (topics `bubble:<id>`
registered at runtime via `registerTopics`), pages `/bubbles` and `/bubble#<id>`. The ⋯ menu is `ThoughtMenu` + `ThoughtSheets`.
Notifications/suggestions: `lib/notifications.ts`. 1v1 debates (live, Elo, AI judge on Gemini's free tier): `lib/debate.ts`, `lib/elo.ts`,
`lib/judge.ts` (server only), `store/debates.ts`, `app/api/judge`, `app/api/spar`, pages `/debates` and `/debate#<id>`, `supabase/debates.sql`, `docs/debates-setup.md`. Dynamic routes break prerendering here (cacheComponents): use hash params. Schema + RLS in `supabase/setup.sql`. Store actions update instantly and write in the background.

Landing (`/`, `src/app/page.tsx` + `components/landing/`): marketing page: main call to action is Get started (`/explore`, sign-in via `/explore?signin`), plus a
"get notified when the iPhone/Android app launches" email (`components/landing/AppNotify.tsx`, stored in the waitlist table:
`lib/waitlist.ts`, `supabase/waitlist.sql`, steps in `docs/waitlist-setup.md`). Installable app: `app/manifest.ts`,
icons and iPhone launch screens in `public/brand/` (from `scripts/make-brand-images.mjs`), `components/Splash.tsx`.
Landing screenshots: `scripts/landing-screenshots.cjs`.

Map: PixiJS v8 (WebGL), in `src/components/map/engine/` (pure TS, no React):
- `graph.ts` builds the World Map / Your Map graph from the store; `layout.ts` is a deterministic organic layout;
  `textures.ts` draws the bubble textures; `MapEngine.ts` owns camera, gestures, semantic zoom, effects and reply bloom.
- Topics at depth 2+ (and their thoughts) are `deep` in `graph.ts`: not laid out up front, revealed on tap by `expandTopic`.
  `settle()` nudges neighbours aside so nothing overlaps. Use `mergeGraph` for new content and `setGraph` only for mode/follow changes.
- Colours come from the active theme in `src/lib/theme.ts` (topic palette, type and stance tones, bubble style; matching CSS vars in globals.css). `type-style.ts` / `topic-style.ts` read from it. Theme: Neon. Font: DM Sans everywhere (`--font-sans` and `--font-serif` both map to it).
- Hot zones: `src/lib/heat.ts` scores how busy each topic/conversation is (0..1); `MapEngine` draws the glow and sparks in `heatLayer`, refreshed via `refreshHeat()`.
- `MapCanvas.tsx` mounts it and syncs with the stores; `ThoughtPanel.tsx` is the conversation panel.
- Keep the list views (`components/explore/*List.tsx`) as the accessible alternative.

## Commands
- `npm run dev` — local dev server
- `npm run build` — production build (must pass before a PR)
- `npm run lint`
- `npm run seed` — regenerate `src/data/seed.generated.json` from `content/starter-content.md`

## Working style
The owner (Omer) reviews via PR preview links, not code. PR descriptions should say in plain English what to try on the preview.
