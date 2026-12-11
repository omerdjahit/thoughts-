"use client";

import { useMemo } from "react";
import { Lock, PlayCircle, Sparkles } from "lucide-react";
import { buildProfile, describe, sampleProfile, type ThinkingProfile as Profile } from "@/lib/profile";
import { topicStyle } from "@/lib/topic-style";
import { TYPE_TONE } from "@/lib/type-style";
import { TYPE_LABEL, type ContributionType } from "@/lib/types";
import { isMine, useContent } from "@/store/content";
import { useDemo } from "@/store/demo";
import { useOnboarding } from "@/store/onboarding";
import { THINKERS } from "@/lib/onboarding";

/**
 * Your private thinking profile (on Profile): which territories you lean into,
 * how often you agree or push back, and a small constellation of your interests.
 * Built from your own votes, saves and replies only. During the investor demo it
 * shows a clearly labelled sample instead.
 */
export function ThinkingProfile() {
  const contributions = useContent((s) => s.contributions);
  const myVotes = useContent((s) => s.myVotes);
  const saved = useContent((s) => s.saved);
  const demo = useDemo((s) => s.active);
  const startDemo = useDemo((s) => s.start);

  const real = useMemo(
    () => buildProfile({ contributions, myVotes, saved, isMine }),
    [contributions, myVotes, saved],
  );
  const p = demo ? sampleProfile() : real;
  const empty = p.total === 0;
  const thinker = useOnboarding((s) => s.thinker);
  const base = describe(p);
  // How they said they argue in the taste check leads, with what their votes show after it.
  const read = !demo && thinker ? { title: THINKERS[thinker].title, body: `${THINKERS[thinker].body} ${base.body}` } : base;

  return (
    <section
      id="profile"
      aria-labelledby="profile-title"
      className="profile-card relative overflow-hidden rounded-3xl border border-ink-line p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="profile-title" className="flex items-center gap-2 text-lg font-bold">
          <Sparkles size={18} className="text-lavender" aria-hidden />
          Your thinking profile
        </h2>
        {demo ? (
          <span className="rounded-full border border-lavender/40 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-lavender uppercase">
            Sample profile
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-xs text-faint">
            <Lock size={12} aria-hidden /> Only you can see this
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <InterestMap p={p} />
        <div className="w-full min-w-0 flex-1">
          <p className="text-xl font-bold">{read.title}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted">{read.body}</p>
          {empty ? (
            <button
              type="button"
              onClick={startDemo}
              className="mt-4 flex items-center gap-2 rounded-full border border-ink-line px-4 py-2 text-sm text-white hover:bg-white/5"
            >
              <PlayCircle size={16} className="text-lavender" aria-hidden />
              See a sample in the 30-second demo
            </button>
          ) : (
            <>
              <AgreeSplit agree={p.agree} disagree={p.disagree} />
              <TypeMix types={p.types} />
            </>
          )}
        </div>
      </div>

      {!empty && (
        <>
          <h3 className="mt-6 text-xs font-semibold tracking-[0.14em] text-faint uppercase">Territories you lean into</h3>
          <ul className="mt-2 space-y-2">
            {p.territories
              .filter((t) => t.weight > 0)
              .slice(0, 5)
              .map((t) => {
                const color = topicStyle(t.id).color;
                const pct = Math.round(t.share * 100);
                return (
                  <li key={t.id} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3 text-sm">
                    <span className="truncate">{t.name}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-white/6" aria-hidden>
                      <span
                        className="profile-bar block h-full rounded-full"
                        style={{ width: `${Math.max(4, pct)}%`, background: color, boxShadow: `0 0 12px ${color}` }}
                      />
                    </span>
                    <span className="text-right text-xs text-muted tabular-nums">{pct}%</span>
                  </li>
                );
              })}
          </ul>

          {p.subtopics.length > 0 && (
            <>
              <h3 className="mt-6 text-xs font-semibold tracking-[0.14em] text-faint uppercase">You keep coming back to</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {p.subtopics.map((s) => (
                  <li
                    key={s.id}
                    className="rounded-full border px-3 py-1 text-sm"
                    style={{ borderColor: `${topicStyle(s.rootId).color}66`, color: topicStyle(s.rootId).color }}
                  >
                    {s.name}
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="mt-6 text-xs text-faint">
            Based on {plural(p.counts.votes, "vote")}, {plural(p.counts.replies, "reply", "replies")},{" "}
            {plural(p.counts.thoughts, "thought")} and {plural(p.counts.saves, "save")}.
          </p>
        </>
      )}
    </section>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function AgreeSplit({ agree, disagree }: { agree: number; disagree: number }) {
  const total = agree + disagree;
  const a = total ? Math.round((agree / total) * 100) : 50;
  return (
    <div className="mt-4">
      <div className="flex justify-between text-xs">
        <span className="text-agree">Agree {agree}</span>
        <span className="text-disagree">Disagree {disagree}</span>
      </div>
      <div
        className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-white/6"
        role="img"
        aria-label={total ? `You agree ${a}% of the time and disagree ${100 - a}%` : "No agrees or disagrees yet"}
      >
        {total > 0 && (
          <>
            <span className="profile-bar h-full bg-agree" style={{ width: `${a}%` }} />
            <span className="h-full flex-1 bg-disagree/80" />
          </>
        )}
      </div>
    </div>
  );
}

function TypeMix({ types }: { types: Record<ContributionType, number> }) {
  const total = types.question + types.perspective + types.idea;
  if (!total) return null;
  return (
    <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {(["question", "perspective", "idea"] as const).map((t) => (
        <li key={t} className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full" style={{ background: TYPE_TONE[t] }} aria-hidden />
          {TYPE_LABEL[t]}s {Math.round((types[t] / total) * 100)}%
        </li>
      ))}
    </ul>
  );
}

/** A small constellation: you at the centre, territories around you, the ones you love bigger and closer. */
function InterestMap({ p }: { p: Profile }) {
  const max = Math.max(...p.territories.map((t) => t.share), 0.0001);
  // Fixed order around the ring, so the map keeps its shape as your profile changes.
  const ring = [...p.territories].sort((a, b) => a.id.localeCompare(b.id));
  const labelled = new Set(
    p.territories
      .filter((t) => t.weight > 0)
      .slice(0, 3)
      .map((t) => t.id),
  );
  const S = 200;
  const c = S / 2;
  return (
    <svg
      viewBox={`-44 -6 ${S + 88} ${S + 12}`}
      className="h-44 w-56 shrink-0 sm:h-48 sm:w-60"
      role="img"
      aria-label={`Interest map. ${
        labelled.size ? `Strongest: ${[...labelled].map((id) => p.territories.find((t) => t.id === id)?.name).join(", ")}.` : "Empty so far."
      }`}
    >
      <defs>
        <filter id="pglow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <circle cx={c} cy={c} r={78} fill="none" stroke="#2a2a44" strokeDasharray="2 4" />
      <circle cx={c} cy={c} r={46} fill="none" stroke="#2a2a44" strokeDasharray="2 4" opacity={0.6} />
      {ring.map((t, i) => {
        const k = t.share / max;
        const ang = (i / ring.length) * Math.PI * 2 - Math.PI / 2;
        const d = 80 - k * 34;
        const x = c + Math.cos(ang) * d;
        const y = c + Math.sin(ang) * d;
        const r = t.weight ? 3.5 + 11 * Math.sqrt(k) : 2.5;
        const color = topicStyle(t.id).color;
        const lx = c + Math.cos(ang) * (d + r + 9);
        const ly = c + Math.sin(ang) * (d + r + 9);
        return (
          <g key={t.id} className="profile-node" style={{ animationDelay: `${i * 45}ms` }}>
            {t.weight > 0 && <line x1={c} y1={c} x2={x} y2={y} stroke={color} strokeOpacity={0.15 + 0.5 * k} strokeWidth={1 + k} />}
            {t.weight > 0 && <circle cx={x} cy={y} r={r + 2} fill={color} opacity={0.5} filter="url(#pglow)" />}
            <circle cx={x} cy={y} r={r} fill={t.weight ? color : "#2a2a44"} />
            {labelled.has(t.id) && (
              <text
                x={lx}
                y={ly}
                fill="#e5e5f5"
                fontSize={9.5}
                fontWeight={600}
                textAnchor={Math.abs(lx - c) < 12 ? "middle" : lx > c ? "start" : "end"}
                dominantBaseline="middle"
              >
                {t.name}
              </text>
            )}
          </g>
        );
      })}
      <circle cx={c} cy={c} r={9} fill="#A78BFA" opacity={0.45} filter="url(#pglow)" />
      <circle cx={c} cy={c} r={5.5} fill="#A78BFA" />
      <text x={c} y={c + 18} fill="#a1a1c2" fontSize={8.5} textAnchor="middle">
        you
      </text>
    </svg>
  );
}
