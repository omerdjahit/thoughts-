"use client";

import { MapToggle } from "@/components/explore/MapToggle";
import { WorldList } from "@/components/explore/WorldList";
import { YourList } from "@/components/explore/YourList";
import { useUi } from "@/store/ui";

export default function ExplorePage() {
  const mode = useUi((s) => s.mapMode);
  return (
    <div className="flex h-full flex-col">
      <div className="flex justify-center px-4 pb-3">
        <MapToggle />
      </div>
      {/* The interactive map canvas replaces this list in slice 2; the list stays as the accessible alternative. */}
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-10 md:px-8">
        <p className="mx-auto mb-6 max-w-2xl text-center text-xs text-faint">
          List view. The interactive, zoomable map is the next build step.
        </p>
        <div className="mx-auto max-w-7xl">{mode === "world" ? <WorldList /> : <YourList />}</div>
      </div>
    </div>
  );
}
