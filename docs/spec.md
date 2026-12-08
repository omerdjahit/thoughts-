# Get lost in thought.

Product requirements & app development specification

Version 1.0 \| December 2026 \| Mobile and desktop

Build a social discovery platform where ideas matter more than identities. The signature experience is a living, freely navigable map of human curiosity, connected to a personalised feed and meaningful conversations.

## How to use this specification

The product requirements describe the agreed concept and latest visual direction. Technical choices, numerical thresholds and launch policies identified as proposed are implementation recommendations, not approved business decisions. Use the accompanying refined Product Vision PDF as the visual reference; this document governs behaviour.

## Contents

01 Product principles • 02 Navigation and onboarding • 03 World Map • 04 Your Map • 05 Map interaction and rendering • 06 Conversations • 07 For You • 08 Publishing • 09 Interests and Activity • 10 Visual system • 11 Data and architecture • 12 Ranking • 13 Safety and reliability • 14 Build plan and acceptance • 15 Open decisions

# 01 / Product principles

Build the discovery qualities of Pinterest and the discussion depth of Reddit into a single continuous spatial experience. The map is not a decorative homepage or a static mind-map diagram: it is an interactive way to browse the same content that appears in the feed.

## Non-negotiable product rules

- Ideas over identities: do not create public follower counts, influencer leaderboards or a people-first feed. Users follow topics and subtopics.

- Three primary tabs only: Explore, For You, Activity. Publishing, search and profile are utility actions, not additional primary tabs.

- Explore has exactly two map modes: World Map and Your Map. Each occupies the entire canvas; never show a split-screen map.

- Your Map opens with relevant actual thoughts already attached to topics. Do not require users to drill through empty categories before finding content.

- Keep minority viewpoints discoverable. Agreement may affect prominence, but must not erase disagreement or turn popularity into truth.

- One shared content system: a thought published or voted on in one view must update all other views.

## Target experience

A user should be able to open the app, discover an interesting question within seconds, read competing perspectives, contribute an answer and continue exploring without losing their place. Success is curiosity and meaningful interaction, not time spent scrolling alone.

# 02 / Navigation and onboarding

## App shell

Mobile: bottom navigation with Explore, For You and Activity. Desktop: equivalent top navigation with the map filling the available workspace. Logo at top left; search and account controls at top right. Proposed: a small persistent compose action accessible from Explore and For You.

## First visit

Proposed onboarding: let a new user choose several topics or skip selection. Open Explore with World Map available and a populated Your Map based on selected interests or diverse starter content. Do not require following people. Allow browsing before account creation if the launch policy permits; require authentication for publishing, voting and syncing personal preferences.

## State and routing

Maintain independent camera positions for World Map and Your Map, feed position, and the selected discussion. Switching tabs or returning from a thought restores the prior state. Deep links identify a topic, thought or reply, not screen coordinates. Search returns topics and thoughts and can focus the selected result in Explore.

## Account

Profile is secondary to content. Provide account settings, privacy, notification controls and saved thoughts. ThinkerLevel is a possible later quality-based recognition mechanism, not a follower count.

# 03 / World Map

The World Map is the broad, shared universe of subjects. Show large organic topic territories such as Psychology, Sport, Music, Science, Technology, Food, Life and Culture. At the initial scale, keep the map readable and spacious; avoid flooding the screen with every question. Partial bubbles at the edges imply the world continues beyond the viewport.

<img src="media/image1.png" style="width:6.8in;height:3.825in" />

Behaviour: drag freely in any direction; pinch or scroll to zoom into a territory; reveal subtopics and thoughts progressively. Tap a topic to focus it, then reveal its branches. Topic counts in the artwork are illustrative; use actual eligible counts or omit them.

# 04 / Your Map

A personalised, living map of the user’s interests. On entry, show several relevant topic clusters with specific questions, statements and theories already connected. The user can immediately select any visible thought. Do not merely reproduce World Map with a filter applied.

<img src="media/image2.png" style="width:6.8in;height:3.825in" />

Topics can connect across domains when a genuine relationship exists. The map should not force all interests into a single permanent central hub. The visual layout may evolve, but should preserve the user’s current reading position.

# 05 / Personalised map examples

These are illustrative user profiles, not separate app modes. The same layout and interaction engine must support all combinations of interests.

<img src="media/image3.png" style="width:6.8in;height:3.825in" />

## Sport and football

Example branches: Football, Performance, Players, Tactics, Rivalries, Fitness. Example thoughts: “Has football become more about business than the game?”; “Talent is overrated without discipline”; “Would you rather win trophies or build a legacy?”

# 06 / Personalised map examples (continued)

<img src="media/image4.png" style="width:6.8in;height:3.825in" />

Science and technology: AI, Space, Health Tech, Environment and Future. Example thoughts: “Will AI ever be truly conscious?”; “Should we prioritise curing diseases over enhancing humans?”; “Technology can connect us without making us less lonely.”

<img src="media/image5.png" style="width:6.8in;height:3.825in" />

Music and culture: Music, Identity, Society and Trends. Example thoughts: “Is music more about escape or expression?”; “Our music taste reflects who we want to be”; “Can music shape social change?”

# 07 / Map interaction and rendering

## Continuous camera

Use a world-coordinate canvas and camera transform (translation and scale). Touch drag pans; two-finger pinch zooms around the gesture midpoint. Desktop supports click-drag, trackpad pinch and cursor-centred wheel zoom. No visible plus/minus zoom buttons in the default design. Provide accessible alternatives via keyboard and assistive controls.

## Semantic zoom

At low zoom show topic names and optionally counts. At intermediate zoom reveal subtopics and selected thoughts. At close zoom show full thought text, actions and replies. Use smooth fades and scale transitions, not abrupt navigation to unrelated pages. Tap to focus and expand a node; allow collapse and return.

## Layout and motion

Use irregular, soft gradient shapes with curved organic connectors. Avoid rigid grids, straight spoke diagrams and excessive glow. Proposed implementation: deterministic seeded positions, collision avoidance, bounded node sizes and local layout updates. Preserve an anchor node when expanding branches or loading new content. Use gentle momentum and reduced-motion support.

## Performance

Target 60 fps on representative devices, subject to profiling. Render only visible nodes plus a buffer, use spatial indexing, fetch branches on demand and cache recent regions. Limit simultaneous text labels and connector detail at distant zoom. Never load the entire global graph into memory. Show recoverable loading states without resetting the camera.

# 08 / Living conversations

A thought is a root contribution. Replies are independent nodes attached to their parent; replies to replies create deeper branches. A discussion may also have related-thought links, but these are not parent-child relationships.

<img src="media/image6.png" style="width:6.8in;height:3.825in" />

Tap a thought to read its content and reveal perspectives. Each eligible response has its own agree/disagree counts and reply action. A user can change or remove their vote; proposed: one active vote per user per node. Open questions invite responses rather than agreement with the question itself.

Agreement increases visual prominence within caps. Preserve minority and newer responses through alternate sorting or expansion. Do not make vote totals the sole ranking criterion.

# 09 / For You

A vertically swiped, thought-first feed. Present one question or perspective at a time in a softly glowing bubble-inspired card, with restrained typography, generous whitespace and no distracting imagery.

<img src="media/image7.png" style="width:6.8in;height:3.825in" />

## Interaction rules

For You blends followed topics, related interests, contrasting viewpoints and discovery. Following focuses on explicitly followed topics. Questions offer Discuss, Save and Explore; opinions also offer Agree and Disagree. Provide a reply composer and a direct link to the corresponding map node. For vote-based prompts, optionally reveal results after voting. Preserve feed position on return.

# 10 / Submit a thought

Provide a dedicated composer without introducing a fourth primary tab. The user can publish a question, perspective, idea or theory; a reply instead attaches to an existing thought or response.

<img src="media/image8.png" style="width:6.8in;height:3.825in" />

## Publishing sequence

1\. Write the contribution and choose its type. 2. Suggest relevant topics using classification; let the user confirm, remove or add topics. 3. Validate content and permissions, submit once, and return a success state with View in Explore. The same canonical thought can appear under multiple topics without duplicating votes or replies.

Proposed: save drafts locally, support retry on network failure, and use idempotency keys to prevent duplicate publishing. Character limits and attachment support remain open decisions.

# 11 / Interests and Activity

## Following interests

Allow follow/unfollow on topics and subtopics from Explore, search and account settings. Update Your Map and Following when preferences change. Related topics may be recommended in For You but should not be silently added to the explicit follow list. Proposed: topic mute and reset recommendations controls.

<img src="media/image9.png" style="width:6.8in;height:3.825in" />

Activity shows replies, mentions, agreements, disagreements and relevant trending milestones. Selecting an event opens the exact thought or reply in context. Proposed: group repetitive vote notifications, mark read/unread, mute a discussion, and respect push notification preferences. Avoid public popularity metrics for users.

# 12 / Visual system

## Brand

Always use lowercase thoughts with a lavender question mark (#A78BFA). Slogan: Get lost in thought. Use a near-black background (proposed base \#101019), restrained purple gradients, white primary text and muted secondary text.

## Map design

Organic irregular shapes, soft luminous edges, subtle depth and curved connections. Example colours: purple psychology, green life, amber music, pink culture or relationships, blue science or technology. Colour assignments are illustrative; ensure labels and icons also identify topics. Larger bubbles represent broad topics or prominent thoughts, not rigid rectangular cards.

## Feed and composer

The feed echoes the map through subtle bubble-shaped gradients, without the visual density of Explore. Keep question text modest, not oversized. Composer controls should use the same dark surfaces and lavender accent. Avoid excessive neon, ornamental imagery and influencer-style profile headers.

## Responsive and accessible

Use the full available canvas on desktop, never split World Map and Your Map. Mobile controls must remain reachable with safe-area padding. Proposed: WCAG 2.2 AA contrast, scalable text, screen-reader labels, keyboard navigation, reduced motion and a list-based accessible alternative to spatial exploration.

# 13 / Data model and architecture (proposed)

Use a shared backend for all clients. A relational database with indexed adjacency tables is sufficient for the initial graph; a specialised graph database is optional if measured query needs justify it.

- User: id, account status, settings, timestamps; public profile fields separate from private preferences.

- Topic: id, name, slug, parent topic, description, status, visual metadata. TopicLink: source, target, relation type.

- Contribution: id, author id, type, body, parent id (null for root), root id, status, timestamps. ContributionTopic: contribution id, topic id, relevance.

- Vote: user id, contribution id, value (+1 or −1), timestamps; unique pair. Follow: user id, topic id; unique pair. Save: user id, contribution id.

- Notification: recipient, actor, event type, target id, read state. Report: reporter, target, reason, status. PreferenceSignal: user, event, topic or contribution, timestamp.

## Services and API contracts

Provide authenticated endpoints for topics/search, viewport or branch retrieval, personalised map, cursor-paginated feeds, create/reply, vote, follow, save, activity and reports. Enforce authorization server-side. Return stable IDs, moderation state and aggregate counts. Use transactions for writes, optimistic UI with rollback, and server reconciliation.

## Client architecture

Proposed: cross-platform mobile client plus responsive web client, shared types and API contracts; GPU-accelerated canvas renderer for map and native/DOM UI for text entry and accessibility. Select the actual framework after testing gesture fidelity and performance.

# 14 / Personalisation and ranking (proposed)

Use explicit follows as the strongest initial signal. Additional signals may include topic views, saves, replies, votes and skips. Do not interpret disagreement as disinterest automatically. Give users control over inferred preferences.

## Candidate selection

Filter out removed, blocked or muted content first. Retrieve recent and high-quality thoughts from followed topics, related topics and a diverse discovery pool. Rank by relevance, freshness, conversation quality and diversity; cap the influence of raw engagement. A starting For You mix could be 50% followed, 25% related, 15% novel and 10% trending; this is a test hypothesis, not a fixed requirement.

## Your Map construction

Select a bounded set of topic clusters and representative thoughts, diversify across interests, then generate a stable local layout. Include both questions and statements. Expand branches on demand. Recompute recommendations asynchronously and avoid moving visible nodes while the user reads.

## AI assistance

AI may suggest topic tags and cross-topic bridges; users confirm publishing categories. AI-generated starter content must be clearly labelled, never presented as authentic community contributions. Do not invent engagement counts. Use human review for uncertain moderation decisions.

## Evaluation

Measure time to first meaningful interaction, topic diversity, successful map navigation, quality of replies, hide/report rates and return visits. Do not optimise solely for session length or agreement totals.

# 15 / Safety, privacy and reliability (proposed)

Before public launch, implement content reporting, blocking, moderation queues, rate limits, spam detection and appeals. Remove prohibited content from all views and search; preserve only necessary internal audit records under a defined retention policy. Handle harassment and misinformation with clear policies rather than relying on community voting.

## Privacy and security

Use secure authentication, encrypted transport, least-privilege access and server-side validation. Provide account deletion and data export workflows. Document what personalisation signals are collected and why; minimise collection. Assess UK GDPR, age policy and applicable online safety obligations before launch. Do not infer sensitive characteristics for recommendations without a lawful and explicitly approved basis.

## Reliability

Handle offline browsing of cached content, loading, empty results, failed writes and deleted nodes. Show a clear retry state. Use backups, monitoring, error reporting and abuse alerts. Test concurrency for votes and replies, and ensure counts reconcile across clients.

# 16 / Build sequence and acceptance

## Phase 1 — interactive prototype

Build a seeded local dataset and functional map renderer first. Demonstrate two map modes, free pan, anchored zoom, semantic detail, branching replies, swipe feed and composer. Use the approved artwork as reference, not as static screens masquerading as interactions.

## Phase 2 — connected MVP

Add accounts, persistence, topic following, personalised map, search, votes, replies, publishing, saved thoughts, feed, Activity and moderation. Deploy to a limited test group.

## Phase 3 — discovery and growth

Tune ranking and map layout from testing. Consider Rabbit Hole journeys, Mind Library, Thought Bridges, Change My Mind and quality-based ThinkerLevel only after the core experience works.

## Release acceptance checklist

- Exactly two Explore toggles; one full canvas at a time on mobile and desktop.

- Your Map immediately shows multiple relevant topics and readable connected thoughts; different test profiles yield different maps.

- Pan and zoom remain smooth; opening and closing a branch preserves context.

- Publish once, see the same thought in Explore and eligible feed results; votes and replies reconcile across views.

- For You uses bubble-inspired minimal design and context-appropriate actions; Following respects explicit follows.

- Report, block, delete, retry and accessibility paths are tested; no fake live engagement counts.

# 17 / Decisions required before production

The concept is sufficiently defined for an interactive prototype. The following decisions must be agreed before committing to a production architecture or public launch.

- Platform priority: iOS first, Android and web simultaneously, or responsive web prototype first.

- Account policy: guest browsing, display names, minimum age, identity and verification requirements.

- Content policy: character limits, links, images, edits, deletion, topic creation and moderation staffing.

- Commercial model: free access, advertising, subscriptions or other revenue; no monetisation model is assumed here.

- Ranking: weights, quality signals, vote visibility, bubble size caps and refresh cadence after usability tests.

- Operational targets: supported devices, scale, latency budgets, hosting region, budget and launch timeline.

## Source and precedence

Visual reference: thoughts_product_vision_refined.pdf (December 2026), particularly slides 2–6 and 8–11. Earlier blueprint concepts are used only where consistent with the latest agreed design. The latest two-map model supersedes earlier filters. Example content and counts in the artwork are illustrative. Technical recommendations in this document are proposed, not claims that the app has already been implemented.
