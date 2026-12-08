"use client";

import { useEffect } from "react";
import { Focus, X } from "lucide-react";
import { rootOf, topicsById } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { useUi } from "@/store/ui";

/** Shown in Focus mode instead of the location trail: what you're focused on, and the way out. */
export function FocusBar() {
  const focus = useUi((s) => s.focus);
  const setFocus = useUi((s) => s.setFocus);

  useEffect(() => {
    if (!focus) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFocus(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focus, setFocus]);

  const topic = focus ? topicsById.get(focus) : undefined;
  if (!topic) return null;
  const color = topicStyle(rootOf(topic.id)?.id).color;
  return (
    <div
      className="pointer-events-auto mt-2 flex items-center gap-3 rounded-full border border-ink-line bg-ink/80 py-1.5 pr-1.5 pl-4 backdrop-blur"
      style={{ boxShadow: `0 0 26px -8px ${color}` }}
    >
      <Focus size={16} aria-hidden style={{ color }} />
      <p className="text-sm">
        <span className="text-muted">Focus · </span>
        <span className="font-semibold">{topic.name}</span>
      </p>
      <button
        type="button"
        onClick={() => setFocus(null)}
        className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-white/20"
      >
        <X size={14} aria-hidden /> Exit
      </button>
    </div>
  );
}
