import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/explore" aria-label="thoughts? home" className={`font-extrabold tracking-tight ${className}`}>
      thoughts<span className="text-lavender">?</span>
    </Link>
  );
}

/** The wordmark without a link, for use inside cards. */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <span aria-label="thoughts?" className={`font-extrabold tracking-tight ${className}`}>
      thoughts<span className="text-lavender">?</span>
    </span>
  );
}
