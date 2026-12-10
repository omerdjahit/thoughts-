"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * One full-screen stop in the For You feed. A card never scrolls on its own: on shorter
 * phones it shrinks to fit instead. (A card that scrolled inside the feed caught the swipe
 * on iPhone, so the feed seemed stuck until you swiped again.)
 */
export function FeedSlot({ children }: { children: React.ReactNode }) {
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
    <div ref={slot} className="feed-slot relative flex h-full snap-start snap-always px-5 py-3 sm:px-8">
      <div
        ref={inner}
        className="relative m-auto flex w-full shrink-0 justify-center"
        style={scale < 1 ? { transform: `scale(${scale})`, transformOrigin: "top center" } : undefined}
      >
        {/* Leans and fades with the feed's scroll (--p, set by the page), so moving to the next card has the same 3D feel. */}
        <div className="feed-deck flex w-full justify-center">{children}</div>
      </div>
    </div>
  );
}
