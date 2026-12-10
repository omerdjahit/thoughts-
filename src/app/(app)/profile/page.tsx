"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { ChevronRight, CircleDot, PlayCircle, Settings, Sparkles, Swords, UserRound, Wand2 } from "lucide-react";
import { rootOf, topicsById } from "@/lib/content";
import { PROVISIONAL_GAMES } from "@/lib/elo";
import { topicStyle } from "@/lib/topic-style";
import { EditTopics } from "@/components/EditTopics";
import { ThinkingProfile } from "@/components/activity/ThinkingProfile";
import { SavedThoughts } from "@/components/profile/SavedThoughts";
import { useAccount } from "@/store/account";
import { useContent } from "@/store/content";
import { refreshRated, useDebates } from "@/store/debates";
import { useDemo } from "@/store/demo";
import { useOnboarding } from "@/store/onboarding";
import { useSocial } from "@/store/social";

/**
 * Profile (the fourth tab): everything about you, in one place. Your account, the
 * topics you follow (with an easy Edit), your debate rating, your private thinking
 * profile and saved thoughts. Only you see this page: no follower counts, no public stats.
 */
export default function ProfilePage() {
  const hideProfile = useSocial((s) => s.settings.hideProfile);
  const startDemo = useDemo((s) => s.start);
  const link = "flex items-center gap-3 rounded-2xl px-3 py-3 text-muted transition-colors hover:bg-white/5 hover:text-white";

  return (
    <div className="no-scrollbar pb-dock overflow-y-auto px-5 under-header pb-12 md:px-8">
      <div className="mx-auto max-w-2xl space-y-10">
        <Header />
        <FindInterests />
        <YourTopics />
        <DebateRating />
        {hideProfile ? (
          <p className="text-sm text-muted">
            Your thinking profile is hidden.{" "}
            <Link href="/settings" className="text-lavender hover:underline">
              Show it in Settings
            </Link>
          </p>
        ) : (
          <ThinkingProfile />
        )}
        <SavedThoughts />

        <nav aria-label="More" className="border-t border-ink-line pt-3">
          <Link href="/settings" className={link}>
            <Settings size={18} className="text-lavender" aria-hidden /> Settings
            <ChevronRight size={16} className="ml-auto text-faint" aria-hidden />
          </Link>
          <Link href="/bubbles" className={link}>
            <CircleDot size={18} className="text-lavender" aria-hidden /> Community bubbles
            <ChevronRight size={16} className="ml-auto text-faint" aria-hidden />
          </Link>
          <button type="button" onClick={startDemo} className={`${link} w-full text-left`}>
            <PlayCircle size={18} className="text-lavender" aria-hidden /> Watch the 30-second demo
          </button>
        </nav>
      </div>
    </div>
  );
}

function Header() {
  const me = useAccount((s) => s.me);
  const status = useAccount((s) => s.status);
  const openAccount = useAccount((s) => s.openSheet);
  return (
    <section aria-labelledby="profile-name" className="flex items-center gap-4">
      <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-lavender-deep text-2xl font-bold text-white uppercase shadow-[0_0_30px_-8px_#a78bfa]">
        {me ? me.displayName.slice(0, 1) : <UserRound size={28} aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <h1 id="profile-name" className="truncate text-2xl font-bold">
          {me ? me.displayName : "Your profile"}
        </h1>
        <p className="text-sm text-muted">
          {me ? (status === "signed-in" ? "Signed in. Only you see this page." : "Kept on this device. Only you see this page.") : "Browse freely. Make a profile to post and debate."}
        </p>
      </div>
      <button
        type="button"
        onClick={() => openAccount()}
        className="shrink-0 rounded-full border border-ink-line px-4 py-2 text-sm font-semibold hover:bg-white/5"
      >
        {me ? "Account" : status === "local" ? "Make one" : "Sign in"}
      </button>
    </section>
  );
}

/** Shown after "Skip for now" in onboarding: find your interests whenever you like. */
function FindInterests() {
  const skipped = useOnboarding((s) => s.tasteSkipped);
  // The onboarding store is loaded from the device by the app shell; until then this stays hidden.
  if (!skipped) return null;
  const done = () => useOnboarding.getState().setTasteSkipped(false);
  return (
    <section
      aria-labelledby="find-title"
      className="rounded-3xl border border-lavender/30 bg-lavender/8 p-5 shadow-[0_0_40px_-20px_#a78bfa]"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lavender-deep">
          <Sparkles size={18} aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="find-title" className="text-lg font-bold">
            Find your interests
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            For You is showing popular topics for now and learns from what you do. Tell it what you like and it gets there faster. About a minute.
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <EditTopics
          label="Pick my topics"
          size={15}
          onSaved={done}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-lavender-deep px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_-8px_#a78bfa]"
        />
        <button
          type="button"
          onClick={() => useOnboarding.getState().findLater()}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-ink-line px-4 py-2.5 text-sm font-semibold hover:bg-white/5"
        >
          <Wand2 size={15} aria-hidden /> Let us figure it out
        </button>
      </div>
      <button type="button" onClick={done} className="mt-3 w-full text-center text-xs text-faint hover:text-white">
        I&rsquo;m happy as I am
      </button>
    </section>
  );
}

function YourTopics() {
  const followed = useContent((s) => s.followedTopics);
  const list = useMemo(
    () =>
      Object.keys(followed)
        .map((id) => topicsById.get(id))
        .filter((t) => !!t)
        .sort((a, b) => a!.name.localeCompare(b!.name)) as NonNullable<ReturnType<typeof topicsById.get>>[],
    [followed],
  );
  return (
    <section aria-labelledby="topics-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="topics-title" className="text-lg font-bold">
          Topics you follow {list.length > 0 && <span className="text-sm font-medium text-faint">{list.length}</span>}
        </h2>
        <EditTopics
          size={15}
          className="flex items-center gap-1.5 rounded-full bg-lavender-deep px-4 py-2 text-sm font-semibold text-white shadow-[0_0_24px_-8px_#a78bfa]"
        />
      </div>
      {list.length === 0 ? (
        <p className="mt-2 text-muted">You don&rsquo;t follow any topics yet. Tap Edit topics to pick some.</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {list.map((t) => {
            const color = topicStyle(rootOf(t.id)?.id).color;
            return (
              <li key={t.id} className="topic-chip" style={{ "--c": color } as React.CSSProperties}>
                <span className="size-2 rounded-full" style={{ background: color }} aria-hidden />
                {t.name}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function DebateRating() {
  const status = useAccount((s) => s.status);
  const rating = useDebates((s) => s.rating);
  useEffect(() => {
    if (status === "signed-in") void refreshRated();
  }, [status]);
  const played = rating && rating.games > 0;
  return (
    <section aria-labelledby="debate-title">
      <h2 id="debate-title" className="text-lg font-bold">
        Debate rating
      </h2>
      <Link
        href="/debates"
        className="mt-3 flex items-center gap-4 rounded-2xl border border-ink-line bg-white/3 p-4 transition-colors hover:bg-white/6"
      >
        <Swords size={22} className="shrink-0 text-lavender" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-3xl font-bold tabular-nums">{rating?.rating ?? 1200}</p>
          <p className="text-sm text-muted">
            {played
              ? `${rating.games} rated ${rating.games === 1 ? "game" : "games"} · ${rating.wins}W · ${rating.losses}L · ${rating.draws}D${rating.games < PROVISIONAL_GAMES ? " · provisional" : ""}`
              : status === "signed-in"
                ? "No rated games yet. Everyone starts at 1200."
                : "Rated games need an account. Practice games never change it."}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1 text-sm text-lavender">
          1v1 debates <ChevronRight size={15} aria-hidden />
        </span>
      </Link>
    </section>
  );
}
