"use client";

import { useEffect, useState } from "react";

/**
 * Launch screen for the installed app (opened from the home screen icon). CSS only shows it in
 * standalone mode, so ordinary browser visits never see it. It matches the iPhone launch image,
 * then fades out once the app is ready, so opening feels like a native app.
 */
export function Splash() {
  const [gone, setGone] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fade = setTimeout(() => setFading(true), 650);
    const remove = setTimeout(() => setGone(true), 1150);
    return () => {
      clearTimeout(fade);
      clearTimeout(remove);
    };
  }, []);

  if (gone) return null;
  return (
    <>
      <style>{CSS}</style>
        <div aria-hidden="true" className={`app-splash${fading ? " app-splash-out" : ""}`}>
        <span className="text-[13vw] font-extrabold tracking-[-0.03em] text-white sm:text-6xl">
          thoughts<span className="text-lavender">?</span>
        </span>
      </div>
    </>
  );
}

const CSS = `
.app-splash { display: none; }
@media (display-mode: standalone), (display-mode: fullscreen) {
  .app-splash {
    position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center;
    background: radial-gradient(60% 40% at 50% 46%, rgb(124 58 237 / 0.38), transparent 70%), #101019;
    transition: opacity 0.5s ease, transform 0.5s ease;
  }
  .app-splash-out { opacity: 0; pointer-events: none; }
  .app-splash-out > span { transform: scale(1.06); transition: transform 0.5s ease; }
}
`;
