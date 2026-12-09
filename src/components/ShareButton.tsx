"use client";

import { useEffect, useState } from "react";
import { Download, Share2, X } from "lucide-react";
import { primaryTopic, rootOf } from "@/lib/content";
import { renderShareCard } from "@/lib/share-card";
import { authorLabel } from "@/store/content";
import type { Contribution } from "@/lib/types";

/** One tap: makes a Neon image of the thought and shares it, or lets you download it. */
export function ShareButton({
  thought,
  className = "",
  label = "Share",
  split,
  dock = false,
}: {
  thought: Contribution;
  className?: string;
  label?: string;
  split?: { agree: number; disagree: number };
  /** The round For You style: icon in a circle with a tiny caption. */
  dock?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  const make = async () => {
    const topic = primaryTopic(thought);
    const root = topic ? rootOf(topic.id) : undefined;
    const topicLabel = topic && root && topic.id !== root.id ? `${root.name} · ${topic.name}` : (root?.name ?? "");
    return renderShareCard(thought, topicLabel, authorLabel(thought), split);
  };

  const onClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const blob = await make();
      const file = new File([blob], "thought.png", { type: "image/png" });
      const url = `${location.origin}/explore#${thought.id}`;
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: "A thought on thoughts?", url });
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
        }
      }
      setPreview({ blob, url: URL.createObjectURL(blob) });
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    if (!preview) return;
    const a = document.createElement("a");
    a.href = preview.url;
    a.download = "thought.png";
    a.click();
  };

  return (
    <>
      {dock ? (
        <button
          type="button"
          onClick={onClick}
          disabled={busy}
          aria-label={label}
          className={`flex flex-col items-center gap-1 text-[11px] text-white/70 disabled:opacity-50 ${className}`}
        >
          <span className="dock-btn">
            <Share2 size={18} aria-hidden />
          </span>
          <span className="leading-none">{busy ? "Making…" : "Share"}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onClick}
          disabled={busy}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-white/85 transition-colors hover:bg-white/8 disabled:opacity-50 ${className}`}
        >
          <Share2 size={16} aria-hidden /> {busy ? "Making…" : label}
        </button>
      )}
      {preview && (
        <div role="dialog" aria-label="Share this thought" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setPreview(null)}>
          <div className="flex max-h-full w-full max-w-sm flex-col items-center gap-3 rounded-2xl border border-ink-line bg-[#101019] p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex w-full justify-end">
              <button type="button" aria-label="Close" onClick={() => setPreview(null)} className="text-muted hover:text-white">
                <X size={18} />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.url} alt="Share card preview" className="min-h-0 w-full rounded-xl object-contain" />
            <button type="button" onClick={download} className="flex items-center gap-2 rounded-full bg-lavender px-5 py-2 text-sm font-semibold text-black">
              <Download size={16} aria-hidden /> Download image
            </button>
          </div>
        </div>
      )}
    </>
  );
}
