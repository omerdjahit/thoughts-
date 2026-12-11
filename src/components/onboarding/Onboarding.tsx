"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Map as MapIcon, Sparkles, UserRound } from "lucide-react";
import { backendEnabled } from "@/lib/supabase";
import { hasProfile, useAccount } from "@/store/account";
import { useDemo } from "@/store/demo";
import { useNotice } from "@/store/notice";
import { useOnboarding, type Stage } from "@/store/onboarding";
import { useUi } from "@/store/ui";
import { Logo } from "../Logo";
import { TasteCheck } from "./TasteCheck";

const TOUR_KEY = "thoughts-tour-done";

/**
 * The first-visit journey (see store/onboarding.ts): demo → make an account (required)
 * → the taste check (about 20 seconds of taps) → your map. The taste check is optional:
 * "Skip for now" goes straight in on popular topics, and Profile offers it again later. Mounted once by the app shell; renders nothing once it's done.
 */
export function Onboarding() {
  const [hydrated, setHydrated] = useState(false);
  const stage = useOnboarding((s) => s.stage);
  const setStage = useOnboarding((s) => s.setStage);
  /** came back from Profile to find their interests after skipping it the first time */
  const later = useOnboarding((s) => s.tasteSkipped);
  const status = useAccount((s) => s.status);
  const me = useAccount((s) => s.me);
  const sheetOpen = useAccount((s) => s.sheetOpen);
  const profile = hasProfile({ status, me });
  const demoActive = useDemo((s) => s.active);
  const demoEnded = useDemo((s) => s.ended);
  const sawDemo = useRef(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    Promise.resolve(useOnboarding.persist.rehydrate()).then(() => setHydrated(true));
  }, []);

  // /welcome replays the whole journey.
  useEffect(() => {
    if (pathname === "/welcome") {
      useOnboarding.getState().restart();
      sawDemo.current = false;
    }
  }, [pathname]);

  useEffect(() => {
    if (!hydrated || status === "loading") return;
    if (demoActive) sawDemo.current = true;

    // "Sign in" on the landing page (/explore?signin): skip the demo and open the sign-in form.
    if (new URLSearchParams(window.location.search).has("signin")) {
      history.replaceState(history.state, "", window.location.pathname + window.location.hash);
      if (!profile && backendEnabled) {
        if (useDemo.getState().active) useDemo.getState().stop();
        setStage("signup");
        useAccount.getState().openSheet(undefined, "sign-in");
        return;
      }
    }

    if (stage === "new") {
      // Someone already signed in on this device has been here before.
      if (status === "signed-in") return setStage("done");
      try {
        localStorage.setItem(TOUR_KEY, "1"); // the demo replaces the short map tour
      } catch {}
      setStage("demo");
      if (!useDemo.getState().active) useDemo.getState().start();
      return;
    }

    if (stage === "demo") {
      if (!demoActive && !sawDemo.current) {
        useDemo.getState().start(); // e.g. reloaded mid-demo
        return;
      }
      if (sawDemo.current && (demoEnded || !demoActive)) {
        if (useDemo.getState().active) useDemo.getState().stop();
        router.replace("/explore");
        setStage(profile ? "taste" : "prompt");
      }
      return;
    }

    // An account is needed to go on: closing the sheet without one goes back to the invite.
    if (stage === "signup") {
      if (profile) setStage("taste");
      else if (!sheetOpen) setStage("prompt");
    }
    // Signed in some other way (e.g. confirmed their email in this browser) while the invite was up.
    if ((stage === "prompt" || stage === "confirm-skip") && profile) setStage("taste");
  }, [hydrated, stage, status, profile, sheetOpen, demoActive, demoEnded, setStage, router]);

  if (!hydrated) return null;

  const finish = (message: string, skipped = false) => {
    setStage("done");
    useOnboarding.getState().setTasteSkipped(skipped);
    try {
      localStorage.setItem(TOUR_KEY, "1");
    } catch {}
    const ui = useUi.getState();
    ui.setSelectedId(null);
    ui.setListView(false);
    ui.setMapMode("yours");
    router.replace("/explore");
    requestAnimationFrame(() => useUi.getState().resetMap());
    useNotice.getState().show(message);
  };

  /** "Skip for now": keep what they follow (popular topics to start), go straight in. */
  const skip = () =>
    later
      ? finish("No problem. Take the taste check any time in Profile.", true)
      : finish("You're in. For You starts with popular topics and learns as you go. Take the taste check any time in Profile.", true);
  const tasteDone = () =>
    finish(later ? "Your taste is saved. For You and Your Map follow it now." : "Your map is ready. Follow or unfollow topics any time.");

  const signUp = () => {
    setStage("signup");
    useAccount.getState().openSheet("to build your map", "sign-up");
  };

  switch (stage) {
    case "prompt":
    case "confirm-skip":
      return <Invite onCreate={signUp} />;
    case "taste":
    // Older journeys saved on a device land on the taste check too.
    case "interests-intro":
    case "interests":
    case "topics":
    case "figure":
    case "result":
    case "warmup":
      return <TasteCheck onDone={tasteDone} onSkip={skip} />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ shells */

function Screen({ children, wide = false, label }: { children: React.ReactNode; wide?: boolean; label: string }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="onboard-screen fixed inset-0 z-[85] overflow-y-auto bg-ink"
    >
      <div className={`mx-auto flex min-h-full w-full flex-col justify-center px-5 py-10 ${wide ? "max-w-2xl" : "max-w-md"}`}>
        {children}
      </div>
    </div>
  );
}

const primaryBtn =
  "flex w-full items-center justify-center gap-2 rounded-full bg-lavender-deep px-5 py-3.5 font-semibold shadow-[0_0_30px_-8px_#a78bfa] transition-opacity disabled:opacity-40";

/* ------------------------------------------------------------------ invite */

function Invite({ onCreate }: { onCreate: () => void }) {
  const perks = [
    {
      Icon: MapIcon,
      title: "Your own map",
      body: "Built around the topics and subtopics you care about.",
    },
    {
      Icon: Sparkles,
      title: "Your thinking profile",
      body: "Private to you: what you lean into, and how you argue.",
    },
    {
      Icon: UserRound,
      title: "A voice, not a follower count",
      body: "Post, reply and vote under a display name.",
    },
  ];
  return (
    <Screen label="Make it yours">
      <Logo className="text-4xl" />
      <h1 className="mt-6 text-3xl leading-tight font-bold">Now make it yours.</h1>
      <p className="mt-2 text-muted">Make a free account with your email and a username, then a 20-second taste check builds your map.</p>
      <ul className="mt-7 space-y-4">
        {perks.map(({ Icon, title, body }) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lavender/15 text-lavender">
              <Icon size={18} aria-hidden />
            </span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-muted">{body}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-8 space-y-3">
        <button type="button" onClick={onCreate} className={primaryBtn} autoFocus>
          Create my account <ArrowRight size={16} aria-hidden />
        </button>
        {backendEnabled && (
          <button
            type="button"
            onClick={() => {
              useOnboarding.getState().setStage("signup");
              useAccount.getState().openSheet("to build your map", "sign-in");
            }}
            className="w-full pt-1 text-sm text-lavender hover:underline"
          >
            Already have an account? Sign in
          </button>
        )}
      </div>
      <p className="mt-6 text-center text-xs text-faint">18+ only. Free, and it takes under a minute.</p>
    </Screen>
  );
}

export type { Stage };
