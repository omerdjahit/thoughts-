import type { Contribution } from "./types";

/**
 * One big question a day, the same for everyone (the date is in UTC). Prompts come from this
 * seeded list and rotate. Each day's question is a real Question thought (id `daily-YYYY-MM-DD`),
 * so answers are ordinary replies that show up on the map, in Activity and in the shared database.
 */
const PROMPTS: { q: string; topic: string }[] = [
  { q: "What is one belief you held at 18 that you've completely changed your mind about?", topic: "life--growing-up" },
  { q: "Is it better to be respected or liked?", topic: "relationships--friendship" },
  { q: "If you could master one skill overnight, which would change your life most?", topic: "money-and-work--careers" },
  { q: "What do we owe strangers?", topic: "philosophy--ethics" },
  { q: "Is the person you were five years ago someone you'd be friends with?", topic: "life--time" },
  { q: "What is a small thing that reliably makes your day better?", topic: "psychology--happiness" },
  { q: "Will we look back on social media the way we look back on smoking?", topic: "technology--social-media" },
  { q: "Is it ever right to break a promise?", topic: "philosophy--ethics" },
  { q: "What song takes you straight back to a specific moment?", topic: "music--memory" },
  { q: "Do we have more freedom than our grandparents, or just more choices?", topic: "culture--society" },
  { q: "What is the kindest thing someone has done for you without being asked?", topic: "relationships--friendship" },
  { q: "Can you really change who you are, or only how you act?", topic: "psychology--habits" },
  { q: "Would you rather know the date you'll die or the cause?", topic: "philosophy--existence" },
  { q: "Is talent overrated?", topic: "sport--competition" },
  { q: "What would you do with a free year and no money worries?", topic: "life--meaning" },
  { q: "Are we alone in the universe, and does it change how we should live?", topic: "science--space" },
  { q: "Is privacy a right or a luxury?", topic: "technology--privacy" },
  { q: "What is something everyone pretends to enjoy?", topic: "culture--trends" },
  { q: "Is forgiveness for the other person or for you?", topic: "relationships--breakups" },
  { q: "What is the best advice you ignored?", topic: "life--regret" },
  { q: "Is a job you love worth less pay?", topic: "money-and-work--work" },
  { q: "Will AI make us more creative or less?", topic: "technology--ai" },
  { q: "What does a good friendship need to survive distance?", topic: "relationships--friendship" },
  { q: "Is comfort the enemy of growth?", topic: "life--comfort" },
  { q: "What would you save first if your home was on fire, after the people?", topic: "life--home" },
  { q: "Is it fair that luck decides so much?", topic: "philosophy--justice" },
  { q: "What do you overthink the most?", topic: "psychology--overthinking" },
  { q: "Should we remember everything, if we could?", topic: "psychology--memory" },
  { q: "Is it wrong to want to be famous?", topic: "culture--identity" },
  { q: "What is one thing you would tell your younger self about money?", topic: "money-and-work--money" },
  { q: "Does the best team always win?", topic: "sport--football" },
  { q: "If you had to give up one sense, which would you keep?", topic: "science--mind" },
];

const DAY = 86_400_000;
const EPOCH = Date.UTC(2026, 11, 8);

export const dailyId = (n: number) => `daily-${n}`;
export const isDailyId = (id: string) => id.startsWith("daily-");

/** Id of the question for a given moment. Call on the client only (it reads the clock). */
export function dailyIdFor(nowMs: number): string {
  const n = Math.floor((nowMs - EPOCH) / DAY);
  return dailyId(((n % PROMPTS.length) + PROMPTS.length) % PROMPTS.length);
}

/** The whole rotation as Question thoughts. Fixed, so it is safe to build at load time. */
export function dailyContributions(): Contribution[] {
  return PROMPTS.map((p, i) => ({
    id: dailyId(i),
    type: "question",
    body: p.q,
    parentId: null,
    rootId: null,
    topicIds: [p.topic, p.topic.split("--")[0]],
    authorName: "Thoughts Team",
    isSeed: true,
    createdAt: new Date(EPOCH).toISOString(),
  }));
}
