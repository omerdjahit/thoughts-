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
  return (
    <nav
      aria-label="Primary"
      className="safe-bottom md:hidden border-t border-ink-line/60 bg-ink/90 backdrop-blur-md"
    >
      <ul className="grid grid-cols-3">
        {TABS.map(({ href, label, Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 pt-2.5 pb-1 text-[11px] ${
                  active ? "text-lavender" : "text-faint"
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
