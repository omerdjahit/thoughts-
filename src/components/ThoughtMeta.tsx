import { SHOW_SEED_LABEL, primaryTopic, rootOf } from "@/lib/content";
import { TYPE_LABEL, type Contribution } from "@/lib/types";
import { authorLabel } from "@/store/content";

/** "LIFE / QUESTION" eyebrow (plus a seed label, if switched on). */
export function ThoughtMeta({ thought }: { thought: Contribution }) {
  const topic = primaryTopic(thought);
  const root = topic ? rootOf(topic.id) : undefined;
  const label = topic && root && topic.id !== root.id ? `${root.name} · ${topic.name}` : (root?.name ?? "");
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
      <span>
        {label} / {TYPE_LABEL[thought.type]}
      </span>
      {(thought.authorId || thought.authorName === "You") && (
        <span className="font-medium tracking-normal text-faint normal-case">by {authorLabel(thought)}</span>
      )}
      {thought.editedAt && <span className="font-medium tracking-normal text-faint normal-case">· edited</span>}
      {thought.bubbleId && <span className="font-medium tracking-normal text-faint normal-case">· bubble</span>}
      {SHOW_SEED_LABEL && thought.isSeed && (
        <span className="rounded-full bg-white/8 px-2 py-0.5 text-[10px] tracking-wider text-faint normal-case">
          Starter thought
        </span>
      )}
    </p>
  );
}
