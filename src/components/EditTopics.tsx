"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { SlidersHorizontal } from "lucide-react";
import { InterestPicker } from "@/components/onboarding/InterestPicker";
import { useNotice } from "@/store/notice";

/**
 * "Edit topics": opens the same bubble picker as onboarding, ticked with what you
 * follow now. Save from the first screen, or go deeper into each territory.
 */
export function EditTopics({
  className,
  label = "Edit topics",
  size = 14,
  onSaved,
}: {
  className?: string;
  label?: string;
  size?: number;
  onSaved?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const notice = useNotice((s) => s.show);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className} aria-haspopup="dialog">
        <SlidersHorizontal size={size} aria-hidden /> {label}
      </button>
      {open &&
        createPortal(
          <InterestPicker
            onClose={() => setOpen(false)}
            onDone={() => {
              setOpen(false);
              onSaved?.();
              notice("Your topics are saved. For You and Your Map follow them now.");
            }}
          />,
          document.body,
        )}
    </>
  );
}
