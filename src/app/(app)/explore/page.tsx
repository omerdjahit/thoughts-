"use client";

import { List, Map as MapIcon, Move, ZoomIn } from "lucide-react";
import { MapToggle } from "@/components/explore/MapToggle";
import { WorldList } from "@/components/explore/WorldList";
import { YourList } from "@/components/explore/YourList";
import { MapCanvas } from "@/components/map/MapCanvas";
import { ThoughtPanel } from "@/components/map/ThoughtPanel";
import { useUi } from "@/store/ui";

export default function ExplorePage() {
  const mode = useUi((s) => s.mapMode);
  const listView = useUi((s) => s.listView);
  const setListView = useUi((s) => s.setListView);
  const selectedId = useUi((s) => s.selectedId);
  const setSelectedId = useUi((s) => s.setSelectedId);
  const hintSeen = useUi((s) => s.mapHintSeen);

  return (
    <div className="relative h-full overflow-hidden">
      {listView ? (
        <div className="no-scrollbar h-full overflow-y-auto px-4 pt-16 pb-10 md:px-8">
          <div className="mx-auto max-w-7xl">{mode === "world" ? <WorldList /> : <YourList />}</div>
        </div>
      ) : (
        <>
          <MapCanvas mode={mode} panelOpen={!!selectedId} />
          {selectedId && (
            <ThoughtPanel selectedId={selectedId} onClose={() => setSelectedId(null)} onPick={setSelectedId} />
          )}
        </>
      )}

      {/* Overlays float above the full canvas; the map is never split. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center px-4 pt-1">
        <div className="pointer-events-auto w-full max-w-sm">
          <MapToggle />
        </div>
      </div>

      <button
        type="button"
        onClick={() => setListView(!listView)}
        className={`absolute left-4 z-10 flex items-center gap-2 rounded-full border border-ink-line bg-ink/80 px-3 py-1.5 text-xs text-muted backdrop-blur hover:text-white ${
          selectedId && !listView ? "hidden md:flex md:bottom-4" : "bottom-4"
        }`}
      >
        {listView ? <MapIcon size={14} aria-hidden /> : <List size={14} aria-hidden />}
        {listView ? "Map view" : "List view"}
      </button>

      {!listView && !hintSeen && !selectedId && (
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-16 left-1/2 z-10 flex -translate-x-1/2 items-center gap-4 rounded-full border border-white/10 bg-ink/70 px-4 py-2 text-xs whitespace-nowrap text-muted backdrop-blur animate-pulse md:bottom-5"
        >
          <span className="flex items-center gap-1.5">
            <Move size={14} /> Drag to explore
          </span>
          <span className="flex items-center gap-1.5">
            <ZoomIn size={14} /> Pinch or scroll to zoom
          </span>
        </div>
      )}
    </div>
  );
}
