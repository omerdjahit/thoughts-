"use client";

import { rootTopics, subtopicsOf } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { useContent } from "@/store/content";
import { useUi } from "@/store/ui";
import { FollowButton } from "../FollowButton";

/** List view of the World Map: every territory and its subtopics. */
export function WorldList() {
  const setTrail = useUi((s) => s.setTrail);
  const contributions = useContent((s) => s.contributions);
  const countFor = (topicId: string) => contributions.filter((c) => !c.parentId && c.topicIds.includes(topicId)).length;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {rootTopics.map((t) => {
        const style = topicStyle(t.id);
        const n = countFor(t.id);
        return (
          <section
            key={t.id}
            id={t.id}
            aria-labelledby={`${t.id}-title`}
            className="thought-bubble scroll-mt-28 p-5"
            style={{ "--topic": style.color } as React.CSSProperties}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id={`${t.id}-title`} className="text-xl font-bold">
                <button type="button" onClick={() => setTrail(t.id)} className="text-left hover:underline">
                  {t.name}
                </button>
              </h2>
              <FollowButton topicId={t.id} name={t.name} />
            </div>
            <p className="mt-1 text-sm text-muted">
              {n} {n === 1 ? "thought" : "thoughts"}
            </p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {subtopicsOf(t.id).map((s) => (
                <li key={s.id} id={s.id} className="scroll-mt-28">
                  <button
                    type="button"
                    onClick={() => setTrail(s.id)}
                    className="inline-block rounded-full border px-3 py-1 text-sm transition-colors hover:bg-white/5"
                    style={{
                      borderColor: `color-mix(in oklab, ${style.color} 50%, transparent)`,
                    }}
                  >
                    {s.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
