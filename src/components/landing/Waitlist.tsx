"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import {
  REFERRAL_BOOST,
  captureReferral,
  joinWaitlist,
  referralLink,
  refreshSpot,
  savedSpot,
  type WaitlistSpot,
} from "@/lib/waitlist";

/** Waitlist sign-up, then your place in the queue and a link to move up by inviting friends. */
export function Waitlist({ id }: { id?: string }) {
  const [spot, setSpot] = useState<WaitlistSpot | null>(null);
  const [referred, setReferred] = useState(false);
  const [email, setEmail] = useState("");
  const [community, setCommunity] = useState("");
  const [wantsBubble, setWantsBubble] = useState(false);
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Reads the device (saved spot, ?ref link) once after mount; the server render can't know these.
    /* eslint-disable react-hooks/set-state-in-effect */
    setReferred(Boolean(captureReferral()));
    const saved = savedSpot();
    if (saved) {
      setSpot(saved);
      refreshSpot(saved).then(setSpot);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    const want = () => setWantsBubble(true);
    window.addEventListener("thoughts:want-bubble", want);
    return () => window.removeEventListener("thoughts:want-bubble", want);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (trap) return; // a bot filled the hidden field
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError("That email doesn't look right.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setSpot(await joinWaitlist({ email, community: wantsBubble ? community : "", wantsBubble }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't join just now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id={id} className="mx-auto w-full max-w-xl scroll-mt-24">
      {spot ? (
        <Spot spot={spot} />
      ) : (
        <form
          onSubmit={submit}
          className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-5 shadow-[0_0_80px_-20px_rgb(167_139_250/0.5)] backdrop-blur md:p-7"
        >
          {referred && (
            <p className="mb-4 rounded-full bg-lavender/15 px-4 py-2 text-center text-sm text-lavender">
              A friend invited you. When you join, they move up the queue.
            </p>
          )}
          <label htmlFor="wl-email" className="sr-only">
            Email
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="wl-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              placeholder="you@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-w-0 flex-1 rounded-full border border-white/15 bg-ink/70 px-5 py-3.5 text-base text-white placeholder:text-faint focus:border-lavender focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-lavender px-6 py-3.5 font-semibold text-ink transition hover:bg-white disabled:opacity-60"
            >
              {busy ? "Joining…" : "Join the waitlist"}
            </button>
          </div>
          {/* Hidden from people; bots tend to fill it in. */}
          <input
            tabIndex={-1}
            aria-hidden="true"
            autoComplete="off"
            name="website"
            value={trap}
            onChange={(e) => setTrap(e.target.value)}
            className="absolute -left-[9999px] h-0 w-0 opacity-0"
          />
          <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-muted">
            <input
              type="checkbox"
              checked={wantsBubble}
              onChange={(e) => setWantsBubble(e.target.checked)}
              className="mt-0.5 size-4 accent-[#A78BFA]"
            />
            <span>I&apos;d like to create a bubble for my community</span>
          </label>
          {wantsBubble && (
            <>
              <label htmlFor="wl-community" className="sr-only">
                Your community
              </label>
              <input
                id="wl-community"
                maxLength={80}
                placeholder="Which community? e.g. a running club, a subreddit, a fan group"
                value={community}
                onChange={(e) => setCommunity(e.target.value)}
                className="mt-3 w-full rounded-full border border-white/15 bg-ink/70 px-5 py-3 text-sm text-white placeholder:text-faint focus:border-lavender focus:outline-none"
              />
            </>
          )}
          {error && (
            <p role="alert" className="mt-3 text-sm text-disagree">
              {error}
            </p>
          )}
          <p className="mt-4 text-xs text-faint">18+ only. We&apos;ll only email you about early access. No spam, ever.</p>
        </form>
      )}
    </div>
  );
}

function Spot({ spot }: { spot: WaitlistSpot }) {
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState("");
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    // window-only values, read once after mount
    /* eslint-disable react-hooks/set-state-in-effect */
    setLink(referralLink(spot.code));
    setCanShare(typeof navigator !== "undefined" && "share" in navigator);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [spot.code]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }

  async function share() {
    try {
      await navigator.share({
        title: "thoughts?",
        text: "No clout. Just ideas. Join me on the thoughts? waitlist:",
        url: link,
      });
    } catch {
      /* cancelled */
    }
  }

  return (
    <div
      role="status"
      className="rounded-[2rem] border border-lavender/30 bg-white/[0.04] p-6 text-center shadow-[0_0_80px_-20px_rgb(167_139_250/0.6)] backdrop-blur md:p-8"
    >
      <p className="text-sm font-semibold tracking-[0.2em] text-lavender uppercase">You&apos;re on the list</p>
      {spot.position ? (
        <p className="mt-3 text-6xl font-extrabold tracking-tight md:text-7xl">
          #{spot.position}
          {spot.total ? <span className="ml-2 text-lg font-medium text-faint">of {spot.total}</span> : null}
        </p>
      ) : (
        <p className="mt-3 text-3xl font-bold">Welcome in.</p>
      )}
      <p className="mx-auto mt-4 max-w-sm text-muted">
        Move up the queue by inviting friends. Every friend who joins with your link moves you up {REFERRAL_BOOST}{" "}
        places.
      </p>
      {spot.referrals > 0 && (
        <p className="mt-2 text-sm text-agree">
          {spot.referrals} {spot.referrals === 1 ? "friend has" : "friends have"} joined with your link.
        </p>
      )}
      <div className="mt-5 flex items-center gap-2 rounded-full border border-white/15 bg-ink/70 p-1.5 pl-5">
        <span className="min-w-0 flex-1 truncate text-left text-sm text-white/90">{link || "…"}</span>
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20"
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? "Copied" : "Copy"}
        </button>
        {canShare && (
          <button
            type="button"
            onClick={share}
            aria-label="Share your link"
            className="flex items-center gap-1.5 rounded-full bg-lavender px-4 py-2 text-sm font-semibold text-ink hover:bg-white"
          >
            <Share2 size={16} />
            Share
          </button>
        )}
      </div>
      {!spot.shared && (
        <p className="mt-4 text-xs text-faint">
          Preview mode: the waitlist isn&apos;t connected yet, so this sign-up is only saved on this device.
        </p>
      )}
    </div>
  );
}
