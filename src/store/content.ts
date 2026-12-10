"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { SEED, currentTopicIds, voteTotals } from "@/lib/content";
import { canVote, type Contribution, type ContributionType, type VoteValue } from "@/lib/types";
import { backendEnabled } from "@/lib/supabase";
import * as backend from "@/lib/backend";
import { toggleTopic } from "@/lib/follows";
import { checkPost } from "@/lib/moderation";
import { requireAccount, useAccount } from "./account";
import { useNotice } from "./notice";
import { authorKey, useSocial } from "./social";

/**
 * The single shared content store. Every view (map, feed, activity) reads from
 * here, so a vote or save in one place shows up everywhere.
 *
 * Without the shared database everything stays on-device (localStorage), as in
 * the original prototype. With it (see lib/supabase.ts), actions update the
 * store straight away and are then written to the database in the background;
 * <BackendSync> loads everyone's content and keeps it fresh.
 */
interface ContentState {
  contributions: Contribution[];
  /** the current user's single active vote per contribution */
  myVotes: Record<string, VoteValue>;
  saved: Record<string, true>;
  followedTopics: Record<string, true>;
  /** thoughts and replies written on this device without an account (persisted) */
  myReplies: Contribution[];
  /** content from the shared database (everyone's thoughts and replies) */
  remote: Contribution[];
  /** other people's votes from the shared database, not counting the current user's */
  otherVotes: backend.VoteCounts;
  /** Returns false if it couldn't be done (e.g. the user needs to sign in first). */
  vote: (id: string, value: VoteValue) => boolean;
  toggleSave: (id: string) => void;
  toggleFollow: (topicId: string) => void;
  /** Replace the followed topics in one go (e.g. from the topic picker), syncing only what changed. */
  setFollows: (next: Record<string, true>) => void;
  /** Returns false if the reply wasn't posted (empty, or the user needs to sign in first). */
  addReply: (parentId: string, body: string, stance?: VoteValue) => boolean;
  /** Publish a new root thought; returns its id, or null if it wasn't posted (sign-in needed, or a posting filter said no). */
  addThought: (input: {
    type: ContributionType;
    body: string;
    topicIds: string[];
    /** quoting another thought */
    quoteId?: string;
    /** posting inside a community bubble */
    bubbleId?: string;
  }) => string | null;
  /** Change your own thought or reply within the edit window. Returns false if not allowed. */
  editContribution: (id: string, body: string) => boolean;
  /** Delete your own thought or reply. With replies under it, it stays as "deleted" so the conversation survives. */
  deleteContribution: (id: string) => void;
  /** Re-apply mutes, blocks and reports (called when they change). */
  refresh: () => void;
  /** --- used by BackendSync for edits and deletes made elsewhere --- */
  receiveUpdate: (c: Contribution) => void;
  receiveDelete: (id: string) => void;
  /** --- used by BackendSync --- */
  setRemote: (remote: Contribution[]) => void;
  receive: (c: Contribution) => void;
  setVoteCounts: (all: backend.VoteCounts) => void;
  setMine: (mine: { votes: Record<string, VoteValue>; saved: string[]; follows: string[] }) => void;
  /** forget the signed-in user's votes (on sign out) */
  clearMine: () => void;
}

export const DEFAULT_FOLLOWS = ["psychology", "music", "technology"];

const newId = () =>
  backendEnabled && typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Who to show as the author of something the current user writes. */
function author(): Pick<Contribution, "authorName" | "authorId"> {
  const me = useAccount.getState().me;
  return me ? { authorName: me.displayName, authorId: me.id } : { authorName: "You" };
}

/** True when this was written by the current user (on this device, or with their account). */
export function isMine(c: Contribution): boolean {
  const me = useAccount.getState().me;
  return c.authorName === "You" || (!!me && c.authorId === me.id);
}

/** "You" for the current user's own content, otherwise the author's display name. */
export function authorLabel(c: Contribution): string {
  return isMine(c) ? "You" : (c.authorName ?? "Anonymous");
}

/** How long after posting you can still edit. */
export const EDIT_WINDOW_MS = 15 * 60_000;

export const canEdit = (c: Contribution, now = Date.now()) =>
  isMine(c) && !c.deleted && now - Date.parse(c.createdAt ?? "0") < EDIT_WINDOW_MS;

/** Hidden for this person: things they reported, and everything by people they muted or blocked. */
function hiddenFor(c: Contribution): boolean {
  const social = useSocial.getState();
  if (social.reported[c.id]) return true;
  if (isMine(c) || c.isSeed) return false;
  const key = authorKey(c);
  return !!social.muted[key] || !!social.blocked[key];
}

/** Seed, this device's posts and the shared database, without duplicates or hidden things. */
const combine = (local: Contribution[], remote: Contribution[]) => {
  const seen = new Set<string>();
  const out: Contribution[] = [];
  for (const c of [...SEED.contributions, ...local, ...remote]) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    if (!hiddenFor(c)) out.push(c);
  }
  return out;
};

/** Run the posting filters; shows the reason and returns false if the post should not go out. */
function allowed(kind: "thought" | "reply", body: string, parentId: string | null): boolean {
  const s = useContent.getState();
  const mine = [...s.myReplies, ...s.remote].filter(isMine);
  const problem = checkPost(kind, body, parentId, { mine, all: s.contributions, firstSeen: useSocial.getState().firstSeen });
  if (problem) useNotice.getState().show(problem);
  return !problem;
}

const fail = (what: string) => (error: unknown) => {
  console.error(what, error);
  useNotice.getState().show(`${what}: ${backend.explain(error)}`);
};

const signedIn = () => useAccount.getState().status === "signed-in";

export const useContent = create<ContentState>()(
  persist(
    (set, get) => ({
      contributions: SEED.contributions,
      myVotes: {},
      saved: {},
      followedTopics: Object.fromEntries(DEFAULT_FOLLOWS.map((t) => [t, true as const])),
      myReplies: [],
      remote: [],
      otherVotes: {},

      addReply: (parentId, body, stance) => {
        const parent = get().contributions.find((c) => c.id === parentId);
        const text = body.trim();
        if (!parent || !text) return false;
        if (!requireAccount("to reply")) return false;
        if (!allowed("reply", text, parentId)) return false;
        const reply: Contribution = {
          id: newId(),
          type: "perspective",
          body: text,
          parentId,
          rootId: parent.rootId ?? parent.id,
          topicIds: parent.topicIds,
          ...author(),
          createdAt: new Date().toISOString(),
          ...(stance && canVote(parent.type) ? { stance } : {}),
          ...(parent.bubbleId ? { bubbleId: parent.bubbleId } : {}),
        };
        publish(reply);
        return true;
      },

      addThought: ({ type, body, topicIds, quoteId, bubbleId }) => {
        if (!requireAccount("to post a thought")) return null;
        if (!allowed("thought", body, null)) return null;
        const thought: Contribution = {
          id: newId(),
          type,
          body: body.trim(),
          parentId: null,
          rootId: null,
          topicIds,
          ...author(),
          createdAt: new Date().toISOString(),
          ...(quoteId ? { quoteId } : {}),
          ...(bubbleId ? { bubbleId } : {}),
        };
        publish(thought);
        return thought.id;
      },

      // Tapping the same vote again removes it; tapping the other one switches it.
      vote: (id, value) => {
        if (!requireAccount("to agree or disagree")) return false;
        const before = get().myVotes[id];
        const next = before === value ? null : value;
        const apply = (v: VoteValue | null | undefined) =>
          set((s) => {
            const myVotes = { ...s.myVotes };
            if (v) myVotes[id] = v;
            else delete myVotes[id];
            return { myVotes };
          });
        apply(next);
        if (signedIn())
          backend.putVote(id, next).catch((e) => {
            apply(before);
            fail("Your vote wasn't saved")(e);
          });
        return true;
      },

      toggleSave: (id) => {
        const on = !get().saved[id];
        if (on && !requireAccount("to save thoughts")) return;
        const apply = (v: boolean) =>
          set((s) => {
            const saved = { ...s.saved };
            if (v) saved[id] = true;
            else delete saved[id];
            return { saved };
          });
        apply(on);
        if (signedIn())
          backend.putSave(id, on).catch((e) => {
            apply(!on);
            fail("That wasn't saved")(e);
          });
      },

      // Following works at any level; see lib/follows.ts for how parents and subtopics combine.
      toggleFollow: (topicId) => get().setFollows(toggleTopic(get().followedTopics, topicId)),

      setFollows: (next) => {
        const prev = get().followedTopics;
        set({ followedTopics: next });
        if (!signedIn()) return;
        const added = Object.keys(next).filter((id) => !prev[id]);
        const removed = Object.keys(prev).filter((id) => !next[id]);
        Promise.all([...added.map((id) => backend.putFollow(id, true)), ...removed.map((id) => backend.putFollow(id, false))]).catch(
          fail("Your topics weren't all saved"),
        );
      },

      editContribution: (id, body) => {
        const c = get().contributions.find((x) => x.id === id);
        const text = body.trim();
        if (!c || !canEdit(c)) {
          useNotice.getState().show("Thoughts can only be edited for 15 minutes after posting.");
          return false;
        }
        if (text === c.body) return true;
        const kind = c.parentId ? "reply" : "thought";
        // Check the new wording, but don't count the post being edited as a duplicate.
        const s0 = get();
        const others = [...s0.myReplies, ...s0.remote].filter((x) => isMine(x) && x.id !== id && x.createdAt !== c.createdAt);
        const problem = checkPost(kind, text, c.parentId, {
          mine: others.map((x) => ({ ...x, createdAt: "1970-01-01T00:00:00Z" })), // no rate limit for edits
          all: s0.contributions.filter((x) => x.id !== id),
          firstSeen: useSocial.getState().firstSeen,
        });
        if (problem) {
          useNotice.getState().show(problem);
          return false;
        }
        const before = c.body;
        const editedAt = new Date().toISOString();
        const apply = (b: string, at?: string) => replaceEverywhere(id, (x) => ({ ...x, body: b, editedAt: at }));
        apply(text, editedAt);
        if (signedIn())
          backend.editContribution(id, text).catch((e) => {
            apply(before, c.editedAt);
            fail("Your edit wasn't saved")(e);
          });
        return true;
      },

      deleteContribution: (id) => {
        const c = get().contributions.find((x) => x.id === id);
        if (!c || !isMine(c)) return;
        const hasReplies = get().contributions.some((x) => x.parentId === id);
        if (hasReplies) replaceEverywhere(id, (x) => ({ ...x, body: "", deleted: true }));
        else removeEverywhere(id);
        if (signedIn()) backend.deleteContribution(id).catch(fail("It wasn't deleted"));
      },

      refresh: () => set((s) => ({ contributions: combine(s.myReplies, s.remote) })),

      receiveUpdate: (c) => replaceEverywhere(c.id, (x) => ({ ...x, ...c })),
      receiveDelete: (id) => removeEverywhere(id),

      setRemote: (remote) => set((s) => ({ remote, contributions: combine(s.myReplies, remote) })),

      receive: (c) =>
        set((s) => {
          if (s.remote.some((x) => x.id === c.id) || s.contributions.some((x) => x.id === c.id)) return s;
          const remote = [...s.remote, c];
          return { remote, contributions: hiddenFor(c) ? s.contributions : [...s.contributions, c] };
        }),

      setVoteCounts: (all) =>
        set((s) => {
          // The totals include the user's own saved votes; take those out, since
          // voteTotals adds the live one back (so a tap shows instantly).
          const otherVotes: backend.VoteCounts = {};
          for (const [id, n] of Object.entries(all)) {
            const mine = signedIn() ? s.myVotes[id] : undefined;
            otherVotes[id] = {
              agree: Math.max(0, n.agree - (mine === 1 ? 1 : 0)),
              disagree: Math.max(0, n.disagree - (mine === -1 ? 1 : 0)),
            };
          }
          return { otherVotes };
        }),

      setMine: ({ votes, saved, follows }) =>
        set((s) => ({
          myVotes: votes,
          saved: { ...s.saved, ...Object.fromEntries(saved.map((id) => [id, true as const])) },
          followedTopics: follows.length
            ? Object.fromEntries(currentTopicIds(follows).map((id) => [id, true as const]))
            : s.followedTopics,
        })),

      clearMine: () => set({ myVotes: {} }),
    }),
    {
      name: "thoughts-content-v1",
      // Rehydrated on the client by <AppShell> to avoid server/client mismatches.
      skipHydration: true,
      // Seed and shared content come from code and the database; only the user's own actions persist.
      partialize: (s) => ({
        myVotes: s.myVotes,
        saved: s.saved,
        followedTopics: s.followedTopics,
        myReplies: s.myReplies,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<ContentState>;
        const myReplies = (p.myReplies ?? []).map((c) => ({ ...c, topicIds: currentTopicIds(c.topicIds) }));
        const followed = p.followedTopics
          ? { followedTopics: Object.fromEntries(currentTopicIds(Object.keys(p.followedTopics)).map((id) => [id, true as const])) }
          : {};
        return { ...current, ...p, ...followed, myReplies, contributions: combine(myReplies, current.remote) };
      },
    },
  ),
);

/** Add a new thought or reply now, then save it (to the database, or on this device). */
function publish(c: Contribution) {
  const shared = signedIn();
  // You hear about new replies in conversations you start or join.
  const root = c.rootId ?? c.id;
  if (!useSocial.getState().followedConvos[root]) useSocial.getState().toggleConvo(root);
  useContent.setState((s) =>
    shared
      ? { remote: [...s.remote, c], contributions: [...s.contributions, c] }
      : { myReplies: [...s.myReplies, c], contributions: [...s.contributions, c] },
  );
  if (!shared) return;
  backend.insertContribution(c).catch((e) => {
    useContent.setState((s) => ({
      remote: s.remote.filter((x) => x.id !== c.id),
      contributions: s.contributions.filter((x) => x.id !== c.id),
    }));
    fail(c.parentId ? "Your reply wasn't posted" : "Your thought wasn't posted")(e);
  });
}

function replaceEverywhere(id: string, fn: (c: Contribution) => Contribution) {
  useContent.setState((s) => {
    const map = (list: Contribution[]) => list.map((x) => (x.id === id ? fn(x) : x));
    return { myReplies: map(s.myReplies), remote: map(s.remote), contributions: map(s.contributions) };
  });
}

function removeEverywhere(id: string) {
  useContent.setState((s) => {
    const keep = (list: Contribution[]) => list.filter((x) => x.id !== id);
    return { myReplies: keep(s.myReplies), remote: keep(s.remote), contributions: keep(s.contributions) };
  });
}

/** Real counts, plus (in the prototype only) demo counts on seed content. */
export function useVoteCounts(id: string) {
  const mine = useContent((s) => s.myVotes[id]);
  const others = useContent((s) => s.otherVotes[id]);
  const c = useContent((s) => s.contributions.find((x) => x.id === id));
  return { ...voteTotals(c, mine, others), mine };
}

export function useReplyCount(id: string) {
  return useContent((s) => s.contributions.filter((c) => c.parentId === id).length);
}

/** Direct replies to a thought, oldest first (stable reference via the store array). */
export function useReplies(id: string) {
  const all = useContent((s) => s.contributions);
  return useMemo(() => all.filter((c) => c.parentId === id), [all, id]);
}
