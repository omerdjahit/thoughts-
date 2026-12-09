"use client";

import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { topicStyle } from "@/lib/topic-style";

const SLIDES = [
  {
    title: "Let's find your interests",
    body: "thoughts? is a living map of ideas. A few taps and we'll build yours.",
    art: "cluster",
  },
  {
    title: "Big topics branch out",
    body: "Music opens into Genres, then Hip-hop, and further. Tick what you like and go as niche as you want.",
    art: "branch",
  },
  {
    title: "Ideas grow with upvotes",
    body: "Add your own along the way. On the map, the more people upvote something, the bigger it grows.",
    art: "grow",
  },
] as const;

/** A short slideshow before the interest picker. Swipe or tap Next. */
export function InterestsIntro({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const startX = useRef<number | null>(null);
  const slide = SLIDES[i];
  const last = i === SLIDES.length - 1;
  const next = () => (last ? onDone() : setI(i + 1));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={slide.title}
      className="onboard-screen fixed inset-0 z-[85] overflow-y-auto bg-ink"
      onTouchStart={(e) => (startX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (startX.current === null) return;
        const dx = e.changedTouches[0].clientX - startX.current;
        startX.current = null;
        if (dx < -50) next();
        else if (dx > 50 && i > 0) setI(i - 1);
      }}
    >
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-6 py-10">
        <div key={i} className="ob-slide">
          <Art kind={slide.art} />
          <h1 className="mt-8 text-3xl leading-tight font-bold">
            {slide.title}
          </h1>
          <p className="mt-2 leading-relaxed text-muted">{slide.body}</p>
        </div>
        <div className="mt-8 flex justify-center gap-2" aria-hidden>
          {SLIDES.map((s, k) => (
            <span
              key={s.title}
              className={`h-1.5 rounded-full transition-all ${k === i ? "w-6 bg-lavender" : "w-1.5 bg-white/20"}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={next}
          autoFocus
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-lavender-deep px-5 py-3.5 font-semibold shadow-[0_0_30px_-8px_#a78bfa]"
        >
          {last ? "Let's go" : "Next"} <ArrowRight size={16} aria-hidden />
        </button>
        {!last && (
          <button
            type="button"
            onClick={onDone}
            className="mt-2 py-2 text-sm text-faint hover:text-white"
          >
            Skip intro
          </button>
        )}
      </div>
    </div>
  );
}

function Orb({
  x,
  y,
  r,
  color,
  label,
  className = "",
  delay = 0,
}: {
  x: number;
  y: number;
  r: number;
  color: string;
  label?: string;
  className?: string;
  delay?: number;
}) {
  const id = `g-${color.slice(1)}`;
  return (
    <g className={className} style={{ animationDelay: `${delay}ms` }}>
      <defs>
        <radialGradient id={id} cx="0.34" cy="0.28" r="0.8">
          <stop offset="0" stopColor="white" stopOpacity="0.55" />
          <stop offset="0.35" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0.55" />
        </radialGradient>
      </defs>
      <circle cx={x} cy={y} r={r} fill={`url(#${id})`} />
      {label && (
        <text
          x={x}
          y={y + 4}
          textAnchor="middle"
          fontSize={Math.max(10, r * 0.38)}
          fontWeight="700"
          fill="white"
        >
          {label}
        </text>
      )}
    </g>
  );
}

function Art({ kind }: { kind: "cluster" | "branch" | "grow" }) {
  const music = topicStyle("music").color;
  if (kind === "cluster") {
    const bits = [
      { id: "music", x: 110, y: 90, r: 40, label: "Music" },
      { id: "sport", x: 200, y: 70, r: 32, label: "Sport" },
      { id: "science", x: 250, y: 140, r: 28, label: "Science" },
      { id: "food", x: 70, y: 160, r: 26, label: "Food" },
      { id: "psychology", x: 165, y: 165, r: 34, label: "Mind" },
    ];
    return (
      <svg viewBox="0 0 320 220" className="w-full" aria-hidden>
        {bits.map((b, i) => (
          <Orb
            key={b.id}
            {...b}
            color={topicStyle(b.id).color}
            className="ob-pop"
            delay={i * 90}
          />
        ))}
      </svg>
    );
  }
  if (kind === "branch") {
    const kids = [
      { x: 245, y: 60, r: 26, label: "Genres" },
      { x: 255, y: 160, r: 22, label: "Live" },
      { x: 160, y: 195, r: 20, label: "Memory" },
    ];
    return (
      <svg viewBox="0 0 320 220" className="w-full" aria-hidden>
        {kids.map((k, i) => (
          <line
            key={i}
            className="ob-line"
            x1="110"
            y1="110"
            x2={k.x}
            y2={k.y}
            stroke={music}
            strokeOpacity="0.6"
            strokeWidth="2"
            style={{ animationDelay: `${i * 120}ms` }}
          />
        ))}
        <line
          className="ob-line"
          x1="245"
          y1="60"
          x2="300"
          y2="20"
          stroke={music}
          strokeOpacity="0.6"
          strokeWidth="2"
          style={{ animationDelay: "500ms" }}
        />
        <Orb x={110} y={110} r={46} color={music} label="Music" />
        {kids.map((k, i) => (
          <Orb
            key={k.label}
            {...k}
            color={music}
            className="ob-pop"
            delay={150 + i * 120}
          />
        ))}
        <Orb
          x={298}
          y={22}
          r={16}
          color={music}
          className="ob-pop"
          delay={700}
        />
        <text
          x="298"
          y="50"
          textAnchor="middle"
          fontSize="10"
          fill="white"
          fillOpacity="0.8"
          className="ob-pop"
          style={{ animationDelay: "800ms" }}
        >
          Hip-hop
        </text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 320 220" className="w-full" aria-hidden>
      <line
        x1="90"
        y1="120"
        x2="215"
        y2="110"
        stroke={music}
        strokeOpacity="0.6"
        strokeWidth="2"
      />
      <Orb x={90} y={120} r={40} color={music} label="Music" />
      <g className="ob-grow-svg" style={{ transformOrigin: "215px 110px" }}>
        <Orb x={215} y={110} r={34} color={music} label="Your pick" />
      </g>
      {[0, 1, 2, 3].map((i) => (
        <text
          key={i}
          x={190 + i * 18}
          y="80"
          fontSize="12"
          fontWeight="700"
          fill="white"
          className="ob-plus-svg"
          style={{ animationDelay: `${0.4 + i * 0.35}s` }}
        >
          ▲+1
        </text>
      ))}
    </svg>
  );
}
