"use client";

import { useUi, type MapMode } from "@/store/ui";

const MODES: { id: MapMode; label: string }[] = [
  { id: "world", label: "World Map" },
  { id: "yours", label: "Your Map" },
];

/** Exactly two map modes. Each fills the whole canvas; never split-screen. */
export function MapToggle() {
  const mode = useUi((s) => s.mapMode);
  const setMode = useUi((s) => s.setMapMode);
  return (
    <div
      role="tablist"
      aria-label="Map"
      className="flex w-full max-w-sm rounded-full border border-ink-line bg-ink/70 p-0.5 backdrop-blur md:p-1"
    >
      {MODES.map((m) => (
        <button
          key={m.id}
          role="tab"
          type="button"
          aria-selected={mode === m.id}
          onClick={() => setMode(m.id)}
          className={`flex-1 rounded-full py-1 text-xs transition-colors md:py-1.5 md:text-sm ${
            mode === m.id ? "bg-lavender-deep text-white shadow-[0_0_18px_-4px_#7c3aed]" : "text-muted hover:text-white"
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
