"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { sound } from "@/lib/sound";
import * as backend from "@/lib/backend";
import { isMine, useContent } from "@/store/content";
import { useAccount } from "@/store/account";
import { useBubbles } from "@/store/bubbles";
import { useNotice } from "@/store/notice";
import { useSocial, type Settings } from "@/store/social";

/**
 * Settings (a utility, reached from Profile and the account sheet): account,
 * notifications, privacy (mutes and blocks), display and sound, and your data.
 */
export default function SettingsPage() {
  const me = useAccount((s) => s.me);
  const status = useAccount((s) => s.status);
  const openAccount = useAccount((s) => s.openSheet);
  const settings = useSocial((s) => s.settings);
  const setSetting = useSocial((s) => s.setSetting);
  const muted = useSocial((s) => s.muted);
  const blocked = useSocial((s) => s.blocked);
  const unmute = useSocial((s) => s.unmute);
  const unblock = useSocial((s) => s.unblock);
  const [muteSound, setMuteSound] = useState(false);
  useEffect(() => {
    setMuteSound(sound.muted); // eslint-disable-line react-hooks/set-state-in-effect
    return sound.subscribe(setMuteSound);
  }, []);

  const toggle = (key: keyof Settings, label: string, hint?: string) => (
    <Row label={label} hint={hint}>
      <Switch on={settings[key]} onChange={(v) => setSetting(key, v)} label={label} />
    </Row>
  );

  return (
    <div className="no-scrollbar pb-dock overflow-y-auto px-5 under-header pb-16 md:px-8">
      <div className="mx-auto max-w-2xl space-y-8">
        <Link href="/profile" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-white">
          <ArrowLeft size={15} aria-hidden /> Profile
        </Link>
        <h1 className="text-2xl font-bold">Settings</h1>

        <Section title="Account">
          <Row
            label={me ? me.displayName : "No account yet"}
            hint={
              status === "local"
                ? me
                  ? "Your profile is kept on this device until shared accounts are switched on."
                  : "Browse freely. You'll be asked for a display name when you post or save."
                : status === "signed-in"
                  ? "Signed in. Your thoughts show under this name."
                  : "Sign in to post, reply and save."
            }
          >
            <button type="button" onClick={() => openAccount()} className="rounded-full border border-ink-line px-4 py-1.5 text-sm text-muted hover:text-white">
              {me ? "Manage" : status === "local" ? "Create profile" : "Sign in"}
            </button>
          </Row>
        </Section>

        <Section title="Notifications" note="Shown in Activity, with a dot on the tab when something's new.">
          {toggle("notifyReplies", "Replies and quotes", "When someone replies to or quotes what you wrote")}
          {toggle("notifyFollowed", "Conversations you follow", "You follow conversations you post in, or from the ⋯ menu")}
          {toggle("notifyBubbles", "Your bubbles", "New thoughts in bubbles you've joined")}
          {toggle("notifyDaily", "Daily question", "When a new daily question arrives")}
        </Section>

        <Section title="Privacy" note="Your votes, saves and thinking profile are always private. Nobody sees follower counts, because there aren't any.">
          {toggle("hideProfile", "Hide my thinking profile", "Takes it off your Profile page. It's private either way.")}
          <People title="Muted" people={muted} action="Unmute" onAction={unmute} empty="You haven't muted anyone." />
          <People
            title="Blocked"
            people={blocked}
            action="Unblock"
            onAction={(key) => {
              unblock(key);
              if (status === "signed-in" && !key.startsWith("name:")) backend.putBlock(key, false).catch(() => {});
            }}
            empty="You haven't blocked anyone."
          />
        </Section>

        <Section title="Display and sound">
          {toggle("reduceMotion", "Reduce motion", "Calmer map and no animations")}
          <Row label="Sound" hint="Soft sounds when you tap, vote and explore">
            <Switch on={!muteSound} onChange={(v) => sound.setMuted(!v)} label="Sound" />
          </Row>
          <Row label="Theme" hint="Neon, the look of the vision deck. More looks may come later.">
            <span className="rounded-full bg-lavender/15 px-3 py-1 text-sm text-lavender">Neon</span>
          </Row>
        </Section>

        <Section title="Your data">
          <Row label="Download your data" hint="Everything you've posted, voted on, saved and followed, as a file">
            <button
              type="button"
              onClick={exportData}
              className="flex items-center gap-1.5 rounded-full border border-ink-line px-4 py-1.5 text-sm text-muted hover:text-white"
            >
              <Download size={14} aria-hidden /> Download
            </button>
          </Row>
          <Row label="Clear unsent drafts">
            <button
              type="button"
              onClick={() => {
                useSocial.setState({ drafts: {} });
                useNotice.getState().show("Drafts cleared.");
              }}
              className="rounded-full border border-ink-line px-4 py-1.5 text-sm text-muted hover:text-white"
            >
              Clear
            </button>
          </Row>
        </Section>
      </div>
    </div>
  );
}

function exportData() {
  const c = useContent.getState();
  const s = useSocial.getState();
  const me = useAccount.getState().me;
  const data = {
    exportedAt: new Date().toISOString(),
    profile: me ? { displayName: me.displayName } : null,
    posts: [...c.myReplies, ...c.remote].filter(isMine),
    votes: c.myVotes,
    saved: Object.keys(c.saved),
    followedTopics: Object.keys(c.followedTopics),
    followedConversations: Object.keys(s.followedConvos),
    collections: s.collections,
    bubblesCreated: useBubbles.getState().local,
    settings: s.settings,
    muted: Object.values(s.muted),
    blocked: Object.values(s.blocked),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `thoughts-data-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="text-xs font-semibold tracking-[0.14em] text-faint uppercase">{title}</h2>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      <div className="mt-3 divide-y divide-ink-line/70 rounded-2xl border border-ink-line bg-white/[0.02] px-4">{children}</div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        {hint && <p className="text-sm text-muted">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 rounded-full transition-colors ${on ? "bg-lavender-deep" : "bg-white/12"}`}
    >
      <span className={`absolute top-1 size-5 rounded-full bg-white transition-all ${on ? "left-6" : "left-1"}`} />
    </button>
  );
}

function People({
  title,
  people,
  action,
  onAction,
  empty,
}: {
  title: string;
  people: Record<string, string>;
  action: string;
  onAction: (key: string) => void;
  empty: string;
}) {
  const list = Object.entries(people);
  return (
    <div className="py-3.5">
      <p className="font-medium">{title}</p>
      {list.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {list.map(([key, name]) => (
            <li key={key} className="flex items-center justify-between gap-3 text-sm">
              <span>{name}</span>
              <button type="button" onClick={() => onAction(key)} className="rounded-full border border-ink-line px-3 py-1 text-muted hover:text-white">
                {action}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
