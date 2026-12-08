"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, Search, Sparkles, X } from "lucide-react";
import { SEED, rootOf, topicsById } from "@/lib/content";
import { sound } from "@/lib/sound";
import { suggestTopics, topicIdsFor } from "@/lib/suggest-topics";
import { topicStyle } from "@/lib/topic-style";
import { TYPE_LABEL, type Contribution, type ContributionType, type Topic } from "@/lib/types";
import { useContent } from "@/store/content";
import { draftFor, saveDraft } from "@/store/social";
import { QuoteEmbed } from "../QuoteEmbed";

const TYPES: ContributionType[] = ["question", "perspective", "idea"];
const PLACEHOLDER: Record<ContributionType, string> = {
  question: "Ask something worth thinking about…",
  perspective: "Share how you see it…",
  idea: "What if…",
};
const MAX = 280;

/**
 * Share a thought in three steps: write it, connect it to topics, publish it
 * into the living map. Lives on Explore as a utility, not a fourth tab.
 */
export function ThoughtComposer({
  onClose,
  onPublished,
  quote,
}: {
  onClose: () => void;
  onPublished: (id: string) => void;
  /** quoting another thought: it shows under the text box and is linked from the new thought */
  quote?: Contribution;
}) {
  const addThought = useContent((s) => s.addThought);
  const draftKey = quote ? `quote:${quote.id}` : "compose";
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [type, setType] = useState<ContributionType>(quote ? "perspective" : "question");
  const [body, setBodyRaw] = useState(() => draftFor(draftKey));
  const setBody = (text: string) => {
    setBodyRaw(text);
    saveDraft(draftKey, text);
  };
  // A quote starts in the same topics as the thought it quotes.
  const [chosen, setChosen] = useState<Topic[]>(() =>
    quote ? [topicsById.get(quote.topicIds.find((id) => !id.startsWith("bubble:")) ?? "")].filter((t): t is Topic => !!t) : [],
  );
  const [query, setQuery] = useState("");
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textarea.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const suggestions = useMemo(() => suggestTopics(body, 4), [body]);
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return SEED.topics.filter((t) => t.name.toLowerCase().includes(q) && !chosen.some((c) => c.id === t.id)).slice(0, 6);
  }, [query, chosen]);

  const goConnect = () => {
    if (!body.trim()) return;
    // Pre-select the best guesses; the user confirms, removes or adds.
    if (!chosen.length) setChosen(suggestions.slice(0, 2));
    setStep(2);
  };

  const toggle = (t: Topic) =>
    setChosen((c) => (c.some((x) => x.id === t.id) ? c.filter((x) => x.id !== t.id) : [...c, t]));

  const publish = () => {
    if (!chosen.length) return;
    const id = addThought({ type, body, topicIds: topicIdsFor(chosen), quoteId: quote?.id });
    if (!id) return; // needs an account first, or a posting filter said no: the draft stays
    saveDraft(draftKey, "");
    setPublishedId(id);
    setStep(3);
    sound.unlock();
    sound.publish();
  };

  const primary = chosen[0];
  const color = topicStyle(primary ? rootOf(primary.id)?.id : null).color;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share a thought"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/70 backdrop-blur-sm md:items-center"
      onClick={onClose}
    >
      <div
        className="thought-bubble relative w-full max-w-lg p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-6"
        style={{ "--topic": step === 3 ? color : "#A78BFA" } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <p className="text-lg font-bold">
            {step === 1 ? (quote ? "Quote this thought" : "Share a thought") : step === 2 ? "Connect topics" : "Your thought is live"}
          </p>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-muted hover:bg-white/8 hover:text-white">
            <X size={18} />
          </button>
        </div>

        {step === 1 && (
          <>
            <div role="radiogroup" aria-label="Type" className="mt-4 flex gap-2">
              {TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={type === t}
                  onClick={() => setType(t)}
                  className={`flex-1 rounded-full border py-1.5 text-sm transition-colors ${
                    type === t ? "border-lavender bg-lavender-deep/70 text-white" : "border-ink-line text-muted hover:text-white"
                  }`}
                >
                  {TYPE_LABEL[t]}
                </button>
              ))}
            </div>
            <textarea
              ref={textarea}
              value={body}
              maxLength={MAX}
              onChange={(e) => setBody(e.target.value)}
              placeholder={PLACEHOLDER[type]}
              rows={4}
              className="mt-4 w-full resize-none rounded-2xl border border-ink-line bg-ink/60 p-4 text-lg leading-snug outline-none placeholder:text-faint focus:border-lavender"
            />
            {quote && <QuoteEmbed id={quote.id} className="mt-3" />}
            <div className="mt-2 flex items-center justify-between text-xs text-faint">
              <span>
                {suggestions.length > 0 && (
                  <>
                    <Sparkles size={12} className="mr-1 inline" aria-hidden />
                    Sounds like {suggestions.slice(0, 2).map((s) => s.name).join(", ")}
                  </>
                )}
              </span>
              <span>
                {body.length}/{MAX}
              </span>
            </div>
            <button
              type="button"
              disabled={!body.trim()}
              onClick={goConnect}
              className="mt-4 w-full rounded-full bg-lavender-deep py-3 font-semibold transition-opacity disabled:opacity-40"
            >
              Continue
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <p className="mt-3 rounded-2xl bg-white/5 p-4 leading-snug">{body}</p>
            <p className="mt-4 mb-2 text-xs font-semibold tracking-widest text-faint uppercase">Topics</p>
            <div className="flex flex-wrap gap-2">
              {[...chosen, ...suggestions.filter((s) => !chosen.some((c) => c.id === s.id))].map((t) => {
                const on = chosen.some((c) => c.id === t.id);
                const root = rootOf(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(t)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${on ? "text-white" : "text-muted"}`}
                    style={{
                      borderColor: topicStyle(root?.id).color,
                      background: on ? `color-mix(in oklab, ${topicStyle(root?.id).color} 30%, transparent)` : "transparent",
                    }}
                  >
                    {on ? <Check size={14} aria-hidden /> : <Plus size={14} aria-hidden />}
                    {t.name}
                    {root && root.id !== t.id && <span className="text-xs opacity-60">· {root.name}</span>}
                  </button>
                );
              })}
            </div>
            <div className="relative mt-3">
              <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-faint" aria-hidden />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Add another topic"
                className="w-full rounded-full border border-ink-line bg-ink/60 py-2 pr-3 pl-9 text-sm outline-none placeholder:text-faint focus:border-lavender"
              />
              {searchResults.length > 0 && (
                <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-2xl border border-ink-line bg-ink-raised">
                  {searchResults.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => {
                          toggle(t);
                          setQuery("");
                        }}
                        className="w-full px-4 py-2 text-left text-sm hover:bg-white/5"
                      >
                        {t.name}
                        {rootOf(t.id)?.id !== t.id && <span className="text-faint"> · {rootOf(t.id)?.name}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setStep(1)} className="rounded-full border border-ink-line px-5 py-3 text-sm text-muted hover:text-white">
                Back
              </button>
              <button
                type="button"
                disabled={!chosen.length}
                onClick={publish}
                className="flex-1 rounded-full bg-lavender-deep py-3 font-semibold transition-opacity disabled:opacity-40"
              >
                Publish thought
              </button>
            </div>
          </>
        )}

        {step === 3 && publishedId && (
          <>
            <p className="mt-4 text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              {chosen.map((c) => c.name).join(" · ")} / {TYPE_LABEL[type]}
            </p>
            <p className="mt-2 text-xl leading-snug font-bold">{body}</p>
            <button
              type="button"
              onClick={() => onPublished(publishedId)}
              className="mt-6 w-full rounded-full bg-lavender-deep py-3 font-semibold"
            >
              View in Explore
            </button>
          </>
        )}
      </div>
    </div>
  );
}
