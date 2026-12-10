"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Check, ChevronRight, Plus, Wand2, X } from "lucide-react";
import { rootTopics, topicsById } from "@/lib/content";
import { lineage } from "@/lib/follows";
import {
  ADD_PROMPT,
  allInside,
  branchesOf,
  examplesFor,
  findInside,
  followsFromPicks,
  pickedInside,
  togglePick,
  weightOf,
  type Picked,
} from "@/lib/interests";
import { topicStyle } from "@/lib/topic-style";
import { DEFAULT_FOLLOWS, useContent } from "@/store/content";
import { useOnboarding } from "@/store/onboarding";

/* ------------------------------------------------------------------ look */

/** The map's luminous orb, in CSS: lit when ticked, a tinted glass ring when not. */
function orb(color: string, on: boolean): React.CSSProperties {
  return on
    ? {
        background: `radial-gradient(circle at 34% 28%, color-mix(in oklab, ${color} 55%, white), ${color} 52%, color-mix(in oklab, ${color} 62%, #14122a))`,
        boxShadow: `0 0 26px -4px ${color}, inset 0 -6px 14px -6px rgba(0,0,0,.45)`,
        color: "white",
      }
    : {
        background: `color-mix(in oklab, ${color} 13%, #14122a)`,
        boxShadow: `inset 0 0 0 1.5px color-mix(in oklab, ${color} 60%, transparent)`,
        color: "rgba(255,255,255,.82)",
      };
}

const primaryBtn =
  "flex w-full items-center justify-center gap-2 rounded-full bg-lavender-deep px-5 py-3.5 font-semibold shadow-[0_0_30px_-8px_#a78bfa] transition-opacity disabled:opacity-40";

/** Start clean, unless they've already chosen (e.g. came back to adjust, or signed in to an account with topics). */
function initialPicks(editing: boolean): Picked {
  const follows = useContent.getState().followedTopics;
  const keys = Object.keys(follows);
  if (!editing && keys.sort().join() === [...DEFAULT_FOLLOWS].sort().join()) return {};
  const out: Picked = {};
  for (const id of keys) for (const t of lineage(id)) out[t] = true;
  return out;
}

/* ------------------------------------------------------------------ picker */

/**
 * The interest picker: every territory as a bubble ("tick all the ones you like"),
 * then each one you ticked opens into its branches, and you keep ticking as niche as
 * you want. "Add your own" drops a new bubble on the branch and shows it growing with
 * upvotes: a little lesson in how the map works. That bubble stays on this device.
 */
export function InterestPicker({
  onFigure,
  onDone,
  onClose,
  onSkip,
}: {
  onFigure?: () => void;
  /** Onboarding: "Skip for now", go in on popular topics and do this later from Profile */
  onSkip?: () => void;
  onDone: () => void;
  /** Editing your topics later (Profile, For You): starts from what you follow, can be closed, and saves at any step. */
  onClose?: () => void;
}) {
  const editing = !!onClose;
  const [picked, setPicked] = useState<Picked>(() => initialPicks(editing));
  const [step, setStep] = useState<"roots" | "branches">("roots");
  const [rootIdx, setRootIdx] = useState(0);
  const chosenRoots = rootTopics.filter((t) => picked[t.id]);
  const count = chosenRoots.length;

  const finish = () => {
    const next = followsFromPicks(picked);
    if (editing) {
      // Keep follows the picker can't show (e.g. a community bubble that hasn't loaded yet).
      for (const id of Object.keys(useContent.getState().followedTopics)) if (!topicsById.has(id)) next[id] = true;
    }
    useContent.getState().setFollows(next);
    onDone();
  };

  if (step === "roots" || !count)
    return (
      <RootStep
        picked={picked}
        toggle={(id) => setPicked((p) => togglePick(p, id))}
        onFigure={onFigure}
        onSkip={onSkip}
        onNext={() => {
          setRootIdx(0);
          setStep("branches");
        }}
        onSave={editing ? finish : undefined}
        onClose={onClose}
      />
    );

  const idx = Math.min(rootIdx, count - 1);
  const root = chosenRoots[idx];
  const last = idx === count - 1;
  return (
    <BranchStep
      key={root.id}
      rootId={root.id}
      roots={chosenRoots.map((r) => r.id)}
      onRoot={(id) => setRootIdx(chosenRoots.findIndex((r) => r.id === id))}
      picked={picked}
      setPicked={setPicked}
      onBack={() => (idx === 0 ? setStep("roots") : setRootIdx(idx - 1))}
      onClose={onClose}
      onSave={editing && !last ? finish : undefined}
      next={
        last
          ? { label: editing ? "Save my topics" : "Build my map", go: finish }
          : {
              label: `Next: ${chosenRoots[idx + 1].name}`,
              go: () => setRootIdx(idx + 1),
            }
      }
    />
  );
}

/* ------------------------------------------------------------------ step 1 */

function RootStep({
  picked,
  toggle,
  onFigure,
  onSkip,
  onNext,
  onSave,
  onClose,
}: {
  picked: Picked;
  toggle: (id: string) => void;
  onFigure?: () => void;
  onSkip?: () => void;
  onNext: () => void;
  onSave?: () => void;
  onClose?: () => void;
}) {
  const weights = useMemo(() => {
    const w = rootTopics.map((t) => weightOf(t.id));
    const max = Math.max(...w, 1);
    return new Map(rootTopics.map((t, i) => [t.id, w[i] / max]));
  }, []);
  const count = rootTopics.filter((t) => picked[t.id]).length;

  return (
    <PickerShell
      title={onSave ? "Your topics" : "Tick all the ones you like"}
      sub={
        onSave
          ? "Tick or untick, then save. Or go deeper to pick the exact parts of each one you follow."
          : "Pick as many as you want. Next, each one opens up so you can go deeper."
      }
      onClose={onClose}
      onSkip={onSkip}
      footer={
        onSave ? (
          <>
            <button type="button" disabled={!count} onClick={onSave} className={primaryBtn}>
              {count ? (
                <>
                  <Check size={17} aria-hidden /> Save <span className="opacity-70">· {count} picked</span>
                </>
              ) : (
                "Tick at least one"
              )}
            </button>
            <button
              type="button"
              disabled={!count}
              onClick={onNext}
              className="mt-2 flex w-full items-center justify-center gap-1.5 py-1.5 text-sm text-lavender disabled:opacity-40"
            >
              Go deeper into each one <ArrowRight size={14} aria-hidden />
            </button>
          </>
        ) : (
        <>
          <button type="button" disabled={!count} onClick={onNext} className={primaryBtn}>
            {count ? (
              <>
                Next <span className="opacity-70">· {count} picked</span> <ArrowRight size={16} aria-hidden />
              </>
            ) : (
              "Tick at least one"
            )}
          </button>
          {onFigure && (
            <button
              type="button"
              onClick={onFigure}
              className="mt-2 flex w-full items-center justify-center gap-1.5 py-1.5 text-sm text-lavender"
            >
              <Wand2 size={14} aria-hidden /> Not sure? Let us figure it out
            </button>
          )}

        </>
        )
      }
    >
      <ul className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-3 pt-2 pb-4">
        {rootTopics.map((t, i) => {
          const on = !!picked[t.id];
          const color = topicStyle(t.id).color;
          const size = Math.round(86 + 30 * (weights.get(t.id) ?? 0.5));
          return (
            <li
              key={t.id}
              className="ob-orb-in"
              style={{
                animationDelay: `${i * 35}ms`,
                marginTop: i % 2 ? 18 : 0,
              }}
            >
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(t.id)}
                className="ob-orb relative grid place-items-center rounded-full p-2 text-center leading-tight font-semibold"
                style={{
                  ...orb(color, on),
                  width: size,
                  height: size,
                  fontSize: size > 100 ? 15 : 13.5,
                }}
              >
                {t.name}
                {on && <Tick />}
              </button>
            </li>
          );
        })}
      </ul>
    </PickerShell>
  );
}

function Tick() {
  return (
    <span className="ob-tick absolute -top-0.5 -right-0.5 grid size-6 place-items-center rounded-full bg-white text-ink shadow" aria-hidden>
      <Check size={14} strokeWidth={3} />
    </span>
  );
}

/* ------------------------------------------------------------------ step 2 */

type Item = { kind: "topic"; id: string; name: string; more: number } | { kind: "custom"; name: string } | { kind: "add" };

const MAX_CUSTOM = 3;

function BranchStep({
  rootId,
  roots,
  onRoot,
  picked,
  setPicked,
  onBack,
  next,
  onClose,
  onSave,
}: {
  rootId: string;
  roots: string[];
  onRoot: (id: string) => void;
  picked: Picked;
  setPicked: React.Dispatch<React.SetStateAction<Picked>>;
  onBack: () => void;
  next: { label: string; go: () => void };
  onClose?: () => void;
  /** editing: save without going through the rest */
  onSave?: () => void;
}) {
  const [focus, setFocus] = useState(rootId);
  const [adding, setAdding] = useState(false);
  const [growing, setGrowing] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);
  const [hinted, setHinted] = useState(false);
  const custom = useOnboarding((s) => s.custom);
  const addCustom = useOnboarding((s) => s.addCustom);
  const color = topicStyle(rootId).color;
  const focusTopic = topicsById.get(focus);
  const path = lineage(focus).reverse();
  const mine = custom.filter((c) => c.parentId === focus);

  // Your own bubbles and "Add your own" come first, so they sit near the top or the centre, in view.
  const items: Item[] = [
    ...mine.map((c) => ({ kind: "custom" as const, name: c.name })),
    ...(mine.length < MAX_CUSTOM ? [{ kind: "add" as const }] : []),
    ...branchesOf(focus).map((t) => ({
      kind: "topic" as const,
      id: t.id,
      name: t.name,
      more: branchesOf(t.id).length,
    })),
  ];

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!growing) return;
    const t = setTimeout(() => setGrowing(null), 2600);
    return () => clearTimeout(t);
  }, [growing]);

  const tap = (id: string, name: string, more: number) => {
    const turningOn = !picked[id];
    setPicked((p) => togglePick(p, id));
    if (turningOn && more > 0 && !hinted) {
      setHinted(true);
      setToast({
        title: `${name} goes deeper`,
        body: "Tap the arrow on it to open it up and get even more specific.",
      });
    }
  };

  const add = (raw: string) => {
    const name = raw.trim().replace(/\s+/g, " ").slice(0, 32);
    setAdding(false);
    if (!name) return;
    const real = findInside(rootId, name);
    if (real) {
      if (!picked[real.id]) setPicked((p) => togglePick(p, real.id));
      const where = lineage(real.id)
        .reverse()
        .map((id) => topicsById.get(id)?.name)
        .join(" › ");
      setToast({
        title: `${real.name} is already on the map`,
        body: `Ticked it for you: ${where}.`,
      });
      return;
    }
    addCustom(focus, name);
    setGrowing(name);
    setToast({
      title: `${name}? We love that.`,
      body: "You've got our upvote. That's how the map works: the more people upvote something, the bigger it grows. (This one's just for you, it isn't posted.)",
    });
  };

  const here = pickedInside(picked, focus);
  const status =
    focus === rootId && !here
      ? `Following all of ${focusTopic?.name}. Tick branches to narrow it down.`
      : here
        ? `${here} ticked inside ${focusTopic?.name}`
        : `Tick what you like inside ${focusTopic?.name}`;

  return (
    <PickerShell
      title={focus === rootId ? `What about ${focusTopic?.name}?` : `Deeper into ${focusTopic?.name}`}
      sub={status}
      onClose={onClose}
      top={
        roots.length > 1 && (
          <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Your topics">
            {roots.map((id) => {
              const on = id === rootId;
              const c = topicStyle(id).color;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => onRoot(id)}
                  className="shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition-colors"
                  style={{
                    borderColor: on ? c : "var(--color-ink-line)",
                    background: on ? `color-mix(in oklab, ${c} 22%, transparent)` : "transparent",
                    color: on ? "white" : "var(--color-muted)",
                  }}
                >
                  {topicsById.get(id)?.name}
                </button>
              );
            })}
          </div>
        )
      }
      footer={
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="grid size-[52px] shrink-0 place-items-center rounded-full border border-ink-line text-muted hover:text-white"
          >
            <ArrowLeft size={18} aria-hidden />
          </button>
          <button type="button" onClick={next.go} className={primaryBtn}>
            {next.label} <ArrowRight size={16} aria-hidden />
          </button>
          {onSave && (
            <button
              type="button"
              onClick={onSave}
              className="shrink-0 rounded-full border border-ink-line px-4 font-semibold text-white hover:bg-white/5"
            >
              Save
            </button>
          )}
        </div>
      }
    >
      {path.length > 1 && (
        <nav aria-label="Where you are" className="-mt-1 mb-1 flex flex-wrap items-center gap-1 text-sm">
          {path.map((id, i) => (
            <span key={id} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={13} className="text-faint" aria-hidden />}
              {i < path.length - 1 ? (
                <button type="button" onClick={() => setFocus(id)} className="text-lavender hover:underline">
                  {topicsById.get(id)?.name}
                </button>
              ) : (
                <span className="font-semibold">{topicsById.get(id)?.name}</span>
              )}
            </span>
          ))}
        </nav>
      )}

      <Ring
        key={focus}
        center={{ name: focusTopic?.name ?? "", color }}
        items={items}
        picked={picked}
        color={color}
        growing={growing}
        onTopic={tap}
        onOpen={(id) => setFocus(id)}
        onAdd={() => setAdding(true)}
      />

      {toast &&
        createPortal(
          <div
            role="status"
            className="ob-toast fixed inset-x-4 top-[max(0.75rem,env(safe-area-inset-top))] z-[88] mx-auto max-w-md rounded-3xl border bg-ink-raised p-4 pr-10 shadow-2xl"
            style={{
              borderColor: `color-mix(in oklab, ${color} 50%, transparent)`,
            }}
          >
            <p className="font-semibold">{toast.title}</p>
            <p className="mt-0.5 text-sm leading-snug text-muted">{toast.body}</p>
            <button type="button" onClick={() => setToast(null)} aria-label="Dismiss" className="absolute top-3 right-3 p-1 text-faint">
              <X size={16} aria-hidden />
            </button>
          </div>,
          document.body,
        )}

      {adding &&
        createPortal(<AddSheet rootId={rootId} focus={focus} color={color} onAdd={add} onClose={() => setAdding(false)} />, document.body)}
    </PickerShell>
  );
}

/* ------------------------------------------------------------------ the ring */

interface Spot {
  x: number;
  y: number;
  d: number;
}

/** Bubbles around a centre, in units of the ring's width (the ring is 4:3 tall). */
function layout(n: number): { center: Spot; spots: Spot[] } {
  const cy = 2 / 3;
  const around = (count: number, rx: number, ry: number, d: number, offset: number): Spot[] =>
    Array.from({ length: count }, (_, i) => {
      const a = -Math.PI / 2 + offset + (i / count) * Math.PI * 2;
      return { x: 0.5 + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, d };
    });
  if (n <= 7)
    return {
      center: { x: 0.5, y: cy, d: 0.3 },
      spots: around(n, 0.35, 0.44, n <= 5 ? 0.23 : 0.21, 0),
    };
  const inner = Math.min(6, Math.round(n * 0.4));
  const outer = n - inner;
  return {
    center: { x: 0.5, y: cy, d: 0.25 },
    spots: [...around(inner, 0.245, 0.3, 0.165, Math.PI / inner), ...around(outer, 0.42, 0.54, 0.15, 0)],
  };
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function Ring({
  center,
  items,
  picked,
  color,
  growing,
  onTopic,
  onOpen,
  onAdd,
}: {
  center: { name: string; color: string };
  items: Item[];
  picked: Picked;
  color: string;
  growing: string | null;
  onTopic: (id: string, name: string, more: number) => void;
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const { center: c, spots } = layout(items.length);
  const H = (W * 4) / 3;

  return (
    <div
      ref={ref}
      className="relative mx-auto w-full max-w-[420px]"
      style={{ height: H || undefined, aspectRatio: W ? undefined : "3 / 4" }}
    >
      {W > 0 && (
        <>
          <svg className="absolute inset-0 size-full" viewBox={`0 0 1 ${4 / 3}`} aria-hidden>
            {spots.map((s, i) => {
              const it = items[i];
              const lit = it.kind === "custom" || (it.kind === "topic" && picked[it.id]);
              return (
                <line
                  key={i}
                  x1={c.x}
                  y1={c.y}
                  x2={s.x}
                  y2={s.y}
                  stroke={color}
                  strokeOpacity={lit ? 0.75 : 0.22}
                  strokeWidth={lit ? 0.006 : 0.004}
                  strokeDasharray={it.kind === "add" ? "0.012 0.012" : undefined}
                />
              );
            })}
          </svg>

          <Positioned spot={c} W={W}>
            <div
              className="ob-orb-in grid size-full place-items-center rounded-full p-2 text-center leading-tight font-bold"
              style={{
                ...orb(color, true),
                fontSize: Math.max(13, c.d * W * 0.14),
              }}
            >
              {center.name}
            </div>
          </Positioned>

          {items.map((it, i) => {
            const s = spots[i];
            const px = s.d * W;
            const label = it.kind === "topic" || it.kind === "custom" ? it.name : px < 72 ? "Add" : "Add your own";
            const fontSize = fitFont(label, px);
            const delay = 60 + i * 28;
            if (it.kind === "add")
              return (
                <Positioned key="add" spot={s} W={W} delay={delay}>
                  <button
                    type="button"
                    onClick={onAdd}
                    className="ob-orb grid size-full place-items-center rounded-full border-2 border-dashed p-1.5 text-center leading-tight font-semibold"
                    aria-label="Add your own"
                    style={{
                      fontSize,
                      borderColor: `color-mix(in oklab, ${color} 70%, transparent)`,
                      color,
                    }}
                  >
                    <span className="flex flex-col items-center gap-0.5">
                      <Plus size={Math.max(14, px * 0.22)} aria-hidden />
                      {label}
                    </span>
                  </button>
                </Positioned>
              );
            if (it.kind === "custom") {
              const grow = growing === it.name;
              return (
                <Positioned key={`c-${it.name}`} spot={s} W={W}>
                  <div
                    className={`${grow ? "ob-grow" : "ob-grown"} relative grid size-full place-items-center rounded-full p-1.5 text-center leading-tight font-semibold`}
                    style={{ ...orb(color, true), fontSize }}
                  >
                    <span className="line-clamp-3 break-words">{it.name}</span>
                    {grow && <Upvotes />}
                    {!grow && (
                      <span
                        className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-white text-[9px] font-bold text-ink shadow"
                        title="Your upvote"
                      >
                        ▲
                      </span>
                    )}
                  </div>
                </Positioned>
              );
            }
            const on = !!picked[it.id];
            return (
              <Positioned key={it.id} spot={s} W={W} delay={delay}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onTopic(it.id, it.name, it.more)}
                  className="ob-orb relative grid size-full place-items-center rounded-full p-1.5 text-center leading-tight font-semibold"
                  style={{ ...orb(color, on), fontSize }}
                >
                  <span className="line-clamp-3 break-words hyphens-auto">{it.name}</span>
                  {on && <Tick />}
                </button>
                {on && it.more > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpen(it.id)}
                    aria-label={`Open ${it.name}: ${it.more} more inside`}
                    className="ob-tick absolute -right-2 -bottom-2 flex h-7 items-center gap-0.5 rounded-full bg-ink-raised pr-1.5 pl-2 text-[11px] font-bold text-white shadow"
                    style={{ boxShadow: `inset 0 0 0 1.5px ${color}` }}
                  >
                    {it.more}
                    <ChevronRight size={13} aria-hidden />
                  </button>
                )}
              </Positioned>
            );
          })}
        </>
      )}
    </div>
  );
}

/** Big enough to read, small enough that the longest word fits across the bubble. */
function fitFont(label: string, px: number): number {
  const longest = Math.max(...label.split(/\s+/).map((w) => w.length), 4);
  return Math.max(9.5, Math.min(14, px * 0.17, (px - 10) / (0.56 * longest)));
}

function Positioned({ spot, W, delay, children }: { spot: Spot; W: number; delay?: number; children: React.ReactNode }) {
  const d = spot.d * W;
  return (
    <div
      className={delay === undefined ? "absolute" : "ob-orb-in absolute"}
      style={{
        left: spot.x * W - d / 2,
        top: spot.y * W - d / 2,
        width: d,
        height: d,
        animationDelay: delay ? `${delay}ms` : undefined,
      }}
    >
      {children}
    </div>
  );
}

/** "+1"s floating up off a new bubble while it grows. Pure CSS, so it stays smooth on phones. */
function Upvotes() {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <span
          key={i}
          className="ob-plus absolute top-1/4 rounded-full bg-white px-1.5 text-[11px] font-bold text-ink"
          style={{
            left: `${18 + ((i * 37) % 64)}%`,
            animationDelay: `${0.35 + i * 0.28}s`,
          }}
        >
          ▲ +1
        </span>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ add your own */

function AddSheet({
  rootId,
  focus,
  color,
  onAdd,
  onClose,
}: {
  rootId: string;
  focus: string;
  color: string;
  onAdd: (name: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const visible = new Set(branchesOf(focus).map((t) => t.id));
  const deeper = allInside(rootId)
    .filter((t) => !visible.has(t.id))
    .map((t) => t.name);
  const q = text.trim().toLowerCase();
  const pool = [...new Set([...examplesFor(rootId), ...deeper])];
  const options = (q ? pool.filter((s) => s.toLowerCase().includes(q)) : pool).slice(0, 12);
  const prompt = ADD_PROMPT[rootId] ?? "Add something niche";

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/70 md:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-label={prompt}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onAdd(text);
        }}
        className="ob-sheet w-full max-w-md rounded-t-3xl border border-b-0 border-ink-line bg-ink-raised p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:rounded-3xl md:border-b"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold">{prompt}</p>
          <button type="button" onClick={onClose} aria-label="Close" className="-mt-1 -mr-1 p-1 text-faint">
            <X size={18} aria-hidden />
          </button>
        </div>
        <p className="mt-0.5 text-sm text-muted">It goes on your {topicsById.get(focus)?.name} branch. Pick one below or type anything.</p>
        <div className="mt-3 flex gap-2">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={32}
            placeholder={`e.g. ${examplesFor(rootId)[0]}`}
            aria-label={prompt}
            enterKeyHint="done"
            className="min-w-0 flex-1 rounded-xl border border-ink-line bg-ink/60 px-4 py-2.5 text-base outline-none placeholder:text-faint focus:border-lavender"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="shrink-0 rounded-xl px-4 font-semibold text-white disabled:opacity-40"
            style={{ background: color }}
          >
            Add
          </button>
        </div>
        {options.length > 0 && (
          <ul className="mt-3 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto" aria-label="Suggestions">
            {options.map((o) => (
              <li key={o}>
                <button
                  type="button"
                  onClick={() => onAdd(o)}
                  className="rounded-full border border-ink-line px-3 py-1.5 text-sm text-muted transition-colors hover:text-white"
                >
                  {o}
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ shell */

function PickerShell({
  title,
  sub,
  top,
  footer,
  children,
  onClose,
  onSkip,
}: {
  title: string;
  sub: string;
  onClose?: () => void;
  onSkip?: () => void;
  top?: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="onboard-screen fixed inset-0 z-[85] overflow-y-auto bg-ink">
      <div className="mx-auto flex min-h-full w-full max-w-xl flex-col px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-40">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close without saving"
            className="-mt-2 mb-2 self-end rounded-full p-2 text-muted hover:bg-white/8 hover:text-white"
          >
            <X size={20} aria-hidden />
          </button>
        )}
        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            className="-mt-1 mb-3 self-end rounded-full border border-ink-line px-3.5 py-1.5 text-sm font-semibold text-muted transition-colors hover:text-white"
          >
            Skip for now
          </button>
        )}
        {top}
        <h1 className="text-2xl leading-tight font-bold sm:text-3xl">{title}</h1>
        <p className="mt-1 mb-4 text-sm text-muted">{sub}</p>
        {children}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-[86] bg-gradient-to-t from-ink via-ink/95 to-transparent px-5 pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md">{footer}</div>
      </div>
    </div>
  );
}
