"use client";

/** "Reserve a bubble": scrolls to the waitlist with the community box already ticked. */
export function BubbleCta({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <a
      href="#waitlist"
      onClick={() => window.dispatchEvent(new CustomEvent("thoughts:want-bubble"))}
      className={className}
    >
      {children}
    </a>
  );
}
