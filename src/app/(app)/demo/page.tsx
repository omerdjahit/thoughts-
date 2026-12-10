"use client";

import { useEffect } from "react";
import { useDemo } from "@/store/demo";

/**
 * /demo: a shareable one-click link that plays the 30-second investor walkthrough.
 * The demo itself lives in <DemoDirector> (mounted by the app shell) and moves on to Explore.
 */
export default function DemoPage() {
  const start = useDemo((s) => s.start);
  useEffect(() => {
    start();
  }, [start]);
  return null;
}
