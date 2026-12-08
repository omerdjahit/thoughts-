"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useShallow } from "zustand/react/shallow";
import { AtSign, BellRing, CalendarDays, CircleDot, MessageCircle, Quote } from "lucide-react";
import { buildNotifications, type Notification } from "@/lib/notifications";
import { isMine, useContent } from "@/store/content";
import { useAccount } from "@/store/account";
import { useSocial } from "@/store/social";

const ICON = { reply: AtSign, followed: MessageCircle, bubble: CircleDot, quote: Quote, daily: CalendarDays };

/** The current person's notifications, newest first, and how many are unread. */
export function useNotifications(): { items: Notification[]; unread: number; now: number } {
  const contributions = useContent((s) => s.contributions);
  const followedTopics = useContent((s) => s.followedTopics);
  const me = useAccount((s) => s.me); // re-run when who "you" are changes
  const social = useSocial(useShallow((s) => ({ followedConvos: s.followedConvos, settings: s.settings, seen: s.notifSeenAt })));
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now()); // eslint-disable-line react-hooks/set-state-in-effect
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  return useMemo(() => {
    if (!now) return { items: [], unread: 0, now };
    void me;
    const items = buildNotifications({
      contributions,
      isMine,
      followedConvos: social.followedConvos,
      followedTopics,
      settings: social.settings,
      now,
    });
    return { items, unread: items.filter((n) => n.at > social.seen).length, now };
  }, [contributions, followedTopics, social, now, me]);
}

function ago(ms: number, now: number) {
  const m = Math.max(0, Math.round((now - ms) / 60_000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

/** Notifications at the top of Activity. Reading them here marks them as read. */
export function Notifications() {
  const { items, now } = useNotifications();
  const seen = useSocial((s) => s.notifSeenAt);
  const markRead = useSocial((s) => s.markNotificationsRead);
  const router = useRouter();
  const [seenWhenOpened] = useState(seen);

  // Opening Activity reads them; the unread dots stay until you leave.
  useEffect(() => {
    if (items.length) markRead();
  }, [items.length, markRead]);

  return (
    <section aria-labelledby="notifications-title">
      <h2 id="notifications-title" className="flex items-center gap-2 text-lg font-bold">
        <BellRing size={18} className="text-lavender" aria-hidden /> Notifications
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-muted">
          Nothing new. Replies to your thoughts, new replies in conversations you follow and posts in your bubbles show up
          here.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-ink-line/70 overflow-hidden rounded-2xl border border-ink-line">
          {items.slice(0, 12).map((n) => {
            const Icon = ICON[n.kind];
            const unread = n.at > seenWhenOpened;
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => router.push(`/explore#${encodeURIComponent(n.targetId)}`)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-white/5 ${unread ? "bg-lavender/[0.06]" : ""}`}
                >
                  <Icon size={16} className="mt-0.5 shrink-0 text-lavender" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{n.title}</span>
                    <span className="block truncate text-sm text-muted">{n.body}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-faint">
                    {ago(n.at, now)}
                    {unread && <span className="size-2 rounded-full bg-lavender" aria-label="Unread" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
