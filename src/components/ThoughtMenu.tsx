"use client";

import { useEffect, useRef, useState } from "react";
import {
  BellOff,
  BellRing,
  EyeOff,
  Ban,
  Flag,
  FolderPlus,
  Link2,
  MoreHorizontal,
  Pencil,
  Quote,
  Swords,
  Trash2,
  VolumeX,
} from "lucide-react";
import type { Contribution } from "@/lib/types";
import { useRouter } from "next/navigation";
import { canEdit, isMine, useContent } from "@/store/content";
import { useNotice } from "@/store/notice";
import { useSheet } from "@/store/sheet";
import { useSocial } from "@/store/social";
import { openStart } from "@/store/debates";
import { hasMotion } from "@/lib/motions";

/** A link that opens this thought (or reply) on the map. */
export const shareLink = (id: string) => `${window.location.origin}/explore#${encodeURIComponent(id)}`;

/**
 * The ⋯ menu on any thought or reply: copy link, follow the conversation, quote,
 * add to a collection, and edit/delete (yours) or report/mute/block (other people's).
 */
export function ThoughtMenu({
  thought,
  className = "",
  seeLess,
}: {
  thought: Contribution;
  className?: string;
  /** For You: "See less of <topic>" at the top of the menu. */
  seeLess?: { label: string; run: () => void };
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const openSheet = useSheet((s) => s.open);
  const root = thought.rootId ?? thought.id;
  const following = useSocial((s) => !!s.followedConvos[root]);
  const toggleConvo = useSocial((s) => s.toggleConvo);
  const isSaved = useContent((s) => !!s.saved[thought.id]);
  const mine = isMine(thought);
  const editable = canEdit(thought);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  if (thought.deleted) return null;

  const item = (label: string, Icon: typeof Link2, onClick: () => void, danger = false) => (
    <li>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setOpen(false);
          onClick();
        }}
        className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-white/8 ${danger ? "text-disagree" : "text-white/90"}`}
      >
        <Icon size={15} aria-hidden /> {label}
      </button>
    </li>
  );

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More options"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
        }}
        className="rounded-full p-1.5 text-muted hover:bg-white/8 hover:text-white"
      >
        <MoreHorizontal size={16} />
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute right-0 z-40 mt-1 w-56 rounded-2xl border border-ink-line bg-ink-raised/98 p-1.5 shadow-2xl backdrop-blur-xl"
          onClick={(e) => e.stopPropagation()}
        >
          {seeLess && item(seeLess.label, EyeOff, seeLess.run)}
          {item("Copy link", Link2, async () => {
            try {
              await navigator.clipboard.writeText(shareLink(thought.id));
              useNotice.getState().show("Link copied. It opens this on the map.");
            } catch {
              useNotice.getState().show(shareLink(thought.id));
            }
          })}
          {item(following ? "Stop following conversation" : "Follow conversation", following ? BellOff : BellRing, () => {
            toggleConvo(root);
            useNotice.getState().show(following ? "You won't hear about new replies." : "You'll hear about new replies in Activity.");
          })}
          {!thought.parentId && hasMotion(thought.id) &&
            item("Debate this 1v1", Swords, () => openStart(router, thought.id))}
          {!thought.parentId && item("Quote this thought", Quote, () => openSheet("quote", thought.id))}
          {!thought.parentId && item(isSaved ? "Collections…" : "Save to a collection…", FolderPlus, () => openSheet("collect", thought.id))}
          {mine && editable && item("Edit", Pencil, () => openSheet("edit", thought.id))}
          {mine && item("Delete", Trash2, () => openSheet("delete", thought.id), true)}
          {!mine && item("Report", Flag, () => openSheet("report", thought.id), true)}
          {!mine && !thought.isSeed && item(`Mute ${thought.authorName ?? "this person"}`, VolumeX, () => openSheet("mute", thought.id))}
          {!mine && !thought.isSeed && item(`Block ${thought.authorName ?? "this person"}`, Ban, () => openSheet("block", thought.id), true)}
        </ul>
      )}
    </div>
  );
}
