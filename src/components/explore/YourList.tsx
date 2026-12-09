"use client";

import { rootTopics, subtopicsOf } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { useContent } from "@/store/content";
import { coveredBy, touches } from "@/lib/follows";
import { ThoughtActions } from "../ThoughtActions";
import { useState } from "react";
import { AnswerSheet } from "../AnswerSheet";
import { TYPE_LABEL, type Contribution } from "@/lib/types";

/**
 * List view of Your Map: followed topics with real thoughts already attached,
 * so there is something to read immediately. With no follows, shows a diverse starter mix.
 */
export function YourList() {
  const followed = useContent((s) => s.followedTopics);
  const contributions = useContent((s) => s.contributions);
  const followedRoots = rootTopics.filter((t) => touches(followed, t.id));
  const personal = followedRoots.length > 0;
  const roots = personal ? followedRoots : rootTopics;
  const [open, setOpen] = useState<Contribution | null>(null);

  return (
    <div className="space-y-10">
      {!personal && (
        <p className="text-muted">
          You&apos;re not following any topics yet, so here&apos;s a little of everything. Follow topics on World Map to
          shape this map.
        </p>
      )}
      {roots.map((t) => {
        const style = topicStyle(t.id);
        const subs = subtopicsOf(t.id);
        // A few thoughts from each branch (including deeper sub-branches), so the
        // map opens full of real things to read.
        const seen = new Set<string>();
        const cards = subs
          .flatMap((s) =>
            contributions
              .filter(
                (c) =>
                  !c.parentId &&
                  c.topicIds.includes(s.id) &&
                  !seen.has(c.id) &&
                  (!personal || c.topicIds.some((id) => coveredBy(followed, id))),
              )
              .slice(0, personal ? 2 : 1)
              .map((c) => (seen.add(c.id), { s, c })),
          )
          .slice(0, personal ? 9 : 2);
        return (
          <section key={t.id} id={t.id} className="scroll-mt-28" aria-labelledby={`${t.id}-yours`}>
            <h2 id={`${t.id}-yours`} className="mb-4 flex items-center gap-3 text-2xl font-bold">
              <span
                aria-hidden
                className="h-3 w-3 rounded-full"
                style={{ background: style.color, boxShadow: `0 0 12px ${style.color}` }}
              />
              {t.name}
            </h2>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {cards.map(({ s, c }) => (
                <article
                  key={c.id}
                  className="thought-bubble flex flex-col justify-between gap-4 p-5"
                  style={{ "--topic": style.color } as React.CSSProperties}
                >
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
                      {s.name} / {TYPE_LABEL[c.type]}
                    </p>
                    <p className="mt-2 font-serif text-lg leading-snug font-medium">{c.body}</p>
                  </div>
                  <ThoughtActions thought={c} compact onDiscuss={() => setOpen(c)} />
                </article>
              ))}
            </div>
          </section>
        );
      })}
      {open && <AnswerSheet thought={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
