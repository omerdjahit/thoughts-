"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { TYPE_TONE } from "@/lib/type-style";
import { TYPE_LABEL, canVote, type Contribution } from "@/lib/types";
import { useContent } from "@/store/content";
import { useFeedState } from "@/store/feed";
import { TakeMeButton } from "./TakeMeButton";
import { VoteResult } from "./VoteResult";
import { FeedSlot } from "./FeedSlot";
import { TiltCard } from "./TiltCard";
import { SwipeHint, sides, topicOf } from "./scene";
import { sound } from "@/lib/sound";

/**
 * A run of replies from a conversation. Read down the chain, then agree or disagree with
 * the latest reply, or add your own input.
 */
export function ChainCard({ itemKey, chain }: { itemKey: string; chain: Contribution[] }) {
  const vote = useContent((s) => s.vote);
  const addReply = useContent((s) => s.addReply);
  const markAnswered = useFeedState((s) => s.markAnswered);
  const [state, setState] = useState<"idle" | "sent" | "leaving">("idle");
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<1 | -1 | 0>(0);
  const undo = useFeedState((s) => s.undo);
  const last = chain[chain.length - 1];
  const first = chain[0];
  const { root, color } = topicOf(first);
  const tone = TYPE_TONE[first.type];
  const voteable = canVote(last.type);
  const words = sides(last.type);
  const learn = useFeedState((s) => s.learn);

  const done = () => {
    setState("sent");
    setTimeout(() => setState("leaving"), 900);
    setTimeout(() => markAnswered(itemKey), 1650);
  };
  const pick = (v: 1 | -1) => {
    if (useContent.getState().myVotes[last.id] !== v) {
      sound.unlock();
      if (!vote(last.id, v)) return;
      sound.knock(v === 1);
      learn(last, "vote");
    }
    setResult(v);
  };
  useEffect(() => {
    if (undo?.key === itemKey) setResult(0); // eslint-disable-line react-hooks/set-state-in-effect
  }, [undo, itemKey]);
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !addReply(last.id, draft)) return;
    learn(last, "reply");
    done();
  };

  if (result) return <VoteResult target={last} side={result} onNext={() => markAnswered(itemKey)} />;

  return (
    <FeedSlot>
      <div className="m-auto flex w-full max-w-md flex-col items-center gap-4 lg:max-w-3xl">
        <div data-state={state} className={`w-full ${state === "leaving" ? "scene-leaving" : ""}`}>
          <TiltCard type={last.type} tone={tone} aura={color} onThrow={voteable && state === "idle" ? pick : undefined} className="p-6 sm:p-8 lg:p-10">
          <div className="flex flex-col gap-4">
            <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-white/60 uppercase">
              <span className="size-2 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} aria-hidden />
              A conversation{root ? <span style={{ color }}>· {root.name}</span> : null}
            </p>

            <ol className="space-y-0">
              {chain.map((m, i) => (
                <li key={m.id} className="relative pl-6">
                  <span
                    aria-hidden
                    className="absolute top-1.5 left-0 size-2.5 rounded-full"
                    style={{ background: TYPE_TONE[m.type], boxShadow: `0 0 10px ${TYPE_TONE[m.type]}` }}
                  />
                  {i < chain.length - 1 && (
                    <span
                      aria-hidden
                      className="absolute top-5 bottom-1 left-[4.5px] w-px"
                      style={{ background: `linear-gradient(${TYPE_TONE[m.type]}, ${TYPE_TONE[chain[i + 1].type]})`, opacity: 0.5 }}
                    />
                  )}
                  <div className="pb-4">
                    <p className="text-xs text-faint">
                      {m.authorName ?? "Anonymous"} · {TYPE_LABEL[m.type]}
                      {m.stance ? ` · ${m.stance === 1 ? "agrees" : "disagrees"}` : ""}
                    </p>
                    <p className={i === chain.length - 1 ? "text-xl leading-snug font-semibold text-balance" : "text-[15px] leading-snug text-white/75"}>
                      {m.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            {voteable && <p className="-mb-1 text-sm text-white/70">What do you make of the last reply?</p>}
            {voteable && (
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={state !== "idle"}
                  onClick={() => pick(-1)}
                  className="vote-btn"
                  style={{ "--v": "var(--color-disagree)" } as React.CSSProperties}
                >
                  <words.NoIcon size={16} aria-hidden /> {words.no}
                </button>
                <button
                  type="button"
                  disabled={state !== "idle"}
                  onClick={() => pick(1)}
                  className="vote-btn"
                  style={{ "--v": "var(--color-agree)" } as React.CSSProperties}
                >
                  <words.YesIcon size={16} aria-hidden /> {words.yes}
                </button>
              </div>
            )}

            <form onSubmit={send} className="flex items-end gap-2">
              <label htmlFor={`chain-${itemKey}`} className="sr-only">
                Add your own input
              </label>
              <textarea
                id={`chain-${itemKey}`}
                value={draft}
                disabled={state !== "idle"}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) send(e);
                }}
                rows={1}
                maxLength={500}
                placeholder="Or add your own thoughts…"
                className="tone-focus min-h-12 flex-1 resize-none rounded-3xl border border-white/10 bg-white/5 px-5 py-3 text-base text-white placeholder:text-white/40 focus-visible:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim() || state !== "idle"}
                aria-label="Post your input"
                className="tone-send mb-1 flex size-11 shrink-0 items-center justify-center rounded-full transition-opacity disabled:opacity-35"
              >
                <Send size={18} />
              </button>
            </form>
            {state !== "idle" && <p className="text-sm text-muted">Added to the conversation.</p>}
          </div>
          </TiltCard>
        </div>
        <TakeMeButton thoughtId={first.id} />
        <SwipeHint />
      </div>
    </FeedSlot>
  );
}
