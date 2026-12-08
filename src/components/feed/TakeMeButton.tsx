"use client";

import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";

/** Jumps to a thought's place on the map (opens its conversation there). */
export function TakeMeButton({ thoughtId }: { thoughtId: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.push(`/explore#${encodeURIComponent(thoughtId)}`)}
      className="inline-flex items-center gap-1.5 rounded-full border border-white/12 px-3.5 py-1.5 text-sm text-white/85 transition-colors hover:bg-white/8 hover:text-white"
    >
      <MapPin size={15} aria-hidden /> Take me to thought
    </button>
  );
}
