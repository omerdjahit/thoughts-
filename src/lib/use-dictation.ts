"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Speech to text with the browser's own speech recognition (Web Speech API).
 * Free, no API key: Chrome, Edge and Safari (iPhone too) support it; Firefox doesn't,
 * so `supported` is false there and the mic button stays hidden.
 */

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function ctor(): (new () => Recognition) | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const noop = () => () => {};

export function useDictation({ text, setText, onError }: { text: string; setText: (t: string) => void; onError?: (msg: string) => void }) {
  const supported = useSyncExternalStore(noop, () => !!ctor(), () => false);
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const latest = useRef({ text, setText, onError });
  useEffect(() => {
    latest.current = { text, setText, onError };
  });

  const stop = useCallback(() => rec.current?.stop(), []);

  const start = useCallback(() => {
    const C = ctor();
    if (!C || rec.current) return;
    const r = new C();
    r.lang = navigator.language || "en-GB";
    r.continuous = true;
    r.interimResults = true;
    // Whatever was typed before the mic went on stays; speech is added after it.
    const before = latest.current.text.replace(/\s+$/, "");
    r.onresult = (e) => {
      let said = "";
      for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript;
      said = said.trim();
      if (said) said = said[0].toUpperCase() + said.slice(1);
      latest.current.setText(before && said ? `${before} ${said}` : before || said);
    };
    r.onerror = (e) => {
      if (e.error === "aborted" || e.error === "no-speech") return;
      latest.current.onError?.(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "Microphone access is off. Allow it in your browser settings to speak your turn."
          : "Couldn't hear that. Try again or type your turn.",
      );
    };
    r.onend = () => {
      rec.current = null;
      setListening(false);
    };
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      rec.current = null;
    }
  }, []);

  // Stop listening if the box goes away (turn sent, page left).
  useEffect(() => () => rec.current?.abort(), []);

  return { supported, listening, start, stop, toggle: listening ? stop : start };
}
