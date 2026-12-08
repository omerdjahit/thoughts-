"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Opened from the home screen icon (installed app), the landing page skips straight into
 * the app. iPhones launch whatever page was open when "Add to Home Screen" was tapped.
 */
export function StandaloneRedirect() {
  const router = useRouter();
  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    if (nav.standalone || window.matchMedia("(display-mode: standalone)").matches) router.replace("/explore");
  }, [router]);
  return null;
}
