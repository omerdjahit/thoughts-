"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { rootTopics } from "@/lib/content";
import { topicStyle } from "@/lib/topic-style";
import { allBubbles, bubbleTopicId, useBubbles } from "@/store/bubbles";
import { useContent } from "@/store/content";
import { BubbleCard } from "@/components/bubbles/BubbleBits";

/**
 * /bubbles: community bubbles. Anyone can start one for their club, class, team or
 * group of friends; it appears on the map inside its territory and members post in it.
 */
export default function BubblesPage() {
  const local = useBubbles((s) => s.local);
  const remote = useBubbles((s) => s.remote);
  const followed = useContent((s) => s.followedTopics);
  const bubbles = allBubbles({ local, remote });
  const mine = bubbles.filter((b) => followed[bubbleTopicId(b.id)]);
  const others = bubbles.filter((b) => !followed[bubbleTopicId(b.id)]);
  const [creating, setCreating] = useState(false);

  return (
    <div className="no-scrollbar pb-dock overflow-y-auto px-5 under-header pb-16 md:px-8">
      <div className="mx-auto max-w-2xl space-y-10">
        <section className="profile-card relative overflow-hidden rounded-3xl border border-ink-line p-6 sm:p-8">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-lavender uppercase">
            <Sparkles size={14} aria-hidden /> Community bubbles
          </p>
          <h1 className="mt-2 text-3xl leading-tight font-bold">Create your own bubble.</h1>
          <p className="mt-2 max-w-lg text-muted">
            A space on the map for your running club, book club, class, team or group chat. Invite people with a link, and
            argue about ideas together. No follower counts, just the conversation.
          </p>
          {!creating && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="mt-5 rounded-full bg-lavender-deep px-5 py-3 font-semibold shadow-[0_0_30px_-8px_#a78bfa]"
            >
              Create a bubble
            </button>
          )}
          {creating && <CreateBubble onCancel={() => setCreating(false)} />}
        </section>

        {mine.length > 0 && (
          <section aria-labelledby="your-bubbles">
            <h2 id="your-bubbles" className="text-lg font-bold">
              Your bubbles
            </h2>
            <ul className="mt-3 space-y-3">
              {mine.map((b) => (
                <BubbleCard key={b.id} bubble={b} />
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="all-bubbles">
          <h2 id="all-bubbles" className="text-lg font-bold">
            {mine.length ? "More bubbles" : "Bubbles"}
          </h2>
          {others.length ? (
            <ul className="mt-3 space-y-3">
              {others.map((b) => (
                <BubbleCard key={b.id} bubble={b} />
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-muted">
              {bubbles.length ? "You've joined every bubble so far." : "No bubbles yet. Be the first to start one."}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function CreateBubble({ onCancel }: { onCancel: () => void }) {
  const create = useBubbles((s) => s.create);
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [anchor, setAnchor] = useState(rootTopics[0]?.id ?? "");
  const input =
    "w-full rounded-xl border border-ink-line bg-ink/60 px-4 py-2.5 text-base outline-none placeholder:text-faint focus:border-lavender";
  return (
    <form
      className="mt-5 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const id = create({ name, description, anchorTopic: anchor });
        if (id) router.push(`/bubble#${encodeURIComponent(id)}`);
      }}
    >
      <label className="block">
        <span className="mb-1 block text-xs text-faint">Name</span>
        <input className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. Hackney Run Club" autoFocus required />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs text-faint">What&rsquo;s it about? (optional)</span>
        <input
          className={input}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={200}
          placeholder="Sunday long runs, race chat and kit debates"
        />
      </label>
      <fieldset>
        <legend className="mb-2 text-xs text-faint">Where it sits on the map</legend>
        <div className="flex flex-wrap gap-2">
          {rootTopics.map((t) => {
            const color = topicStyle(t.id).color;
            const on = anchor === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={on}
                onClick={() => setAnchor(t.id)}
                className="rounded-full border px-3 py-1.5 text-sm transition-colors"
                style={{
                  borderColor: on ? color : "var(--color-ink-line)",
                  background: on ? `color-mix(in oklab, ${color} 22%, transparent)` : "transparent",
                }}
              >
                {t.name}
              </button>
            );
          })}
        </div>
      </fieldset>
      <div className="flex gap-3 pt-2">
        <button type="submit" className="flex-1 rounded-full bg-lavender-deep py-3 font-semibold">
          Create bubble
        </button>
        <button type="button" onClick={onCancel} className="rounded-full border border-ink-line px-5 py-3 font-semibold text-muted">
          Cancel
        </button>
      </div>
    </form>
  );
}
