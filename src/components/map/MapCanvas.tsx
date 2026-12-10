"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SEED, voteTotals } from "@/lib/content";
import { computeHeat } from "@/lib/heat";
import { useContent } from "@/store/content";
import { useMapShape } from "@/store/map-shape";
import { useBubbles } from "@/store/bubbles";
import { useUi, type MapMode } from "@/store/ui";
import { buildGraph } from "./engine/graph";
import type { MapEngine } from "./engine/MapEngine";

/** The last breadcrumb jump the map acted on (kept across remounts, so a tab switch doesn't replay it). */
let handledJump = 0;

/**
 * Mounts the WebGL map and keeps it in sync with the shared stores:
 * the graph (mode + follows), each map's camera, and the open conversation.
 */
export function MapCanvas({ mode, panel }: { mode: MapMode; panel: "none" | "peek" | "thread" | "map" }) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<MapEngine | null>(null);
  // Bumped each time a new engine finishes starting. Next keeps this page alive (hidden) when
  // you switch tabs, so state survives while the engine is torn down and rebuilt; a plain
  // true/false "ready" would stay true and the new engine would never get its graph (blank map).
  const [ready, setReady] = useState(0);
  const shownMode = useRef<MapMode | null>(null);
  const shownFollows = useRef<Record<string, true> | null>(null);
  const shownShape = useRef<object | null>(null);
  const pendingFocus = useRef<string | null>(null);

  const contributions = useContent((s) => s.contributions);
  const followed = useContent((s) => s.followedTopics);
  const hidden = useMapShape((s) => s.hidden);
  const favourites = useMapShape((s) => s.favourites);
  const selectedId = useUi((s) => s.selectedId);
  // Community bubbles join the topic tree at runtime; rebuild when they change.
  const bubblesVersion = useBubbles((s) => s.version);

  // Hot zones: read by the engine, recomputed (in the browser, since it depends on the time)
  // when thoughts, replies or votes change.
  const myVotes = useContent((s) => s.myVotes);
  const otherVotes = useContent((s) => s.otherVotes);
  const heatRef = useRef<Map<string, number>>(new Map());

  const graph = useMemo(
    () =>
      buildGraph({ mode, topics: SEED.topics, topicLinks: SEED.topicLinks, contributions, followed, hidden, favourites }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, contributions, followed, hidden, favourites, bubblesVersion],
  );

  // Create the engine once per mount; save the camera when leaving the tab.
  useEffect(() => {
    let cancelled = false;
    let instance: MapEngine | null = null;
    (async () => {
      const { MapEngine } = await import("./engine/MapEngine");
      if (cancelled || !host.current) return;
      // Bubble text must use the real app font, which next/font registers under a generated name.
      await document.fonts.ready;
      if (cancelled || !host.current) return;
      const sans = getComputedStyle(document.body).fontFamily;
      const probe = document.createElement("span");
      probe.style.fontFamily = "var(--font-serif)";
      document.body.appendChild(probe);
      const serif = getComputedStyle(probe).fontFamily || "Georgia, serif";
      probe.remove();
      // A newly picked font may not be downloaded yet: wait for it before drawing text.
      await Promise.all([document.fonts.load(`600 20px ${sans}`), document.fonts.load(`400 20px ${serif}`)]).catch(() => {});
      if (cancelled || !host.current) return;
      instance = new MapEngine(
        host.current,
        {
          onSelect: (id) => useUi.getState().setSelectedId(id),
          onInteract: () => useUi.getState().setMapHintSeen(),
          onTrail: (id) => useUi.getState().setTrail(id),
          onMenu: (id, x, y) => useMapShape.getState().setMenu({ id, x, y }),
          // Clear view: a tap brings the controls back. On open space that's all it does.
          onTap: (empty) => {
            const ui = useUi.getState();
            if (!ui.clearView) return false;
            ui.setClearView(false);
            return empty;
          },
        },
        {
          fonts: { sans, serif },
          votes: (id) => {
            const s = useContent.getState();
            return voteTotals(s.contributions.find((c) => c.id === id), s.myVotes[id], s.otherVotes[id]);
          },
          heat: (id) => heatRef.current.get(id) ?? 0,
        },
      );
      engine.current = instance;
      await instance.init();
      if (cancelled) return;
      setReady((n) => n + 1);
    })();
    return () => {
      cancelled = true;
      const m = shownMode.current;
      if (instance && m) {
        // Remember where you were, including which levels were open, for when you come back.
        useUi.getState().setCamera(m, instance.getCamera());
        useUi.getState().setExpanded(m, instance.getExpanded());
      }
      instance?.destroy();
      engine.current = null;
      shownMode.current = null;
    };
  }, []);

  // Swap the graph when the mode or follows change, keeping each map's own camera.
  useEffect(() => {
    const e = engine.current;
    if (!ready || !e) return;
    const ui = useUi.getState();
    const prev = shownMode.current;
    let camera = ui.cameras[mode] ?? null;
    if (prev && prev !== mode) ui.setCamera(prev, e.getCamera());
    const shape = [hidden, favourites];
    const sameShape =
      !!shownShape.current && (shownShape.current as unknown[])[0] === hidden && (shownShape.current as unknown[])[1] === favourites;
    if (prev === mode && shownFollows.current === followed && sameShape) {
      // Same map, new thoughts or replies: add them in place without redrawing everything.
      e.mergeGraph(graph);
    } else {
      let expanded = ui.expanded[mode] ?? [];
      if (prev && prev !== mode) ui.setExpanded(prev, e.getExpanded());
      if (prev === mode) {
        camera = e.getCamera(); // same map, new follows: stay put
        expanded = e.getExpanded();
      }
      const savedTrail = ui.trail;
      e.setGraph(graph, camera, expanded, prev === mode);
      if (!prev) e.restoreTrail(savedTrail);
    }
    shownMode.current = mode;
    shownFollows.current = followed;
    shownShape.current = shape;
    if (pendingFocus.current && e.has(pendingFocus.current)) {
      const id = pendingFocus.current;
      pendingFocus.current = null;
      requestAnimationFrame(() => e.focus(id));
    }
  }, [graph, mode, followed, hidden, favourites, ready]);

  // Votes resize bubbles live, without rebuilding the map.
  useEffect(() => {
    if (!ready) return;
    return useContent.subscribe((s, prev) => {
      if (s.myVotes !== prev.myVotes || s.otherVotes !== prev.otherVotes) engine.current?.refreshSizes();
    });
  }, [ready]);

  // Busy areas brighten (and quiet ones cool) as activity comes in.
  useEffect(() => {
    if (!ready) return;
    heatRef.current = computeHeat({ contributions, votes: (c) => voteTotals(c, myVotes[c.id], otherVotes[c.id]) });
    engine.current?.refreshHeat();
  }, [contributions, myVotes, otherVotes, ready]);

  // Focus mode: one calm topic at a time.
  const focus = useUi((s) => s.focus);
  useEffect(() => {
    if (ready) engine.current?.setFocus(focus);
  }, [focus, ready, graph]);

  // Reset-zoom button.
  const resetToken = useUi((s) => s.resetToken);
  useEffect(() => {
    if (ready && resetToken) engine.current?.resetView();
  }, [resetToken, ready]);

  // Breadcrumb taps.
  const jump = useUi((s) => s.jump);
  useEffect(() => {
    // Only new taps: coming back from another tab must not replay an old jump.
    if (!ready || jump.n <= handledJump) return;
    handledJump = jump.n;
    engine.current?.goLevel(jump.id);
  }, [jump, ready]);

  // Keep the engine's selection in step with the conversation panel.
  useEffect(() => {
    const e = engine.current;
    if (!ready || !e) return;
    const inset = (e.constructor as typeof MapEngine).panelInsets(panel);
    e.setInsets(inset.right, inset.bottom);
    e.select(selectedId);
  }, [selectedId, panel, ready]);

  // Questions / Ideas / Perspectives filter.
  const typeFilter = useUi((s) => s.typeFilter);
  useEffect(() => {
    if (ready) engine.current?.setTypeFilter(typeFilter);
  }, [typeFilter, ready, graph]);

  // Deep links: /explore#<topic-or-thought-id> flies there (used by "Explore" buttons and shares),
  // and so does "show on map" from search.
  const goTo = useUi((s) => s.goTo);
  useEffect(() => {
    const e = engine.current;
    if (!ready || !goTo || !e) return;
    useUi.setState({ goTo: null }); // handled: don't fly here again when the map remounts
    if (e.has(goTo.id)) e.focus(goTo.id);
    else if (useUi.getState().mapMode === "yours") {
      // Not on Your Map (e.g. an unfollowed topic): show it on World Map instead.
      pendingFocus.current = goTo.id;
      useUi.getState().setMapMode("world");
    }
  }, [goTo, ready]);

  useEffect(() => {
    if (!ready) return;
    const go = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const e = engine.current;
      if (!id || !e) return;
      if (e.has(id)) e.focus(id);
      else if (useUi.getState().mapMode === "yours") {
        // Not on Your Map (e.g. an unfollowed topic): show it on World Map instead.
        pendingFocus.current = id;
        useUi.getState().setMapMode("world");
      }
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [ready]);

  return (
    <div
      ref={host}
      tabIndex={0}
      role="application"
      aria-busy={!ready}
      data-map-loading={ready ? undefined : ""}
      aria-roledescription="map"
      aria-label={`${mode === "world" ? "World Map" : "Your Map"}. Drag or use arrow keys to move, pinch, scroll or plus and minus to zoom. Switch to list view for a screen-reader friendly version.`}
      onKeyDown={(e) => engine.current?.key(e.nativeEvent)}
      // Runs up behind the see-through top bar (the page clips everything else at its own top).
      className="absolute inset-x-0 bottom-0 top-[calc(-1*var(--header-h,0px))] outline-none"
    />
  );
}
