"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ListFilter } from "lucide-react";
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

/**
 * Phones: the same filter folded into one small chip beside the map toggle, so it doesn't
 * cost a whole row of the screen. Tap it for the options.
 */
export function TypeFilterChip() {
  const value = useUi((s) => s.typeFilter);
  const setValue = useUi((s) => s.setTypeFilter);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [open]);
  const current = OPTIONS.find((o) => o.id === value) ?? OPTIONS[0];
  const tone = value ? TYPE_TONE[value] : undefined;
  return (
    <div ref={box} className="pointer-events-auto relative shrink-0">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`Show thoughts: ${current.label}`}
        onClick={() => setOpen(!open)}
        className={`flex h-full items-center gap-1 rounded-full border bg-ink/80 px-2.5 py-1.5 text-xs backdrop-blur ${
          value ? "border-white/25 text-white" : "border-ink-line text-muted"
        }`}
      >
        {tone ? (
          <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: tone }} />
        ) : (
          <ListFilter size={14} aria-hidden />
        )}
        {value ? current.label : "All"}
        <ChevronDown size={12} aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          role="radiogroup"
          aria-label="Show thoughts"
          className="absolute top-full right-0 z-30 mt-1.5 flex w-40 flex-col rounded-2xl border border-ink-line bg-ink-raised/95 p-1 text-sm shadow-xl backdrop-blur-xl"
        >
          {OPTIONS.map((o) => {
            const on = value === o.id;
            const t = o.id ? TYPE_TONE[o.id] : undefined;
            return (
              <button
                key={o.label}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setValue(o.id);
                  setOpen(false);
                }}
                className={`flex items-center gap-2 rounded-xl px-3 py-2 text-left ${on ? "bg-white/10 font-semibold text-white" : "text-white/80"}`}
              >
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: t ?? "rgba(255,255,255,0.4)" }} />
                {o.id ? o.label : "All thoughts"}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
