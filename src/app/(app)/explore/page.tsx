"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { List, Map as MapIcon, Maximize2, Move, PenLine, ScanEye, Volume2, VolumeX, ZoomIn } from "lucide-react";
import { Breadcrumbs } from "@/components/explore/Breadcrumbs";
import { IntroTour, useTourDone } from "@/components/explore/IntroTour";
import { LevelList } from "@/components/explore/LevelList";
import { BubbleMenu, HiddenButton, HiddenToast } from "@/components/explore/MapShape";
import { FocusBar } from "@/components/explore/FocusBar";
import { MapToggle } from "@/components/explore/MapToggle";
import { ThoughtComposer } from "@/components/explore/ThoughtComposer";
import { WorldList } from "@/components/explore/WorldList";
import { YourList } from "@/components/explore/YourList";
import { MapCanvas } from "@/components/map/MapCanvas";
import { ThoughtPanel, ThoughtPeek, ThreadPill } from "@/components/map/ThoughtPanel";
import { TypeFilter, TypeFilterChip } from "@/components/explore/TypeFilter";
import { sound } from "@/lib/sound";
import { useDemo } from "@/store/demo";
import { useUi } from "@/store/ui";

function useMuted() {
  return useSyncExternalStore(
    (cb) => sound.subscribe(cb),
    () => sound.muted,
    () => false,
  );
}

/** Phone-width screens, where the conversation panel is a sheet covering most of the map. */
function usePhone() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia("(max-width: 767px)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => false,
  );
}

export default function ExplorePage() {
  const mode = useUi((s) => s.mapMode);
  const listView = useUi((s) => s.listView);
  const setListView = useUi((s) => s.setListView);
  const selectedId = useUi((s) => s.selectedId);
  const setSelectedId = useUi((s) => s.setSelectedId);
  const hintSeen = useUi((s) => s.mapHintSeen);
  const resetMap = useUi((s) => s.resetMap);
  const trail = useUi((s) => s.trail);
  const setTrail = useUi((s) => s.setTrail);
  const jumpTo = useUi((s) => s.jumpTo);
  const focus = useUi((s) => s.focus);
  const setFocus = useUi((s) => s.setFocus);
  // Map and list show the same level: switching to the map flies to where the list was.
  const toggleList = () => {
    if (listView && trail) jumpTo(trail);
    setListView(!listView);
  };
  const muted = useMuted();
  const demo = useDemo((s) => s.active);
  const [composing, setComposing] = useState(false);
  // The investor demo narrates the map itself: keep the first-visit tour and hints out of its way.
  const tourDone = useTourDone() || demo;
  // During the demo on a phone, keep the conversation sheet closed so you can watch the map bloom.
  const phone = usePhone();
  const showPanel = !!selectedId && !(demo && phone);
  const panelView = useUi((s) => s.panelView);
  const setPanelView = useUi((s) => s.setPanelView);
  // In list view there's no map to stay on: the full thread shows.
  const view = !showPanel ? "none" : listView ? "thread" : panelView;
  // Phones: the thread pops up over the map, so the map's own controls get out of the way.
  const threadUp = phone && !listView && view === "thread";

  // Clear view: everything floating over the map steps aside so only the bubbles show.
  // The button (or a tap on the map, or Esc) brings it all back.
  const clearView = useUi((s) => s.clearView);
  const setClearView = useUi((s) => s.setClearView);
  const canClear = !listView && !demo && view !== "thread";
  const clear = clearView && canClear;
  useEffect(() => {
    if (clearView && !canClear) setClearView(false);
  }, [clearView, canClear, setClearView]);
  useEffect(() => () => setClearView(false), [setClearView]);
  useEffect(() => {
    if (!clear) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setClearView(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clear, setClearView]);
  const fade = `transition-[opacity,transform] duration-300 ${clear ? "pointer-events-none opacity-0" : ""}`;

  const onPublished = (id: string) => {
    setComposing(false);
    setListView(false);
    // The map picks up the new bubble, switches map if needed and flies to it.
    requestAnimationFrame(() => {
      window.location.hash = id;
    });
  };

  return (
    <div className="explore-page relative h-full [clip-path:inset(calc(-1*var(--header-h,0px))_0_0_0)]">
      {listView ? (
        <div className="no-scrollbar h-full overflow-y-auto px-4 pt-28 pb-[calc(var(--bottom-nav)+6rem)] md:px-8">
          <div className="mx-auto max-w-7xl">
            {trail ? <LevelList key={trail} topicId={trail} /> : mode === "world" ? <WorldList /> : <YourList />}
          </div>
        </div>
      ) : (
        <>
          <MapCanvas mode={mode} panel={view} />
          <BubbleMenu onFocus={setFocus} />
        </>
      )}
      <HiddenToast />
      {selectedId && view === "thread" && (
        <ThoughtPanel
          selectedId={selectedId}
          onClose={() => setSelectedId(null)}
          onPick={setSelectedId}
          onMap={listView ? undefined : () => setPanelView("map")}
          popup={!listView}
        />
      )}
      <div inert={clear} className={fade}>
      {selectedId && view === "peek" && (
        <ThoughtPeek
          selectedId={selectedId}
          onClose={() => setSelectedId(null)}
          onThread={() => setPanelView("thread")}
          onMap={() => setPanelView("map")}
        />
      )}
      {selectedId && view === "map" && (
        <ThreadPill selectedId={selectedId} onThread={() => setPanelView("thread")} onClose={() => setSelectedId(null)} />
      )}
      </div>

      {/* Overlays float above the full canvas; the map is never split. */}
      {/* On phones they step aside while a thread is open, and come back when it closes. */}
      <div
        inert={threadUp}
        className={`pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center px-4 pt-1 transition-[opacity,transform] duration-300 ${
          threadUp ? "-translate-y-4 opacity-0" : ""
        }`}
      >
        <div className="flex w-full max-w-xl flex-col items-center">
          <div className="flex w-full max-w-sm items-stretch gap-1.5">
            <div inert={clear} className={`flex min-w-0 flex-1 items-stretch gap-1.5 ${fade} ${clear ? "-translate-y-3" : ""}`}>
              <div className="pointer-events-auto min-w-0 flex-1">
                <MapToggle />
              </div>
              {!listView && (
                <div className="flex md:hidden">
                  <TypeFilterChip />
                </div>
              )}
            </div>
            {canClear && (
              <button
                type="button"
                onClick={() => setClearView(!clear)}
                aria-label={clear ? "Show controls" : "Clear view: hide controls"}
                aria-pressed={clear}
                title={clear ? "Show controls (Esc)" : "Clear view"}
                className={`pointer-events-auto flex shrink-0 items-center justify-center rounded-full border px-2.5 backdrop-blur transition-colors ${
                  clear
                    ? "border-lavender/50 bg-lavender-deep/35 text-white shadow-[0_0_18px_-4px_#a78bfa]"
                    : "border-ink-line bg-ink/80 text-muted hover:text-white"
                }`}
              >
                <ScanEye size={16} aria-hidden />
              </button>
            )}
          </div>
          <div inert={clear} className={`flex w-full flex-col items-center ${fade} ${clear ? "-translate-y-3" : ""}`}>
            {listView ? <Breadcrumbs onJump={setTrail} overviewHint={false} /> : focus ? <FocusBar /> : <Breadcrumbs />}
            {!listView && (
              <div className="hidden md:block">
                <TypeFilter />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* One slim row just above the dock: the view tools grouped in a single pill on the left,
          Share a thought on the right. Hidden on phones while a conversation is open, and during the demo. */}
      <div
        inert={clear}
        className={`pointer-events-none absolute inset-x-3 bottom-[calc(var(--bottom-nav)+0.4rem)] z-10 flex items-center justify-between gap-2 md:inset-x-4 md:bottom-4 ${fade} ${demo ? "hidden" : ""}`}
      >
        <div role="toolbar" aria-label="Map tools" className={`map-tools ${selectedId && !listView ? "hidden md:flex" : "flex"}`}>
          <button type="button" onClick={toggleList} aria-label={listView ? "Map view" : "List view"} title={listView ? "Map view" : "List view"} className="map-tool">
            {listView ? <MapIcon size={16} aria-hidden /> : <List size={16} aria-hidden />}
            <span className="hidden md:inline">{listView ? "Map" : "List"}</span>
          </button>
          {!listView && (
            <button type="button" onClick={resetMap} aria-label="Reset zoom" title="Show the whole map (0)" className="map-tool">
              <Maximize2 size={15} aria-hidden />
              <span className="hidden md:inline">Reset zoom</span>
            </button>
          )}
          <HiddenButton className="map-tool" />
          <button
            type="button"
            onClick={() => {
              sound.unlock();
              sound.setMuted(!muted);
            }}
            aria-label={muted ? "Turn sound on" : "Mute sound"}
            title={muted ? "Sound off" : "Sound on"}
            aria-pressed={!muted}
            className="map-tool"
          >
            {muted ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}
          </button>
        </div>

        {/* Share a thought: a utility action on Explore, not a fourth tab. */}
        <button
          type="button"
          onClick={() => setComposing(true)}
          aria-label="Share a thought"
          className={`pointer-events-auto ml-auto h-10 shrink-0 items-center gap-2 rounded-full bg-lavender-deep px-4 text-sm font-semibold shadow-[0_0_24px_-6px_#a78bfa] transition-transform hover:scale-105 active:scale-95 max-[359px]:w-10 max-[359px]:justify-center max-[359px]:px-0 md:h-11 md:px-5 ${
            selectedId && !listView ? "hidden" : "flex"
          }`}
        >
          <PenLine size={16} aria-hidden />
          <span className="max-[359px]:hidden">Share a thought</span>
        </button>
      </div>

      {!listView && !tourDone && !selectedId && <IntroTour />}

      {clear && (
        <div
          aria-live="polite"
          className="clear-hint pointer-events-none absolute bottom-[calc(var(--bottom-nav)+1rem)] left-1/2 z-10 -translate-x-1/2 rounded-full border border-white/10 bg-ink/70 px-4 py-2 text-xs whitespace-nowrap text-muted backdrop-blur"
        >
          Tap anywhere to bring the controls back
        </div>
      )}

      {!listView && tourDone && !hintSeen && !selectedId && !demo && !clear && (
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-[calc(var(--bottom-nav)+5rem)] left-1/2 z-10 flex -translate-x-1/2 animate-pulse items-center gap-4 rounded-full border border-white/10 bg-ink/70 px-4 py-2 text-xs whitespace-nowrap text-muted backdrop-blur"
        >
          <span className="flex items-center gap-1.5">
            <Move size={14} /> Drag to look around
          </span>
          <span className="flex items-center gap-1.5">
            <ZoomIn size={14} /> Pinch or scroll to zoom
          </span>
        </div>
      )}

      {composing && <ThoughtComposer onClose={() => setComposing(false)} onPublished={onPublished} />}
    </div>
  );
}
