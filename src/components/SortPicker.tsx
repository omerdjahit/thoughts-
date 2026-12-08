"use client";

import { SORT_LABEL, type SortMode } from "@/lib/sort";

/** Best / Newest / Most divided, for any list of replies. */
export function SortPicker({ value, onChange }: { value: SortMode; onChange: (m: SortMode) => void }) {
  return (
    <div role="radiogroup" aria-label="Sort replies" className="flex rounded-full border border-ink-line bg-ink/60 p-0.5 text-[11px]">
      {(Object.keys(SORT_LABEL) as SortMode[]).map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={value === m}
          onClick={() => onChange(m)}
          className={`rounded-full px-2.5 py-1 font-semibold transition-colors ${value === m ? "bg-white/12 text-white" : "text-faint hover:text-white"}`}
        >
          {SORT_LABEL[m]}
        </button>
      ))}
    </div>
  );
}
