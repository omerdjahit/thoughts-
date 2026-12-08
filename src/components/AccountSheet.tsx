"use client";

import { useEffect, useState } from "react";
import { LoaderCircle, PlayCircle, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useDemo } from "@/store/demo";
import { clearLocalProfile, setLocalProfile, useAccount } from "@/store/account";
import { useNotice } from "@/store/notice";
import { checkDisplayName, sendPasswordReset, setNewPassword, signIn, signOut, signUp } from "@/lib/auth";
import { explain } from "@/lib/backend";

type Mode = "sign-in" | "sign-up" | "forgot";

const input =
  "w-full rounded-xl border border-ink-line bg-ink/60 px-4 py-2.5 text-base outline-none placeholder:text-faint focus:border-lavender";
const primary =
  "flex w-full items-center justify-center gap-2 rounded-full bg-lavender-deep py-3 font-semibold transition-opacity disabled:opacity-40";

/**
 * The account utility (top-right person icon): sign in, create an account with a
 * display name (18+), or see who you're signed in as. Also opens by itself when
 * someone tries to post, reply or vote without an account.
 */
export function AccountSheet() {
  const open = useAccount((s) => s.sheetOpen);
  const close = useAccount((s) => s.closeSheet);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/75 backdrop-blur-sm md:items-center"
      onClick={close}
    >
      <div
        className="thought-bubble relative w-full max-w-md p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-6"
        style={{ "--topic": "#A78BFA" } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute top-4 right-4 rounded-full p-1.5 text-muted hover:bg-white/8 hover:text-white"
        >
          <X size={18} />
        </button>
        <SheetBody />
        <SheetExtras />
      </div>
    </div>
  );
}

/** Always on hand in the account sheet: your private profile and the one-click demo. */
function SheetExtras() {
  const close = useAccount((s) => s.closeSheet);
  const startDemo = useDemo((s) => s.start);
  const item = "flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-muted transition-colors hover:bg-white/5 hover:text-white";
  return (
    <div className="mt-6 border-t border-ink-line/70 pt-3">
      <Link href="/activity#profile" onClick={close} className={item}>
        <Sparkles size={17} className="text-lavender" aria-hidden />
        Your thinking profile
      </Link>
      <button
        type="button"
        onClick={() => {
          close();
          startDemo();
        }}
        className={`${item} w-full text-left`}
      >
        <PlayCircle size={17} className="text-lavender" aria-hidden />
        Watch the 60-second demo
      </button>
    </div>
  );
}

function SheetBody() {
  const status = useAccount((s) => s.status);
  const recovering = useAccount((s) => s.recovering);
  if (recovering) return <NewPassword />;
  if (status === "local") return <LocalOnly />;
  if (status === "loading")
    return (
      <div className="flex items-center gap-2 py-6 text-muted">
        <LoaderCircle size={18} className="animate-spin" aria-hidden /> Checking your account…
      </div>
    );
  if (status === "signed-in") return <SignedIn />;
  return <SignedOut />;
}

/** No shared database yet: a display name kept on this device stands in for an account. */
function LocalOnly() {
  const me = useAccount((s) => s.me);
  const reason = useAccount((s) => s.sheetReason);
  const close = useAccount((s) => s.closeSheet);
  const [name, setName] = useState("");
  const [adult, setAdult] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (me)
    return (
      <>
        <p className="text-xs font-semibold tracking-widest text-faint uppercase">Your profile</p>
        <p className="mt-1 text-2xl font-bold">{me.displayName}</p>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Saved on this device for now. Your map, answers and thinking profile stay here when you come back. When
          shared accounts switch on, you&rsquo;ll be able to sign in from anywhere and see what friends post.
        </p>
        <button
          type="button"
          onClick={() => {
            clearLocalProfile();
            close();
          }}
          className="mt-6 w-full rounded-full border border-ink-line py-3 font-semibold text-muted transition-colors hover:text-white"
        >
          Remove profile from this device
        </button>
        <SettingsLink />
      </>
    );

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const problem = checkDisplayName(name);
        if (problem) return setError(problem);
        if (!adult) return setError("thoughts? is for people aged 18 and over.");
        setLocalProfile(name);
        close();
      }}
    >
      <p className="text-xl font-bold">Join thoughts?</p>
      <p className="text-sm text-muted">
        {reason ? `Create your profile ${reason}. ` : ""}Pick a display name. No followers, no real names: ideas over
        identities.
      </p>
      <label className="block">
        <span className="mb-1 block text-xs text-faint">Display name (shown on what you post)</span>
        <input
          className={input}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          autoComplete="nickname"
          placeholder="e.g. quiet_thinker"
          autoFocus
          required
        />
      </label>
      <label className="flex items-start gap-3 pt-1 text-sm text-muted">
        <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5 size-4 accent-lavender" />
        I confirm I&rsquo;m 18 or over.
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-disagree/10 px-3 py-2 text-sm text-disagree">
          {error}
        </p>
      )}
      <button type="submit" className={primary}>
        Create profile
      </button>
      <p className="text-center text-xs text-faint">Kept on this device until shared accounts switch on.</p>
    </form>
  );
}

function SignedIn() {
  const me = useAccount((s) => s.me);
  const close = useAccount((s) => s.closeSheet);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <p className="text-xs font-semibold tracking-widest text-faint uppercase">Signed in as</p>
      <p className="mt-1 text-2xl font-bold">{me?.displayName}</p>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        Your thoughts and replies show under this name. Votes, saves and followed topics are private to you.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await signOut();
          setBusy(false);
          close();
        }}
        className="mt-6 w-full rounded-full border border-ink-line py-3 font-semibold text-muted transition-colors hover:text-white"
      >
        Sign out
      </button>
      <SettingsLink />
    </>
  );
}

function SignedOut() {
  const reason = useAccount((s) => s.sheetReason);
  const initialMode = useAccount((s) => s.sheetMode);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const switchTo = (m: Mode) => {
    setMode(m);
    setError(null);
    setInfo(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (mode === "sign-up") {
      const nameProblem = checkDisplayName(name);
      if (nameProblem) return setError(nameProblem);
      if (password.length < 8) return setError("Please use a password of at least 8 characters.");
      if (!adult) return setError("thoughts? is for people aged 18 and over.");
    }
    setBusy(true);
    try {
      if (mode === "sign-in") await signIn(email, password);
      else if (mode === "forgot") {
        await sendPasswordReset(email);
        setInfo("If there's an account for that email, a link to reset your password is on its way.");
      } else {
        const { needsConfirmation } = await signUp({ email, password, displayName: name });
        if (needsConfirmation) setInfo(`Almost there. We've emailed ${email.trim()} a link to confirm your account.`);
      }
    } catch (err) {
      setError(explain(err));
    } finally {
      setBusy(false);
    }
  };

  const title = mode === "sign-in" ? "Welcome back" : mode === "forgot" ? "Reset your password" : "Join thoughts?";

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-xl font-bold">{title}</p>
      {reason && mode !== "forgot" && (
        <p className="text-sm text-muted">
          {mode === "sign-in" ? "Sign in" : "Create a free account"} {reason}. It only takes a moment.
        </p>
      )}
      {mode === "sign-up" && !reason && (
        <p className="text-sm text-muted">Post under a display name. No followers, no real names: ideas over identities.</p>
      )}

      {mode === "sign-up" && (
        <label className="block">
          <span className="mb-1 block text-xs text-faint">Display name (shown on what you post)</span>
          <input
            className={input}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            autoComplete="nickname"
            placeholder="e.g. quiet_thinker"
            required
          />
        </label>
      )}
      <label className="block">
        <span className="mb-1 block text-xs text-faint">Email (never shown to anyone)</span>
        <input
          className={input}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
      </label>
      {mode !== "forgot" && (
        <label className="block">
          <span className="mb-1 block text-xs text-faint">Password{mode === "sign-up" ? " (8+ characters)" : ""}</span>
          <input
            className={input}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            minLength={mode === "sign-up" ? 8 : undefined}
            required
          />
        </label>
      )}
      {mode === "sign-up" && (
        <label className="flex items-start gap-3 pt-1 text-sm text-muted">
          <input
            type="checkbox"
            checked={adult}
            onChange={(e) => setAdult(e.target.checked)}
            className="mt-0.5 size-4 accent-lavender"
          />
          I confirm I&rsquo;m 18 or over.
        </label>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-disagree/10 px-3 py-2 text-sm text-disagree">
          {error}
        </p>
      )}
      {info && (
        <p role="status" className="rounded-xl bg-agree/10 px-3 py-2 text-sm text-agree">
          {info}
        </p>
      )}

      <button type="submit" disabled={busy} className={primary}>
        {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden />}
        {mode === "sign-in" ? "Sign in" : mode === "forgot" ? "Send reset link" : "Create account"}
      </button>

      <div className="flex flex-wrap justify-between gap-2 pt-1 text-sm">
        {mode === "sign-up" ? (
          <button type="button" className="text-lavender hover:underline" onClick={() => switchTo("sign-in")}>
            Already have an account? Sign in
          </button>
        ) : (
          <button type="button" className="text-lavender hover:underline" onClick={() => switchTo("sign-up")}>
            New here? Create an account
          </button>
        )}
        {mode === "sign-in" && (
          <button type="button" className="text-faint hover:text-white" onClick={() => switchTo("forgot")}>
            Forgot password?
          </button>
        )}
        {mode === "forgot" && (
          <button type="button" className="text-faint hover:text-white" onClick={() => switchTo("sign-in")}>
            Back to sign in
          </button>
        )}
      </div>
    </form>
  );
}

function NewPassword() {
  const close = useAccount((s) => s.closeSheet);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (password.length < 8) return setError("Please use a password of at least 8 characters.");
        setBusy(true);
        try {
          await setNewPassword(password);
          useNotice.getState().show("Password updated. You're signed in.");
          close();
        } catch (err) {
          setError(explain(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="text-xl font-bold">Choose a new password</p>
      <input
        className={input}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="new-password"
        placeholder="8+ characters"
        required
      />
      {error && (
        <p role="alert" className="rounded-xl bg-disagree/10 px-3 py-2 text-sm text-disagree">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={primary}>
        {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden />}
        Save password
      </button>
    </form>
  );
}

/** Short messages at the bottom of the screen, e.g. when something couldn't be saved. */
export function NoticeToast() {
  const text = useNotice((s) => s.text);
  const clear = useNotice((s) => s.clear);
  if (!text) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 md:bottom-8">
      <button
        type="button"
        onClick={clear}
        className="pointer-events-auto max-w-md rounded-full border border-ink-line bg-ink-raised/95 px-4 py-2 text-sm shadow-lg backdrop-blur"
      >
        {text}
      </button>
    </div>
  );
}

function SettingsLink() {
  const close = useAccount((s) => s.closeSheet);
  return (
    <Link href="/settings" onClick={close} className="mt-3 block text-center text-sm text-lavender hover:underline">
      Settings: notifications, privacy, your data
    </Link>
  );
}
