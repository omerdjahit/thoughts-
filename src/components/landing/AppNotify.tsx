"use client";

import { useEffect, useState } from "react";
import { BellRing, Check, Copy, Share2 } from "lucide-react";
import { captureReferral, joinWaitlist, referralLink, savedSpot, type WaitlistSpot } from "@/lib/waitlist";

/**
 * "Get notified when the app launches": an email for the iPhone and Android launch.
 * Saved in the same Supabase waitlist table as before (lib/waitlist.ts), so earlier
 * sign-ups, referral links and the admin stats all keep working.
 */
export function AppNotify() {
  const [spot, setSpot] = useState<WaitlistSpot | null>(null);
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Reads the device (an earlier sign-up, a ?ref link) once after mount; the server render can't know these.
    captureReferral();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSpot(savedSpot());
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
      setSpot(await joinWaitlist({ email }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that just now.");
    } finally {
      setBusy(false);
    }
  }

  if (spot) return <OnTheList spot={spot} />;

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-md">
      <label htmlFor="notify-email" className="sr-only">
        Email
      </label>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <input
          id="notify-email"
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
          className="flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 font-semibold text-ink transition hover:bg-lavender disabled:opacity-60"
        >
          <BellRing size={17} aria-hidden />
          {busy ? "Saving…" : "Notify me"}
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
      {error && (
        <p role="alert" className="mt-3 text-sm text-disagree">
          {error}
        </p>
      )}
      <p className="mt-3 text-xs text-faint">One email when the app is out. No spam, ever.</p>
    </form>
  );
}

function OnTheList({ spot }: { spot: WaitlistSpot }) {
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
      await navigator.share({ title: "thoughts?", text: "No clout. Just ideas. Come argue with me on thoughts?", url: link });
    } catch {
      /* cancelled */
    }
  }

  return (
    <div role="status" className="mx-auto w-full max-w-md">
      <span className="mx-auto flex size-10 items-center justify-center rounded-full bg-agree/15 text-agree">
        <Check size={20} aria-hidden />
      </span>
      <p className="mt-3 text-lg font-semibold">You&apos;re on the list.</p>
      <p className="mt-1 text-muted">We&apos;ll email you the day the app is out.</p>
      <p className="mt-4 text-sm text-muted">Know someone who&apos;d love it? Send them your link.</p>
      <div className="mt-3 flex items-center gap-2 rounded-full border border-white/15 bg-ink/70 p-1.5 pl-5">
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
          Preview mode: sign-ups aren&apos;t connected yet, so this is only saved on this device.
        </p>
      )}
    </div>
  );
}
