"use client";

import { useEffect } from "react";
import { Search, UserRound } from "lucide-react";
import { Logo } from "./Logo";
import { BottomTabs, TopTabs } from "./nav";
import { SearchOverlay } from "./SearchOverlay";
import { AccountSheet, NoticeToast } from "./AccountSheet";
import { BackendSync } from "./BackendSync";
import { DemoDirector } from "./demo/DemoDirector";
import { Onboarding } from "./onboarding/Onboarding";
import { useContent } from "@/store/content";
import { loadLocalProfile, useAccount } from "@/store/account";
import { useUi } from "@/store/ui";

export function AppShell({ children }: { children: React.ReactNode }) {
  const setSearchOpen = useUi((s) => s.setSearchOpen);
  const openAccount = useAccount((s) => s.openSheet);
  const me = useAccount((s) => s.me);

  useEffect(() => {
    useContent.persist.rehydrate();
    loadLocalProfile();
  }, []);

  return (
    <div className="ambient flex h-dvh flex-col overflow-hidden">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-lavender-deep px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <header className="relative z-20 flex items-center justify-between gap-4 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 md:px-8">
        <Logo className="text-2xl" />
        <TopTabs />
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search topics and thoughts"
            className="rounded-full p-2 text-muted hover:bg-white/5 hover:text-white"
          >
            <Search size={20} />
          </button>
          <button
            type="button"
            onClick={() => openAccount()}
            aria-label={me ? `Account: signed in as ${me.displayName}` : "Account"}
            title={me ? me.displayName : "Account"}
            className="rounded-full p-2 text-muted hover:bg-white/5 hover:text-white"
          >
            {me ? (
              <span className="flex size-5 items-center justify-center rounded-full bg-lavender-deep text-[11px] font-bold text-white uppercase">
                {me.displayName.slice(0, 1)}
              </span>
            ) : (
              <UserRound size={20} />
            )}
          </button>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="relative z-10 min-h-0 flex-1 outline-none">{children}</main>
      <BottomTabs />
      <SearchOverlay />
      <AccountSheet />
      <NoticeToast />
      <BackendSync />
      <DemoDirector />
      <Onboarding />
    </div>
  );
}
