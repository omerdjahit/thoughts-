/**
 * TEMPORARY font preview, so Omer can pick the app's typeface on the real map.
 * Each option sets the interface font (--font-brand) and the thought font (--font-thought).
 * Once a pair is chosen, hard-code it in layout.tsx / globals.css and delete this file and FontPicker.
 */
export type FontChoice = { id: string; name: string; note: string; sans: string; serif: string };

export const FONT_CHOICES: FontChoice[] = [
  { id: "jakarta", name: "Jakarta + Fraunces", note: "Modern UI, literary serif thoughts (current)", sans: "--f-jakarta", serif: "--f-fraunces" },
  { id: "manrope", name: "Manrope", note: "One clean, refined sans everywhere", sans: "--f-manrope", serif: "--f-manrope" },
  { id: "instrument", name: "Instrument", note: "Editorial: crisp sans with an elegant serif", sans: "--f-isans", serif: "--f-iserif" },
  { id: "inter", name: "Inter + Newsreader", note: "Neutral UI, newspaper-style serif thoughts", sans: "--f-inter", serif: "--f-newsreader" },
  { id: "dmsans", name: "DM Sans", note: "Soft, friendly sans everywhere", sans: "--f-dmsans", serif: "--f-dmsans" },
];

const KEY = "thoughts-font";
const listeners = new Set<() => void>();
let current = "jakarta";

function apply(id: string) {
  const c = FONT_CHOICES.find((f) => f.id === id) ?? FONT_CHOICES[0];
  current = c.id;
  const root = document.documentElement.style;
  root.setProperty("--font-brand", `var(${c.sans})`);
  root.setProperty("--font-thought", `var(${c.serif})`);
}

if (typeof window !== "undefined") {
  try {
    apply(localStorage.getItem(KEY) ?? "jakarta");
  } catch {
    apply("jakarta");
  }
}

export const fontChoice = {
  get: () => current,
  set(id: string) {
    apply(id);
    try {
      localStorage.setItem(KEY, id);
    } catch {}
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
