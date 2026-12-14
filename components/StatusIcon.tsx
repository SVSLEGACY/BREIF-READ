"use client";

export type StatusKind = "ok" | "warn" | "bad";

/** Inline 12px icon paired with status text so labels never rely on colour alone. */
export default function StatusIcon({ kind }: { kind: StatusKind }) {
  if (kind === "ok") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.5 8.5 6.5 11.5 12.5 4.5" />
      </svg>
    );
  }
  if (kind === "warn") {
    return (
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 2.5 14 13H2L8 2.5Z" />
        <path strokeLinecap="round" d="M8 6.5v3" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="8" cy="8" r="5.5" />
      <path strokeLinecap="round" d="M8 5v3.5" />
      <circle cx="8" cy="11.2" r="0.6" fill="currentColor" />
    </svg>
  );
}
