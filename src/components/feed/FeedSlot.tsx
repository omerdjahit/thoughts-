"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * One full-screen stop in the For You feed. A card never scrolls on its own: on shorter
 * phones it shrinks to fit instead. (A card that scrolled inside the feed caught the swipe
 * on iPhone, so the feed seemed stuck until you swiped again.)
 */
export function FeedSlot({ children, aura }: { children: React.ReactNode; aura?: React.ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const s = slot.current;
    const c = inner.current;
    if (!s || !c) return;
    const fit = () => {
      const st = getComputedStyle(s);
      const room = s.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom);
      const need = c.offsetHeight; // layout height, unaffected by the scale itself
      const next = need > room && need > 0 ? Math.max(0.55, room / need) : 1;
      setScale((p) => (Math.abs(p - next) < 0.005 ? p : next));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(s);
    ro.observe(c);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={slot} className="relative flex h-full snap-start snap-always overflow-hidden px-5 py-3 sm:px-8">
      {/* The glow sits behind the content and never scales with it. */}
      {aura}
      <div
        ref={inner}
        className="relative m-auto flex w-full shrink-0 justify-center"
        style={scale < 1 ? { transform: `scale(${scale})`, transformOrigin: "top center" } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
