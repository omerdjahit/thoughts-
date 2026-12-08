"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, X } from "lucide-react";
import * as backend from "@/lib/backend";
import { EDIT_WINDOW_MS, useContent } from "@/store/content";
import { useAccount } from "@/store/account";
import { useNotice } from "@/store/notice";
import { useSheet } from "@/store/sheet";
import { authorKey, useSocial } from "@/store/social";
import { ThoughtComposer } from "./explore/ThoughtComposer";

const REASONS = [
  "Hateful or abusive",
  "Harassing someone",
  "Spam or advertising",
  "Misleading or false",
  "Sexual or graphic",
  "Something else",
];

const signedIn = () => useAccount.getState().status === "signed-in";

/** The action sheets opened from a thought's ⋯ menu. Mounted once by the app shell. */
export function ThoughtSheets() {
  const kind = useSheet((s) => s.kind);
  const id = useSheet((s) => s.id);
  const close = useSheet((s) => s.close);
  const thought = useContent((s) => (id ? s.contributions.find((c) => c.id === id) : undefined));
  const router = useRouter();

  useEffect(() => {
    if (!kind) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [kind, close]);

  if (!kind || !thought) return null;

  if (kind === "quote")
    return (
      <ThoughtComposer
        quote={thought}
        onClose={close}
        onPublished={(newId) => {
          close();
          router.push(`/explore#${encodeURIComponent(newId)}`);
        }}
      />
    );

  const name = thought.authorName ?? "this person";
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Thought options"
      className="fixed inset-0 z-[65] flex items-end justify-center bg-ink/75 backdrop-blur-sm md:items-center"
      onClick={close}
    >
      <div
        className="thought-bubble relative w-full max-w-md p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-6"
        style={{ "--topic": "#A78BFA" } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={close} aria-label="Close" className="absolute top-4 right-4 rounded-full p-1.5 text-muted hover:bg-white/8 hover:text-white">
          <X size={18} />
        </button>
        {kind === "edit" && <EditSheet id={thought.id} body={thought.body} createdAt={thought.createdAt} onDone={close} />}
        {kind === "delete" && (
          <Confirm
            title="Delete this?"
            body="It disappears for everyone. If people have replied, their replies stay and yours shows as deleted."
            action="Delete"
            danger
            onConfirm={() => {
              useContent.getState().deleteContribution(thought.id);
              useNotice.getState().show("Deleted.");
              close();
            }}
            onCancel={close}
          />
        )}
        {kind === "report" && <ReportSheet id={thought.id} onDone={close} />}
        {kind === "mute" && (
          <Confirm
            title={`Mute ${name}?`}
            body="You won't see their thoughts or replies anywhere. They won't know. You can unmute them in Settings."
            action="Mute"
            onConfirm={() => {
              useSocial.getState().mute(authorKey(thought), name);
              useNotice.getState().show(`Muted ${name}.`);
              close();
            }}
            onCancel={close}
          />
        )}
        {kind === "block" && (
          <Confirm
            title={`Block ${name}?`}
            body="You won't see anything they post, and they won't be able to reply to your thoughts. You can unblock them in Settings."
            action="Block"
            danger
            onConfirm={() => {
              useSocial.getState().block(authorKey(thought), name);
              if (signedIn() && thought.authorId) backend.putBlock(thought.authorId, true).catch(() => {});
              useNotice.getState().show(`Blocked ${name}.`);
              close();
            }}
            onCancel={close}
          />
        )}
        {kind === "collect" && <CollectSheet id={thought.id} onDone={close} />}
      </div>
    </div>
  );
}

function Confirm({
  title,
  body,
  action,
  danger,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  action: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      <p className="pr-8 text-xl font-bold">{title}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
      <div className="mt-6 flex gap-3">
        <button
          type="button"
          onClick={onConfirm}
          autoFocus
          className={`flex-1 rounded-full py-3 font-semibold ${danger ? "bg-disagree/90 text-ink" : "bg-lavender-deep"}`}
        >
          {action}
        </button>
        <button type="button" onClick={onCancel} className="flex-1 rounded-full border border-ink-line py-3 font-semibold text-muted">
          Cancel
        </button>
      </div>
    </>
  );
}

function EditSheet({ id, body, createdAt, onDone }: { id: string; body: string; createdAt?: string; onDone: () => void }) {
  const [text, setText] = useState(body);
  const [left] = useState(() => Math.max(0, Math.ceil((Date.parse(createdAt ?? "0") + EDIT_WINDOW_MS - Date.now()) / 60_000)));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (useContent.getState().editContribution(id, text)) {
          useNotice.getState().show("Edited.");
          onDone();
        }
      }}
    >
      <p className="text-xl font-bold">Edit</p>
      <p className="mt-1 text-sm text-muted">
        You can edit for {left} more {left === 1 ? "minute" : "minutes"}. It will show as edited.
      </p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        maxLength={500}
        autoFocus
        className="mt-4 w-full resize-none rounded-2xl border border-ink-line bg-ink/60 p-4 text-base outline-none focus:border-lavender"
      />
      <button type="submit" disabled={!text.trim()} className="mt-3 w-full rounded-full bg-lavender-deep py-3 font-semibold disabled:opacity-40">
        Save
      </button>
    </form>
  );
}

function ReportSheet({ id, onDone }: { id: string; onDone: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!reason) return;
        const full = note.trim() ? `${reason}: ${note.trim()}`.slice(0, 200) : reason;
        useSocial.getState().report(id, full);
        if (signedIn()) backend.report(id, full).catch(() => {});
        useNotice.getState().show("Thanks for reporting. It's hidden for you, and we'll take a look.");
        onDone();
      }}
    >
      <p className="pr-8 text-xl font-bold">Report</p>
      <p className="mt-1 text-sm text-muted">What&rsquo;s wrong with it? It will be hidden for you straight away.</p>
      <div role="radiogroup" className="mt-4 space-y-2">
        {REASONS.map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={reason === r}
            onClick={() => setReason(r)}
            className={`flex w-full items-center justify-between rounded-xl border px-4 py-2.5 text-left text-sm transition-colors ${
              reason === r ? "border-lavender bg-lavender/10" : "border-ink-line hover:bg-white/5"
            }`}
          >
            {r}
            {reason === r && <Check size={15} className="text-lavender" aria-hidden />}
          </button>
        ))}
      </div>
      {reason && (
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={150}
          placeholder="Anything else we should know? (optional)"
          className="mt-3 w-full rounded-xl border border-ink-line bg-ink/60 px-4 py-2.5 text-sm outline-none focus:border-lavender"
        />
      )}
      <button type="submit" disabled={!reason} className="mt-4 w-full rounded-full bg-disagree/90 py-3 font-semibold text-ink disabled:opacity-40">
        Send report
      </button>
    </form>
  );
}

function CollectSheet({ id, onDone }: { id: string; onDone: () => void }) {
  const collections = useSocial((s) => s.collections);
  const toggleIn = useSocial((s) => s.toggleInCollection);
  const add = useSocial((s) => s.addCollection);
  const isSaved = useContent((s) => !!s.saved[id]);
  const [name, setName] = useState("");

  // Putting something in a collection saves it too.
  const ensureSaved = () => {
    if (!useContent.getState().saved[id]) useContent.getState().toggleSave(id);
    return !!useContent.getState().saved[id];
  };

  return (
    <>
      <p className="pr-8 text-xl font-bold">Save to a collection</p>
      <p className="mt-1 text-sm text-muted">Group saved thoughts your way, like &ldquo;to think about&rdquo; or &ldquo;for the pub&rdquo;.</p>
      <ul className="mt-4 space-y-2">
        <li>
          <button
            type="button"
            onClick={() => useContent.getState().toggleSave(id)}
            className="flex w-full items-center justify-between rounded-xl border border-ink-line px-4 py-2.5 text-sm hover:bg-white/5"
          >
            All saved
            {isSaved && <Check size={15} className="text-lavender" aria-hidden />}
          </button>
        </li>
        {collections.map((c) => {
          const on = c.ids.includes(id);
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => {
                  if (!on && !ensureSaved()) return;
                  toggleIn(c.id, id);
                }}
                className="flex w-full items-center justify-between rounded-xl border border-ink-line px-4 py-2.5 text-sm hover:bg-white/5"
              >
                <span>
                  {c.name} <span className="text-faint">· {c.ids.length}</span>
                </span>
                {on && <Check size={15} className="text-lavender" aria-hidden />}
              </button>
            </li>
          );
        })}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !ensureSaved()) return;
          const cid = add(name);
          toggleIn(cid, id);
          setName("");
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          placeholder="New collection"
          className="min-w-0 flex-1 rounded-xl border border-ink-line bg-ink/60 px-4 py-2.5 text-sm outline-none focus:border-lavender"
        />
        <button type="submit" disabled={!name.trim()} aria-label="Create collection" className="rounded-xl bg-lavender-deep px-3 disabled:opacity-40">
          <Plus size={18} />
        </button>
      </form>
      <button type="button" onClick={onDone} className="mt-4 w-full rounded-full border border-ink-line py-3 font-semibold text-muted">
        Done
      </button>
    </>
  );
}
