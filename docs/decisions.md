# thoughts? — decisions log

Agreed with Omer on 8 Dec 2026. Every build thread follows these. The spec (.docx) governs behaviour, the vision PDF governs visuals; this file overrides both where they differ.

## Product
- **Platform:** responsive web app first (works on phone and desktop from one link). Native apps later, after the map is proven.
- **Purpose of v1:** a working, interactive demo for Omer, investors and friends. Polish of the map experience matters more than backend completeness.
- **Identity:** users post under a display/account name. No real-name requirement, no follower counts.
- **Minimum age:** 18+.
- **Launch scope:** about 10 big topics (currently 12: Psychology, Life, Relationships, Sport, Music, Science, Technology, Food, Culture, Philosophy, Money & Work, Movies & Film. Movies & Film became its own territory on 10 Dec 2026, taking over the old Culture › Film branch; old ids are mapped in `src/lib/content.ts`). Each breaks into subtopics with no depth limit (e.g. Sport › Football › Tactics).
- **Seed content:** Claude writes the starting thoughts and replies (`content/starter-content.md`). They must be genuinely thought-provoking. No fake engagement counts: votes and reply counts are always real.
- **Seed attribution:** seed thoughts and replies are posted by a single house account, **"Thoughts Team"**. No "AI written" label is shown (Omer's decision, 8 Dec 2026).
  - Every seed item keeps an internal `isSeed` flag, and `SHOW_SEED_LABEL` in `src/lib/content.ts` can switch a visible label on.
  - Seed IDs are numbered in file order, and real replies can point at them. New seed content is only ever added at the end of `content/starter-content.md` (just above "Cross-topic bridges"), never in the middle, so existing IDs never change.
  - Open before real users join: the original spec required AI starter content to be clearly labelled. Revisit this before any public launch.
- **Demo engagement (8 Dec 2026):** Omer asked for bubbles to grow/shrink with agrees and disagrees, so seed perspectives, ideas and replies carry generated `seedVotes` counts for the prototype. They are added to real votes when `USE_SEED_ENGAGEMENT` (in `src/lib/content.ts`) is on.
  - This deliberately departs from the spec's "no invented engagement counts" rule for the private demo only. Switch it off before real users join.
- **Bubble size:** perspectives, ideas and replies grow with net agreement and overall engagement, within caps (about 0.8x to 1.4x), so disagreement shrinks a bubble but never hides it.
- **Map zoom:** you can't zoom out beyond the point where the whole map fits on screen, and you can't drag off into empty space. A reset button returns to the full overview.
- **Sound:** soft synthesised sounds (no audio files) for tapping, blooming replies, flying and roaming the map, with a mute toggle remembered on the device.
- **Look: Neon (chosen 8 Dec 2026).** Omer tried Neon, Aurora, Gilded and Calm live and picked **Neon**, the vision-deck look: topics glow in rich territory colours; thoughts are dark glass with a glowing rim in their topic's colour; the type shows as a small label (Question sky, Perspective lavender, Idea gold); replies agree in mint, disagree in rose. Defined in `src/lib/theme.ts`, with matching CSS variables in globals.css.
- **Wayfinding (8 Dec 2026):** a breadcrumb trail (All › Sport › Football › Leagues) shows where you are on the map; tapping a level jumps back to it and folds deeper levels away. Reset zoom also folds everything back. A skippable ~10-second intro tour (tap, zoom, go deeper) shows once on the first visit to Explore.
- **Hot zones (8 Dec 2026):** topics and conversations where the debate is busiest glow in their topic colour, and the very busiest give off slow sparks. Replies, pushback (disagreeing replies), long reply chains and close agree/disagree splits count most, and activity from the last couple of days counts several times over, so a fresh argument lights up straight away. Only the busiest fifth of each level glows. Worked out in `src/lib/heat.ts`; nothing is shown as a number.
- **Calm levels (8 Dec 2026):** Omer wants the map to feel obvious, not overwhelming. Each level shows at most 6 branches (mostly subtopics, plus its liveliest thoughts), ranked by activity; the rest fold into a "+N more" bubble that blooms them out when tapped. Thoughts inside a subtopic appear when you tap the subtopic. The overview went from ~250 bubbles to ~80.
- **Depth everywhere:** every territory now has branches at least four levels deep, with thoughts and replies at each level.
- **Motion:** bubbles pop in without bounce, don't change size when selected, and the whole scene eases to a stop while the camera moves or a conversation is open.
- **Font (chosen 8 Dec 2026):** DM Sans everywhere, for the interface and the thoughts themselves.
- **Drill-down topics:** the map first shows big topics and their first level of subtopics. Deeper levels (e.g. Sport > Football > Leagues > Premier League > Clubs > Arsenal) are hidden and bloom out when you tap a topic, showing "+N" when there is more inside. Tapping again folds them away. Depth is unlimited.
- **No overlaps:** when a branch or conversation opens, nearby bubbles glide aside to make room, then drift back when it closes. New thoughts and replies are added in place without redrawing the map.
- **Content types (final):** Question, Perspective, Idea.
  - Question: Discuss, Save, Explore. No agree/disagree on the question itself; replies to it can be voted on.
  - Perspective (replaces "opinion"/"statement"/"theory" wording): Agree, Disagree, Discuss, Save, Explore.
  - Idea: Agree, Disagree, Discuss, Save, Explore.
- **Your Map hubs:** each interest cluster may have its own hub; a user's map shows several clusters, not one permanent centre.

## Budget
- **Zero extra spend.** Omer is on the Claude Pro plan and will not pay for anything else.
- Hosting: Vercel Hobby (free). Backend in Phase 2: Supabase free tier (note: free projects pause after a week of inactivity; fine for demos).
- No paid Claude API usage. Topic suggestions in the composer use simple keyword matching against the topic list.
- No paid fonts, assets or services. Use free fonts (e.g. via Google Fonts).

## Working style
- Omer reviews through preview links and PRs, not by reading code.
- Opus for planning and the map engine; Sonnet for routine slices, to stay within Pro usage limits.
- One thread per slice, each ending in a PR with a preview link.

## Stack
- Next.js + TypeScript, deployed on Vercel.
- Map: PixiJS (WebGL) for bubbles/glow/camera; HTML overlay for text entry and accessibility.
- Phase 1 uses a local seeded dataset; Phase 2 adds Supabase (Postgres, auth) in a London region.

## Accounts and shared database (8 Dec 2026)
- Supabase free tier (London). Switched on only when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are set; otherwise the app keeps everything on the device as before. Setup steps: `docs/accounts-setup.md`; schema and security rules: `supabase/setup.sql`.
- Email + password accounts with a unique display name (2–24 characters) and an 18+ confirmation. "Thoughts Team" and staff-like names are reserved.
- Reading is open to everyone; posting, replying and voting need an account (the sign-in sheet opens and the draft is kept). Saves and follows work signed out and move into the account on sign-in.
- Topics and the Thoughts Team seed stay in code; the database holds people's thoughts, replies, votes, saves and follows. Individual votes are private; only totals are public.
- Demo vote counts can be switched off with `NEXT_PUBLIC_DEMO_VOTES=off`.

## Thinking profile and investor demo (8 Dec 2026)
- **Thinking profile:** a private card at the top of Activity (also linked from the account sheet). Built only from your own votes, saves, replies and thoughts: territories you lean into, agree vs disagree split, thought types, subtopics you return to, and a small constellation of your interests. Never shown to anyone else.
- **Investor demo:** `/demo` (or "Watch the 30-second demo" in the account sheet) plays a ~30-second guided tour that drives the real app: map pull-back, drill-down to Sport › … › Arsenal, a conversation blooming, crowd votes growing and shrinking a bubble, For You with a quick-fire card, and a labelled sample profile. Nothing it does is saved; Exit or Escape stops it and puts everything back.

## First visit and following (8 Dec 2026, Omer)
- New visitors see the demo first. Its sixth step shows that you can follow whole topics or just subtopics.
- After the demo: "Now make it yours" invites them to create an account. "Not now" asks "Are you sure?", saying they'll miss the thinking profile and a custom map. "Yes, just browse" lets them in without one.
- After signing up: five warm-up cards (For You style, mixing questions, a perspective and an idea) teach answering. Each answer shows "Added to the map" with where it landed.
- Then topic choice: "Follow all" for a territory, or open it and pick subtopics at any depth. Or "Let us figure it out": one card per territory with "Not interested" and "Skip". Answering one card in a territory follows that branch, answering two or more follows the whole territory, and "Not interested" rules a territory out. They see the result and can adjust it.
- Following works at any level. Following a topic covers everything inside it, and unfollowing one subtopic of a followed topic keeps the rest followed. Your Map shows only the followed branches, plus the path to them.
- Without the shared database, "Create account" makes a profile on the device (display name and 18+). Follows and saves move into a real account on first sign-in once Supabase is connected.
- `/welcome` replays the journey. It lives in `components/onboarding/Onboarding.tsx`, `store/onboarding.ts` and `lib/onboarding.ts`.

## Faster demo, optional interests (10 Dec 2026, Omer)
- The demo is six steps and about half a minute (was eight and about a minute): map, go deep, a conversation, crowd votes, For You, and your map and thinking profile together. The "something for everyone" flash and the Focus step are gone. Next works at any moment: mid-animation it finishes the step at once. A "Skip demo" button sits top right the whole time.
- After making an account, finding your interests is optional. The picker, "Let us figure it out" and the warm-up (now three cards) all have "Skip for now", which goes straight in on the popular starter topics. For You still blends in discovery and learns from votes, replies and skips.
- Profile then shows a "Find your interests" card (Pick my topics, Let us figure it out, or "I'm happy as I am") until they do it. (Superseded by the taste check, 11 Dec.)
- The three-slide "Let's find your interests" intro before the picker is gone.

## Open access, safety and core features (8 Dec 2026, overnight list)
- **Open access:** anyone can browse, vote and follow without an account. Posting, replying, saving and creating a bubble ask for one: a profile on the device until Supabase is connected.
- **Posting filters** (`lib/moderation.ts`, free and on-device, with the key ones repeated in the database):
  - Minimum length: 10 characters and 3 words for a thought, a couple of characters for a reply.
  - Duplicates are blocked: your own repeats, a thought that's already on the map, or the same reply twice in one place.
  - A keyword filter blocks slurs, direct harassment ("kys"), spam phrases, shouting and repeated characters.
  - Links unlock after a day and 5 posts.
  - Rate limits: 5 thoughts or 20 replies per 10 minutes, and 8 seconds between posts.
- **Community bubbles:** anyone can create one (3 a day) in a territory. It appears on the map as a topic (`bubble:<id>`). Joining one means following it; members post in it and invite people with a link (`/bubble#<id>`). Member counts are real.
- **Thought menu (⋯)**, available everywhere:
  - Copy link (opens the thought on the map), follow the conversation, quote (a new thought that embeds the original), save to a collection.
  - On your own posts: edit within 15 minutes (shows "edited"), and delete. A deleted post that has replies stays as "Deleted by its author".
  - On other people's posts: report (hidden for you straight away), mute (hidden everywhere) and block (hidden, and they can't reply to you).
- **Replies sort** by Best, Newest or Most divided. Unsent text is kept as a draft.
- **Notifications** are built from real activity only and live at the top of Activity, with a dot on the tab. They cover replies to you, quotes of your thoughts, new replies in conversations you follow (you follow the ones you post in automatically), new posts in your bubbles, and the daily question.
- **Settings** (`/settings`): notification types, hiding the thinking profile, muted and blocked lists, reduce motion, sound, and downloading your data. Theme stays Neon.
- **Suggested topics** on Activity come from what you vote on, save and reply to.

## Still open (decide after the prototype)
Monetisation, ranking weights, character limits, links/images in posts, topic creation by users.

## 1v1 debates (10 Dec 2026, Omer)
- **Live, like chess.com:** both people online at once. Three rounds (opening, rebuttal, closing), For opens each round, up to 600 characters and **2 minutes a turn**. Running out of time loses the game.
- **Matchmaking:** Quick match picks a thought you follow and pairs you with whoever is waiting closest to your rating (sides drawn at random). "Debate this 1v1" in a thought's ⋯ menu lets you pick the thought and side. People waiting show in a "Waiting now" lobby. Only Perspectives and Ideas can be debated.
- **Elo:** everyone starts at 1200; K = 40 for the first 10 games, then 20. Ratings show next to names in a game and on your Debates page. No public leaderboard for now.
- **AI judge:** Google Gemini on the free tier (`GEMINI_API_KEY`), the only AI service used, chosen to keep zero spend. It never sees names or ratings, reads the debate twice with the labels swapped (a split decision is a draw), and scores reasoning, rebuttal, evidence and civility, never which side is right. Only the server records results (`settle_debate`, service key).
- **Motions (Omer, 10 Dec):** debates are only offered on thoughts with a written motion in `src/lib/motions.ts`: a clear two-sided claim plus one line on what For and Against each argue (e.g. "The old Nokia lasted years…" becomes "Phone makers deliberately design phones to slow down"). Tips, anecdotes and one-sided thoughts aren't debatable. 52 motions across all 11 territories; add more at the end of that file.
- **Clarity (Omer, 10 Dec):** every turn is labelled with its side (For · You, Against · AI partner), the composer reminds you which side you're arguing, and the AI is told its side's case and must argue only that side from its first sentence. AI calls time out (about 65 seconds at most) with a clear error and Try again, and an AI practice game picks itself back up after a reload.
- **Practice:** against an AI sparring partner or pass-and-play on one device, kept on the device and never rated (like playing a bot).
- Open before real users join: Gemini's free tier may use the text to improve Google's models.
- Setup: `docs/debates-setup.md`; schema: `supabase/debates.sql`; code: `lib/debate.ts`, `lib/elo.ts`, `lib/judge.ts`, `store/debates.ts`, `app/api/judge`, `app/api/spar`, pages `/debates` and `/debate#<id>`.

## Profile tab (10 Dec 2026)
- **Omer, 10 Dec:** overrides the spec's three-tab rule. a fourth tab, Profile, joins Explore, For You and Activity, like TikTok's. It holds your own things: account, the topics you follow with an Edit topics button (the onboarding bubble picker, ticked with what you follow, save any time), debate rating, the private thinking profile, saved thoughts and links to Settings. Activity keeps notifications and conversations. The Following row on For You has an Edit chip that opens the same picker. Still no follower counts or public stats.

## Taste check replaces the long interest flow (11 Dec 2026, Omer)
- **Omer, 11 Dec:** the old "find your interests" flow (picker with every subtopic, or eleven "Let us figure it out" cards, then three warm-up cards to answer) was far too long. It is now a three-screen **taste check**, about 20 seconds of taps, styled like For You:
  1. **What pulls you in?** Tap territory bubbles. Those become your follows.
  2. **Quick takes.** Four short perspectives or ideas from the territories you picked, on the 3D tilt card. Swipe or tap Agree / Disagree (Good idea / Bad idea), or "Not sure, next". These are real votes, so For You and the thinking profile learn from them straight away.
  3. **Someone disagrees with you. You…** Make my case, Ask them why, Find the middle, or Mostly listen. This sets the thinking profile's headline (The debater, The curious one, The bridge-builder, The quiet observer).
  Then a "Your taste" card sums it up, and "Build my map" goes in.
- "Skip for now" is on every screen. Profile's card now offers "Take the taste check" or "Pick topics myself" (the bubble picker, which stays for Edit topics and going deeper into subtopics).
- The warm-up cards that taught answering are gone: the quick takes teach the For You card instead. Older journeys saved mid-way on a device land on the taste check. Code: `components/onboarding/TasteCheck.tsx`, `lib/onboarding.ts`.

## Battle tab (11 Dec 2026)
- **Omer, 11 Dec:** 1v1 debates move out of the header icon into their own tab, **Battle**. The tabs are now Explore | For You | Battle | Profile | Activity (on phones the dock, on desktop the top bar).
- The live debate screen on phones is roomier: a slimmer scoreboard, arguments nearly full width (For on the left, Against on the right; the glowing centre spine shows from tablet size up), and the writing box starts as one slim bar that opens when tapped. While it's open the tab dock tucks away; the arrow folds it back.
