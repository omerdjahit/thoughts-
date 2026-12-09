"use client";

import { TYPE_TONE } from "@/lib/type-style";
import { useUi, type ThoughtType } from "@/store/ui";

const OPTIONS: { id: ThoughtType | null; label: string }[] = [
  { id: null, label: "All" },
  { id: "question", label: "Questions" },
  { id: "idea", label: "Ideas" },
  { id: "perspective", label: "Perspectives" },
];

/** Map filter: show every thought, or only questions, ideas or perspectives. Topics always stay. */
export function TypeFilter() {
  const value = useUi((s) => s.typeFilter);
  const setValue = useUi((s) => s.setTypeFilter);
  return (
    <div
      role="radiogroup"
      aria-label="Show thoughts"
      className="pointer-events-auto mt-2 flex items-center gap-0.5 rounded-full border border-ink-line bg-ink/75 p-0.5 text-xs backdrop-blur"
    >
      {OPTIONS.map((o) => {
        const on = value === o.id;
        const tone = o.id ? TYPE_TONE[o.id] : undefined;
        return (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => setValue(o.id)}
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors ${
              on ? "bg-white/12 font-semibold text-white" : "text-muted hover:text-white"
            }`}
            style={on && tone ? { boxShadow: `inset 0 0 0 1px ${tone}66` } : undefined}
          >
            {tone && <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: tone }} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
