"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Type } from "lucide-react";
import { FONT_CHOICES, fontChoice } from "@/lib/font-choice";

/** TEMPORARY: lets Omer try font pairs on the live map. Remove once one is chosen. */
export function useFontChoice() {
  return useSyncExternalStore(fontChoice.subscribe, fontChoice.get, () => "jakarta");
}

export function FontPicker({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const current = useFontChoice();
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Try fonts"
        className={`${className} px-3 py-2 text-xs`}
      >
        <Type size={14} aria-hidden />
        <span className="hidden sm:inline">Fonts</span>
      </button>
      {open && (
        <div className="pointer-events-auto absolute bottom-12 left-0 w-72 rounded-2xl border border-ink-line bg-ink-raised/95 p-2 shadow-2xl backdrop-blur">
          <p className="px-2 pt-1 pb-2 text-[11px] tracking-wide text-faint uppercase">Font preview (temporary)</p>
          {FONT_CHOICES.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => fontChoice.set(f.id)}
              className={`flex w-full items-start gap-2 rounded-xl px-2 py-2 text-left transition-colors hover:bg-white/5 ${
                current === f.id ? "bg-white/5" : ""
              }`}
            >
              <span className="mt-1 w-4 shrink-0 text-lavender">{current === f.id && <Check size={14} />}</span>
              <span>
                <span className="block text-sm font-semibold" style={{ fontFamily: `var(${f.sans})` }}>
                  {f.name}
                </span>
                <span className="block text-[15px] leading-snug text-white/85" style={{ fontFamily: `var(${f.serif})` }}>
                  Is loyalty worth more than winning?
                </span>
                <span className="block text-[11px] text-faint">{f.note}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
