"use client";

import Link from "next/link";
import { Quote } from "lucide-react";
import { primaryTopic } from "@/lib/content";
import { TYPE_LABEL } from "@/lib/types";
import { authorLabel, useContent } from "@/store/content";

/** A quoted thought, shown inside the thought that quotes it. Tapping opens it on the map. */
export function QuoteEmbed({ id, className = "" }: { id: string; className?: string }) {
  const c = useContent((s) => s.contributions.find((x) => x.id === id));
  if (!c)
    return <p className={`rounded-2xl border border-ink-line px-4 py-3 text-sm text-faint italic ${className}`}>The quoted thought isn&rsquo;t available.</p>;
  return (
    <Link
      href={`/explore#${encodeURIComponent(c.id)}`}
      className={`block rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-left transition-colors hover:bg-black/35 ${className}`}
    >
      <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] text-faint uppercase">
        <Quote size={11} aria-hidden /> {TYPE_LABEL[c.type]} · {primaryTopic(c)?.name} · {authorLabel(c)}
      </span>
      <span className="mt-1 line-clamp-3 block text-sm leading-snug text-white/85">{c.deleted ? "Deleted by its author." : c.body}</span>
    </Link>
  );
}
