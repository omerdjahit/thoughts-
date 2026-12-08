"use client";

import { useEffect } from "react";
import { Search, UserRound } from "lucide-react";
import { Logo } from "./Logo";
import { BottomTabs, TopTabs } from "./nav";
import { SearchOverlay } from "./SearchOverlay";
import { useContent } from "@/store/content";
import { useUi } from "@/store/ui";
import "@/lib/font-choice"; // TEMPORARY: applies the picked preview font on every tab

export function AppShell({ children }: { children: React.ReactNode }) {
  const setSearchOpen = useUi((s) => s.setSearchOpen);

  useEffect(() => {
    useContent.persist.rehydrate();
  }, []);

  return (
    <div className="ambient flex h-dvh flex-col overflow-hidden">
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
            aria-label="Account (coming soon)"
            title="Accounts arrive in Phase 2"
            className="rounded-full p-2 text-muted hover:bg-white/5 hover:text-white"
          >
            <UserRound size={20} />
          </button>
        </div>
      </header>
      <main className="relative z-10 min-h-0 flex-1">{children}</main>
      <BottomTabs />
      <SearchOverlay />
    </div>
  );
}
