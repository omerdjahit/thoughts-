"use client";

import { useEffect, useState } from "react";
import { Send, ThumbsDown, ThumbsUp } from "lucide-react";
import { primaryTopic, rootOf } from "@/lib/content";
import { TYPE_TONE } from "@/lib/type-style";
import { TYPE_LABEL, canVote, type Contribution } from "@/lib/types";
import { useContent } from "@/store/content";
import { useFeedState } from "@/store/feed";
import { TakeMeButton } from "./TakeMeButton";
import { VoteResult } from "./VoteResult";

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
  const topic = primaryTopic(first);
  const root = topic ? rootOf(topic.id) : undefined;
  const tone = TYPE_TONE[first.type];
  const voteable = canVote(last.type);

  const done = () => {
    setState("sent");
    setTimeout(() => setState("leaving"), 900);
    setTimeout(() => markAnswered(itemKey), 1650);
  };
  const pick = (v: 1 | -1) => {
    if (useContent.getState().myVotes[last.id] !== v && !vote(last.id, v)) return;
    setResult(v);
  };
  useEffect(() => {
    if (undo?.key === itemKey) setResult(0); // eslint-disable-line react-hooks/set-state-in-effect
  }, [undo, itemKey]);
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !addReply(last.id, draft)) return;
    done();
  };

  if (result) return <VoteResult target={last} side={result} onNext={() => markAnswered(itemKey)} />;

  return (
    <div className="flex h-full snap-start snap-always overflow-y-auto px-4 py-3 sm:px-8">
      <div className="m-auto flex w-full max-w-md flex-col items-center gap-4 lg:max-w-3xl">
        <div className={`w-full ${state === "idle" ? "card-float" : ""}`}>
          <article
            data-state={state}
            className="feed-card flex w-full flex-col gap-4 p-6 sm:p-8 lg:p-10"
            style={{ "--tone": tone } as React.CSSProperties}
          >
            <p className="text-[11px] font-semibold tracking-[0.14em] text-faint uppercase">
              A conversation{root ? ` · ${root.name}` : ""}
            </p>

            <ol className="space-y-0">
              {chain.map((m, i) => (
                <li key={m.id} className="relative pl-6">
                  <span
                    aria-hidden
                    className="absolute top-2 left-0 size-2 rounded-full"
                    style={{ background: TYPE_TONE[m.type] }}
                  />
                  {i < chain.length - 1 && <span aria-hidden className="absolute top-4 bottom-0 left-[3px] w-px bg-white/15" />}
                  <div className="pb-4">
                    <p className="text-xs text-faint">
                      {m.authorName ?? "Anonymous"} · {TYPE_LABEL[m.type]}
                      {m.stance ? ` · ${m.stance === 1 ? "agrees" : "disagrees"}` : ""}
                    </p>
                    <p className={i === chain.length - 1 ? "text-lg leading-snug font-semibold" : "text-[15px] leading-snug text-white/80"}>
                      {m.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            {voteable && (
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={state !== "idle"}
                  onClick={() => pick(-1)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full border border-disagree/40 py-2 text-sm font-semibold text-disagree transition-colors hover:bg-disagree/10 disabled:opacity-40"
                >
                  <ThumbsDown size={16} aria-hidden /> Disagree
                </button>
                <button
                  type="button"
                  disabled={state !== "idle"}
                  onClick={() => pick(1)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full border border-agree/40 py-2 text-sm font-semibold text-agree transition-colors hover:bg-agree/10 disabled:opacity-40"
                >
                  <ThumbsUp size={16} aria-hidden /> Agree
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
                rows={2}
                maxLength={500}
                placeholder="Or add your own input…"
                className="tone-focus min-h-14 flex-1 resize-none rounded-2xl border border-white/10 bg-black/40 px-4 py-2.5 text-base text-white placeholder:text-white/40 focus-visible:outline-none"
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
          </article>
        </div>
        <TakeMeButton thoughtId={first.id} />
      </div>
    </div>
  );
}
