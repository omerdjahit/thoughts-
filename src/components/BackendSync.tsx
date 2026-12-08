"use client";

import { useEffect } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import * as backend from "@/lib/backend";
import { loadDisplayName } from "@/lib/auth";
import { useAccount } from "@/store/account";
import { useContent } from "@/store/content";
import { useNotice } from "@/store/notice";
import { fromBubbleRow, useBubbles } from "@/store/bubbles";

const VOTE_REFRESH_MS = 30_000;

/**
 * Connects the app to the shared database when it's configured: loads everyone's
 * thoughts and replies, follows new ones live, refreshes vote totals, and keeps
 * the signed-in user's votes, saves and follows in step. Renders nothing.
 */
export function BackendSync() {
  useEffect(() => {
    const db = supabase();
    if (!db) return;
    let stopped = false;
    let currentUser: string | null | undefined; // undefined until the first auth event
    const content = () => useContent.getState();

    const refreshCounts = () =>
      backend
        .loadVoteCounts()
        .then((v) => !stopped && content().setVoteCounts(v))
        .catch((e) => console.warn("vote totals", e));

    backend
      .loadContributions()
      .then((c) => !stopped && content().setRemote(c))
      .catch((e) => {
        console.error("load thoughts", e);
        useNotice.getState().show(`Couldn't load everyone's thoughts: ${backend.explain(e)}`);
      });
    refreshCounts();

    const refreshBubbles = () =>
      backend
        .loadBubbles()
        .then(({ bubbles, members }) => !stopped && useBubbles.getState().setRemote(bubbles.map(fromBubbleRow), members))
        .catch((e) => console.warn("bubbles", e));
    refreshBubbles();

    const stopLive = backend.onContributionChanges({
      insert: (c) => content().receive(c),
      update: (c) => content().receiveUpdate(c),
      remove: (id) => content().receiveDelete(id),
    });
    const timer = setInterval(refreshCounts, VOTE_REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      refreshCounts();
      refreshBubbles();
    };
    document.addEventListener("visibilitychange", onVisible);

    const handleSession = async (session: Session | null) => {
      const userId = session?.user.id ?? null;
      if (userId === currentUser) return;
      currentUser = userId;
      const account = useAccount.getState;

      if (!userId) {
        useAccount.setState({ status: "signed-out", me: null });
        content().clearMine();
        refreshCounts();
        return;
      }

      try {
        const displayName = await loadDisplayName(userId);
        if (!displayName) throw new Error("This account has no profile.");
        useAccount.setState({ status: "signed-in", me: { id: userId, displayName } });
        // Signed in after being asked to (e.g. to post): close the sheet so they can carry on.
        if (account().sheetReason && !account().recovering) account().closeSheet();

        // Bring anything saved or followed on this device into the account.
        const mine = await backend.loadMine();
        const local = content();
        const newSaves = Object.keys(local.saved).filter((id) => !mine.saved.includes(id));
        await backend.putMany("saves", newSaves);
        if (!mine.follows.length) {
          const follows = Object.keys(local.followedTopics);
          await backend.putMany("follows", follows);
          mine.follows = follows;
        }
        if (stopped) return;
        content().setMine({ ...mine, saved: [...mine.saved, ...newSaves] });
        refreshCounts();
      } catch (e) {
        console.error("sign in", e);
        useNotice.getState().show(`Couldn't load your account: ${backend.explain(e)}`);
      }
    };

    const { data } = db.auth.onAuthStateChange((event, session) => {
      // Supabase advises not to await other calls inside this callback.
      setTimeout(() => {
        if (stopped) return;
        if (event === "PASSWORD_RECOVERY") useAccount.setState({ sheetOpen: true, recovering: true });
        handleSession(session);
      }, 0);
    });

    return () => {
      stopped = true;
      stopLive();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      data.subscription.unsubscribe();
    };
  }, []);

  return null;
}
