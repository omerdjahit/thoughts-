"use client";

import { useEffect, useState } from "react";
import NotFound from "@/app/not-found";
import { Logo } from "@/components/Logo";
import { supabase } from "@/lib/supabase";

type Daily = { day: string; signups: number; thoughts: number; replies: number; votes: number; debates: number };
interface Stats {
  generatedAt: string;
  timeZone: string;
  accounts: { total: number | null; confirmed: number; today: number; last7: number };
  active: { day: number; week: number; month: number };
  content: Record<"thoughts" | "replies" | "votes" | "saves" | "follows" | "bubbles" | "reports", number | null>;
  debates: { total: number | null; finished: number | null; waiting: number | null };
  waitlist: number | null;
  daily: Daily[];
}

const METRICS = [
  ["signups", "Sign-ups"],
  ["thoughts", "Thoughts"],
  ["replies", "Replies"],
  ["votes", "Votes"],
  ["debates", "Debates"],
] as const;
type Metric = (typeof METRICS)[number][0];

const fmt = (n: number | null | undefined) => (n == null ? "–" : n.toLocaleString("en-GB"));
const dayLabel = (d: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });

/** The owner's private numbers. Anyone else sees the ordinary "page not found". */
export function AdminStats() {
  const [state, setState] = useState<"checking" | "hidden" | "ready">("checking");
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const { data } = (await supabase()?.auth.getSession()) ?? { data: { session: null } };
      const token = data.session?.access_token;
      if (!token) return setState("hidden");
      const res = await fetch("/api/admin/stats", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
        cache: "no-store",
      });
      if (!res.ok) return setState((s) => (s === "ready" ? s : "hidden"));
      setStats(await res.json());
      setState("ready");
    } catch {
      setState((s) => (s === "ready" ? s : "hidden"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void Promise.resolve().then(load);
  }, []);

  if (state === "hidden") return <NotFound />;
  if (state === "checking" || !stats) return <main className="ambient h-dvh" />;

  const s = stats;
  return (
    <main className="ambient min-h-dvh px-4 pb-16 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <header className="flex items-center justify-between gap-3">
          <div>
            <Logo className="text-2xl" />
            <p className="mt-1 text-xs text-faint">
              Private stats · updated {new Date(s.generatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="rounded-full border border-ink-line bg-ink-raised px-4 py-2 text-sm font-semibold text-lavender hover:border-lavender/60 disabled:opacity-50"
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </header>

        <Section title="People">
          <Tile label="Accounts" value={s.accounts.total} note={`${fmt(s.accounts.confirmed)} confirmed email`} big />
          <Tile label="New today" value={s.accounts.today} />
          <Tile label="New, last 7 days" value={s.accounts.last7} />
          <Tile label="Active today" value={s.active.day} />
          <Tile label="Active, 7 days" value={s.active.week} />
          <Tile label="Active, 30 days" value={s.active.month} />
        </Section>

        <DailyChart daily={s.daily} />

        <Section title="Posted by members" footnote="Starter content isn't counted.">
          <Tile label="Thoughts" value={s.content.thoughts} />
          <Tile label="Replies" value={s.content.replies} />
          <Tile label="Votes" value={s.content.votes} />
          <Tile label="Saves" value={s.content.saves} />
          <Tile label="Topic follows" value={s.content.follows} />
          <Tile label="Bubbles" value={s.content.bubbles} />
        </Section>

        <Section title="Debates and more">
          <Tile label="Debates started" value={s.debates.total} />
          <Tile label="Debates finished" value={s.debates.finished} />
          <Tile label="Waiting for opponent" value={s.debates.waiting} />
          <Tile label="Waitlist" value={s.waitlist} />
          <Tile label="Reports" value={s.content.reports} />
        </Section>

        <p className="text-xs leading-relaxed text-faint">
          Active means signed in, posted, voted, saved or debated in that window. Days follow your time zone ({s.timeZone}). A dash
          means that part of the database isn&apos;t set up yet.
        </p>
      </div>
    </main>
  );
}

function Section({ title, footnote, children }: { title: string; footnote?: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-muted">{title}</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{children}</div>
      {footnote && <p className="mt-2 text-xs text-faint">{footnote}</p>}
    </section>
  );
}

function Tile({ label, value, note, big }: { label: string; value: number | null; note?: string; big?: boolean }) {
  return (
    <div className={`rounded-2xl border border-ink-line bg-ink-raised/80 p-4 ${big ? "col-span-2 sm:col-span-1" : ""}`}>
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-3xl font-semibold tabular-nums text-white">{fmt(value)}</div>
      {note && <div className="mt-1 text-xs text-faint">{note}</div>}
    </div>
  );
}

function DailyChart({ daily }: { daily: Daily[] }) {
  const [metric, setMetric] = useState<Metric>("signups");
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const values = daily.map((d) => d[metric]);
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const name = METRICS.find((m) => m[0] === metric)![1];
  const shown = hover ?? daily.length - 1;

  return (
    <section className="rounded-2xl border border-ink-line bg-ink-raised/80 p-4">
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="What to chart">
        {METRICS.map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={metric === key}
            onClick={() => setMetric(key)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              metric === key ? "bg-lavender-deep text-white" : "bg-ink text-muted hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
        <button onClick={() => setAsTable((t) => !t)} className="ml-auto text-xs text-faint underline-offset-2 hover:underline">
          {asTable ? "Show chart" : "Show table"}
        </button>
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <div className="text-sm text-muted">
          {name} per day · <span className="text-white">{fmt(total)}</span> in 30 days
        </div>
        {!asTable && (
          <div className="text-right text-sm tabular-nums text-muted">
            {dayLabel(daily[shown].day, { weekday: "short", day: "numeric", month: "short" })}:{" "}
            <span className="font-semibold text-white">{fmt(values[shown])}</span>
          </div>
        )}
      </div>

      {asTable ? (
        <div className="mt-3 max-h-80 overflow-auto">
          <table className="w-full text-right text-xs tabular-nums">
            <thead className="sticky top-0 bg-ink-raised text-faint">
              <tr>
                <th className="py-1 text-left font-medium">Day</th>
                {METRICS.map(([k, l]) => (
                  <th key={k} className="py-1 font-medium">{l}</th>
                ))}
              </tr>
            </thead>
            <tbody className="text-muted">
              {[...daily].reverse().map((d) => (
                <tr key={d.day} className="border-t border-ink-line/60">
                  <td className="py-1 text-left">{dayLabel(d.day, { day: "numeric", month: "short" })}</td>
                  {METRICS.map(([k]) => (
                    <td key={k} className={`py-1 ${d[k] ? "text-white" : ""}`}>{d[k]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="relative mt-3 h-36" onMouseLeave={() => setHover(null)}>
            {/* recessive guide at the max */}
            <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-ink-line" />
            <span className="pointer-events-none absolute left-0 top-1 rounded bg-ink-raised pr-1 text-[10px] text-faint">{fmt(max)}</span>
            <div className="flex h-full items-end gap-[2px]">
              {daily.map((d, i) => (
                <button
                  key={d.day}
                  aria-label={`${dayLabel(d.day, { day: "numeric", month: "short" })}: ${values[i]} ${name.toLowerCase()}`}
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onClick={() => setHover(i)}
                  className="flex h-full flex-1 items-end"
                >
                  <span
                    className={`block w-full rounded-t-[4px] ${i === shown ? "bg-lavender" : "bg-lavender/55"}`}
                    style={{ height: values[i] ? `${Math.max(3, (values[i] / max) * 100)}%` : "2px", opacity: values[i] ? 1 : 0.35 }}
                  />
                </button>
              ))}
            </div>
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-faint">
            <span>{dayLabel(daily[0].day, { day: "numeric", month: "short" })}</span>
            <span>Today</span>
          </div>
        </>
      )}
    </section>
  );
}
