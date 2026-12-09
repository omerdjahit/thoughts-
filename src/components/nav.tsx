"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Compass, Layers } from "lucide-react";
import { useNotifications } from "./activity/Notifications";

export const TABS = [
  { href: "/explore", label: "Explore", Icon: Compass },
  { href: "/for-you", label: "For You", Icon: Layers },
  { href: "/activity", label: "Activity", Icon: Bell },
] as const;

function useActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || pathname.startsWith(`${href}/`);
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

/** Mobile: bottom navigation, kept clear of the home indicator. */
export function BottomTabs() {
  const isActive = useActive();
  // On the map the bar floats over it, see-through, so the map runs to the bottom of the screen.
  // A soft fade (no blur: that's costly on phones) keeps the labels readable.
  const overMap = usePathname().startsWith("/explore");
  return (
    <nav
      aria-label="Primary"
      data-over-map={overMap ? "" : undefined}
      className={`safe-bottom md:hidden ${
        overMap
          ? "pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-ink/80 via-ink/50 to-transparent [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]"
          : "border-t border-ink-line/60 bg-ink/90 backdrop-blur-md"
      }`}
    >
      <ul className="grid grid-cols-3">
        {TABS.map(({ href, label, Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`pointer-events-auto flex flex-col items-center gap-1 pt-2.5 pb-1 text-[11px] ${
                  active ? "text-lavender" : overMap ? "text-white/75" : "text-faint"
                }`}
              >
                <span className="relative">
                  <Icon size={20} aria-hidden />
                  {href === "/activity" && <UnreadDot />}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
