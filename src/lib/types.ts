export type ContributionType = "question" | "perspective" | "idea";

export interface Topic {
  id: string;
  name: string;
  /** null for top-level territories (Psychology, Sport…) */
  parentId: string | null;
}

export interface TopicLink {
  source: string;
  target: string;
  relation: "related";
}

export interface Contribution {
  id: string;
  type: ContributionType;
  body: string;
  /** null for a root thought; otherwise the contribution this replies to */
  parentId: string | null;
  /** the root thought of this conversation; null for a root thought */
  rootId: string | null;
  /** most specific first, then each ancestor, e.g. [tactics, football, sport] */
  topicIds: string[];
  /**
   * Seed content written for the prototype. Not shown in the UI for now
   * (see SHOW_SEED_LABEL in lib/content.ts and docs/decisions.md).
   */
  isSeed?: boolean;
  authorName?: string;
  /** account id of the author, for content in the shared database */
  authorId?: string;
  /** set when the author changed it after posting */
  editedAt?: string;
  /** removed by its author but kept because it has replies */
  deleted?: boolean;
  /** the thought this one quotes */
  quoteId?: string;
  /** the community bubble it was posted in */
  bubbleId?: string;
  createdAt?: string;
  /** Demo engagement on seed content (agree/disagree), added to real votes. See docs/decisions.md. */
  seedVotes?: { agree: number; disagree: number };
  /** For a reply to a perspective/idea: whether the author agrees (1) or disagrees (-1). Unset for seed replies and replies to questions. */
  stance?: VoteValue;
}

export type VoteValue = 1 | -1;

export interface SeedData {
  topics: Topic[];
  topicLinks: TopicLink[];
  contributions: Contribution[];
}

export const TYPE_LABEL: Record<ContributionType, string> = {
  question: "Question",
  perspective: "Perspective",
  idea: "Idea",
};

/** Questions invite replies, not agreement with the question itself. */
export const canVote = (type: ContributionType) => type !== "question";
