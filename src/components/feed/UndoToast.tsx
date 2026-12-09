"use client";

import { useEffect } from "react";
import { Undo2 } from "lucide-react";
import { useContent } from "@/store/content";
import { useFeedState } from "@/store/feed";

const SHOW_MS = 5000;

/** "Agreed. Bring back": a short-lived way to undo the last swipe. */
export function UndoToast() {
  const last = useFeedState((s) => s.lastSwipe);
  const setLast = useFeedState((s) => s.setLastSwipe);
  const unmark = useFeedState((s) => s.unmark);
  const requestUndo = useFeedState((s) => s.requestUndo);
  const vote = useContent((s) => s.vote);

  useEffect(() => {
    if (!last) return;
    const t = setTimeout(() => setLast(null), SHOW_MS);
    return () => clearTimeout(t);
  }, [last, setLast]);

  if (!last) return null;

  const bringBack = () => {
    const cur = useContent.getState().myVotes[last.thoughtId];
    // Put your vote back how it was (the store toggles, so repeat the same value to clear it).
    if (last.prev === undefined) {
      if (cur === last.value) vote(last.thoughtId, last.value);
    } else if (cur !== last.prev) vote(last.thoughtId, last.prev);
    unmark(last.key);
    requestUndo(last.key);
    setLast(null);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 md:bottom-8">
      <div
        role="status"
        className="pointer-events-auto flex animate-[sheet-up_0.25s_ease-out] items-center gap-3 rounded-full border border-white/10 bg-ink-raised/95 py-2 pr-2 pl-5 text-sm shadow-xl backdrop-blur"
      >
        <span className={last.value === 1 ? "text-agree" : "text-disagree"}>{last.value === 1 ? "Agreed" : "Disagreed"}</span>
        <button
          type="button"
          onClick={bringBack}
          className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 font-semibold text-white transition-colors hover:bg-white/20"
        >
          <Undo2 size={15} aria-hidden /> Bring back
        </button>
      </div>
    </div>
  );
}
