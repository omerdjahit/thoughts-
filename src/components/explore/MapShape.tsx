"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { EyeOff, Eye, Focus, Star, Undo2, X } from "lucide-react";
import { topicsById } from "@/lib/content";
import { useContent } from "@/store/content";
import { useMapShape } from "@/store/map-shape";
import { useUi } from "@/store/ui";

/** A bubble's name for menus and lists: the topic's name, or the start of the thought. */
function useBubbleName(id: string | null): string {
  const body = useContent((s) => (id ? s.contributions.find((c) => c.id === id)?.body : undefined));
  if (!id) return "";
  const topic = topicsById.get(id);
  if (topic) return topic.name;
  if (!body) return "this thought";
  return body.length > 60 ? `${body.slice(0, 58)}…` : body;
}

const item =
  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-white/8 focus-visible:bg-white/8 outline-none";

/** Hold a bubble (or right-click it): favourite it, hide it, or focus on it. */
export function BubbleMenu({ onFocus }: { onFocus?: (topicId: string) => void }) {
  const menu = useMapShape((s) => s.menu);
  const setMenu = useMapShape((s) => s.setMenu);
  const fav = useMapShape((s) => (menu ? !!s.favourites[menu.id] : false));
  const toggleFavourite = useMapShape((s) => s.toggleFavourite);
  const hide = useMapShape((s) => s.hide);
  const name = useBubbleName(menu?.id ?? null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu, setMenu]);

  if (!menu) return null;
  const isTopic = topicsById.has(menu.id);
  const done = () => setMenu(null);
  // Keep the card on screen.
  const left = Math.max(12, Math.min(menu.x - 120, (typeof window !== "undefined" ? window.innerWidth : 400) - 252));
  const top = Math.max(12, menu.y + 12);

  return (
    <div className="absolute inset-0 z-30" onPointerDown={done} onContextMenu={(e) => e.preventDefault()}>
      <div
        role="menu"
        aria-label={`Options for ${name}`}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute w-60 animate-[sheet-up_0.18s_ease-out] rounded-2xl border border-white/10 bg-ink-raised/95 p-1.5 shadow-2xl backdrop-blur-xl"
        style={{ left, top }}
      >
        <p className="truncate px-3 pt-1.5 pb-2 text-xs font-semibold text-muted">{name}</p>
        {isTopic && onFocus && (
          <button
            type="button"
            role="menuitem"
            autoFocus
            className={item}
            onClick={() => {
              onFocus(menu.id);
              done();
            }}
          >
            <Focus size={17} aria-hidden className="text-lavender" /> Focus on this topic
          </button>
        )}
        <button
          type="button"
          role="menuitem"
          autoFocus={!isTopic || !onFocus}
          className={item}
          onClick={() => {
            toggleFavourite(menu.id);
            done();
          }}
        >
          <Star size={17} aria-hidden className="text-amber-300" fill={fav ? "currentColor" : "none"} />
          {fav ? "Remove from favourites" : "Favourite: always show it"}
        </button>
        <button
          type="button"
          role="menuitem"
          className={item}
          onClick={() => {
            if (useUi.getState().selectedId === menu.id) useUi.getState().setSelectedId(null);
            if (useUi.getState().focus === menu.id) useUi.getState().setFocus(null);
            hide(menu.id);
            done();
          }}
        >
          <EyeOff size={17} aria-hidden className="text-muted" /> Hide from my maps
        </button>
      </div>
    </div>
  );
}

/** "Hidden. Undo" right after hiding something. */
export function HiddenToast() {
  const last = useMapShape((s) => s.lastHidden);
  const unhide = useMapShape((s) => s.unhide);
  const clear = useMapShape((s) => s.clearLastHidden);
  const name = useBubbleName(last);

  useEffect(() => {
    if (!last) return;
    const t = setTimeout(clear, 6000);
    return () => clearTimeout(t);
  }, [last, clear]);

  if (!last) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--bottom-nav,0px)+5rem)] z-30 flex justify-center px-4">
      <div
        role="status"
        className="pointer-events-auto flex max-w-full animate-[sheet-up_0.25s_ease-out] items-center gap-3 rounded-full border border-white/10 bg-ink-raised/95 py-2 pr-2 pl-5 text-sm shadow-xl backdrop-blur"
      >
        <span className="truncate">
          Hid <span className="font-semibold">{name}</span>
        </span>
        <button
          type="button"
          onClick={() => unhide(last)}
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 font-semibold transition-colors hover:bg-white/20"
        >
          <Undo2 size={15} aria-hidden /> Undo
        </button>
      </div>
    </div>
  );
}

/** "Show hidden (3)": bring back anything you've hidden. */
export function HiddenButton({ className }: { className: string }) {
  const count = useMapShape((s) => Object.keys(s.hidden).length);
  const [open, setOpen] = useState(false);
  if (!count) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className} aria-label={`Show hidden (${count})`}>
        <Eye size={14} aria-hidden />
        <span>
          <span className="hidden sm:inline">Hidden </span>
          {count}
        </span>
      </button>
      {open && createPortal(<HiddenSheet onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function HiddenRow({ id }: { id: string }) {
  const unhide = useMapShape((s) => s.unhide);
  const name = useBubbleName(id);
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span className="min-w-0 truncate text-sm">{name}</span>
      <button
        type="button"
        onClick={() => unhide(id)}
        className="shrink-0 rounded-full border border-ink-line px-3 py-1 text-xs text-white/85 transition-colors hover:bg-white/8"
      >
        Show again
      </button>
    </li>
  );
}

function HiddenSheet({ onClose }: { onClose: () => void }) {
  const hidden = useMapShape((s) => s.hidden);
  const unhideAll = useMapShape((s) => s.unhideAll);
  const ids = Object.keys(hidden);
  useEffect(() => {
    if (!ids.length) onClose();
  }, [ids.length, onClose]);
  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Hidden bubbles"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md animate-[sheet-up_0.25s_ease-out] rounded-t-3xl border border-white/10 bg-ink-raised p-5 md:rounded-3xl"
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Hidden from your maps</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-muted hover:bg-white/8"
          >
            <X size={18} />
          </button>
        </div>
        <ul className="max-h-[50dvh] divide-y divide-white/8 overflow-y-auto">
          {ids.map((id) => (
            <HiddenRow key={id} id={id} />
          ))}
        </ul>
        <button
          type="button"
          onClick={unhideAll}
          className="mt-4 w-full rounded-full bg-lavender-deep py-2.5 text-sm font-semibold transition-transform active:scale-95"
        >
          Show everything again
        </button>
      </div>
    </div>
  );
}
