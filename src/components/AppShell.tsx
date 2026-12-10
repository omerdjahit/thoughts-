"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CircleDot, Search, Swords } from "lucide-react";
import { Logo } from "./Logo";
import { BottomTabs, TopTabs } from "./nav";
import { SearchOverlay } from "./SearchOverlay";
import { AccountSheet, NoticeToast } from "./AccountSheet";
import { ThoughtSheets } from "./ThoughtSheets";
import { BackendSync } from "./BackendSync";
import { DemoDirector } from "./demo/DemoDirector";
import { Onboarding } from "./onboarding/Onboarding";
import { useContent } from "@/store/content";
import { loadLocalProfile } from "@/store/account";
import { useMapShape } from "@/store/map-shape";
import { useSocial } from "@/store/social";
import { useBubbles } from "@/store/bubbles";
import { useDebates } from "@/store/debates";
import { useUi } from "@/store/ui";

export function AppShell({ children }: { children: React.ReactNode }) {
  const setSearchOpen = useUi((s) => s.setSearchOpen);
  // Clear view on the map: the top bar steps aside (it keeps its space, so the map doesn't jump).
  const clear = useUi((s) => s.clearView);
  const look = useHeaderLook();
  // The top bar floats over the page: pages run up behind it, so --header-h is the room it takes.
  const shell = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const h = header.current;
    if (!h || !shell.current) return;
    const set = () => shell.current?.style.setProperty("--header-h", `${h.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(h);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    useContent.persist.rehydrate();
    useMapShape.persist.rehydrate();
    useBubbles.persist.rehydrate();
    useDebates.persist.rehydrate();
    loadLocalProfile();
    // Mutes, blocks and reports hide things everywhere; reduce motion calms the whole app.
    const applyMotion = (on: boolean) => (document.documentElement.dataset.reduceMotion = on ? "1" : "0");
    Promise.resolve(useSocial.persist.rehydrate()).then(() => {
      useContent.getState().refresh();
      applyMotion(useSocial.getState().settings.reduceMotion);
    });
    return useSocial.subscribe((s, prev) => {
      if (s.muted !== prev.muted || s.blocked !== prev.blocked || s.reported !== prev.reported) useContent.getState().refresh();
      if (s.settings.reduceMotion !== prev.settings.reduceMotion) applyMotion(s.settings.reduceMotion);
    });
  }, []);

  return (
    <div ref={shell} data-header-look={look} className="ambient relative flex h-dvh flex-col overflow-hidden">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-lavender-deep px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <header
        ref={header}
        inert={clear}
        className={`app-header relative z-20 flex transition-[opacity,transform] duration-300 ${clear ? "-translate-y-3 opacity-0" : ""} items-center justify-between gap-4 px-5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1.5 md:px-8 md:pt-[max(0.75rem,env(safe-area-inset-top))] md:pb-3`}
      >
        <Logo className="text-xl md:text-2xl" />
        <TopTabs />
        <div className="flex items-center gap-1">
          <Link
            href="/debates"
            aria-label="1v1 debates"
            title="1v1 debates"
            className="rounded-full p-2 text-muted hover:bg-white/5 hover:text-white"
          >
            <Swords size={20} />
          </Link>
          <Link
            href="/bubbles"
            aria-label="Community bubbles"
            title="Community bubbles"
            className="rounded-full p-2 text-muted hover:bg-white/5 hover:text-white"
          >
            <CircleDot size={20} />
          </Link>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search topics and thoughts"
            className="rounded-full p-2 text-muted hover:bg-white/5 hover:text-white"
          >
            <Search size={20} />
          </button>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="app-main relative z-10 min-h-0 flex-1 outline-none">{children}</main>
      <BottomTabs />
      <SearchOverlay />
      <AccountSheet />
      <ThoughtSheets />
      <NoticeToast />
      <BackendSync />
      <DemoDirector />
      <Onboarding />
    </div>
  );
}

/**
 * How the top bar looks over the page. Preview switch: add ?header=clear, ?header=fade or
 * ?header=frost to any page (remembered on this device). Default: fade.
 */
const LOOKS = ["clear", "fade", "frost"] as const;
type HeaderLook = (typeof LOOKS)[number];
function useHeaderLook(): HeaderLook {
  const [look, setLook] = useState<HeaderLook>("fade");
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("header") as HeaderLook | null;
    if (asked && LOOKS.includes(asked)) localStorage.setItem("thoughts-header-look", asked);
    const saved = localStorage.getItem("thoughts-header-look") as HeaderLook | null;
    if (saved && LOOKS.includes(saved)) setLook(saved); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);
  return look;
}
