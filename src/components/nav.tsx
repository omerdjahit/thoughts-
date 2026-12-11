"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, Compass, Layers, Swords, UserRound } from "lucide-react";
import { useNotifications } from "./activity/Notifications";
import { useUi } from "@/store/ui";

export const TABS = [
  { href: "/explore", label: "Explore", Icon: Compass },
  { href: "/for-you", label: "For You", Icon: Layers },
  { href: "/debates", label: "Battle", Icon: Swords },
  { href: "/profile", label: "Profile", Icon: UserRound },
  { href: "/activity", label: "Activity", Icon: Bell },
] as const;

function useActive() {
  const pathname = usePathname();
  return (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`) || (href === "/debates" && pathname === "/debate");
}

/** Desktop: tabs centred in the top bar. */
/** A small dot on Activity when there are unread notifications. */
function UnreadDot() {
  const { unread } = useNotifications();
  if (!unread) return null;
  return <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-lavender shadow-[0_0_8px_#a78bfa]" aria-label={`${unread} unread`} />;
}

export function TopTabs() {
  const isActive = useActive();
  return (
    <nav aria-label="Primary" className="hidden md:flex items-center gap-1 rounded-full bg-white/5 p-1">
      {TABS.map(({ href, label, Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm transition-colors ${
              active ? "bg-lavender-deep/80 text-white" : "text-muted hover:text-white"
            }`}
          >
            <span className="relative">
              <Icon size={16} aria-hidden />
              {href === "/activity" && <UnreadDot />}
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Mobile: a small floating dock instead of a full-width bar, so every page runs to the
 * bottom of the screen. It tucks away while you scroll down a page (Activity, settings,
 * a long thread) and comes back as soon as you scroll up. The For You feed and the map
 * keep it in view. No blur: that is costly on phones.
 */
export function BottomTabs() {
  const isActive = useActive();
  const pathname = usePathname();
  const [hidden, setHidden] = useState(false);
  const clear = useUi((s) => s.clearView);
  const away = useUi((s) => s.dockAway);

  useEffect(() => {
    setHidden(false); // eslint-disable-line react-hooks/set-state-in-effect
  }, [pathname]);

  useEffect(() => {
    const last = new WeakMap<EventTarget, number>();
    const onScroll = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || el.closest("[data-feed],[data-keep-dock]")) return;
      const top = el.scrollTop;
      const prev = last.get(el) ?? 0;
      last.set(el, top);
      const dy = top - prev;
      if (top < 40 || dy < -6) setHidden(false);
      else if (dy > 6 && el.scrollHeight - el.clientHeight > 200) setHidden(true);
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);

  return (
    <nav aria-label="Primary" inert={clear || away} data-hidden={hidden || clear || away ? "" : undefined} className="dock md:hidden">
      <ul className="flex items-center gap-1">
        {TABS.map(({ href, label, Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={label}
                className={`dock-tab ${active ? "is-active" : ""}`}
              >
                <span className="relative">
                  <Icon size={20} aria-hidden />
                  {href === "/activity" && <UnreadDot />}
                </span>
                {active && <span className="text-[13px] font-semibold whitespace-nowrap">{label}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
