# thoughts? — decisions log

Agreed with Omer on 8 Dec 2026. Every build thread follows these. The spec (.docx) governs behaviour, the vision PDF governs visuals; this file overrides both where they differ.

## Product
- **Platform:** responsive web app first (works on phone and desktop from one link). Native apps later, after the map is proven.
- **Purpose of v1:** a working, interactive demo for Omer, investors and friends. Polish of the map experience matters more than backend completeness.
- **Identity:** users post under a display/account name. No real-name requirement, no follower counts.
- **Minimum age:** 18+.
- **Seed content:** Claude writes a starter set of topics and thoughts. They must be genuinely thought-provoking. In any public version they are labelled as starter content; no fake engagement counts.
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

## Still open (decide after the prototype)
Monetisation, ranking weights, character limits, links/images in posts, topic creation by users.
