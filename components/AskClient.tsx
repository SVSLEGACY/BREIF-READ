"use client";
import CopyButton from "./CopyButton";

export default function AskClient({ getEmail, getChat, openCount }: { getEmail: () => string; getChat: () => string; openCount: number }) {
  return (
    <section className="card" aria-label="Ask the client">
      <h2 className="text-sm font-extrabold">Don&rsquo;t know the answers?</h2>
      <p className="muted mb-3 text-xs">Send the {openCount} open question{openCount === 1 ? "" : "s"} to the client. Answered ones are left out.</p>
      <div className="flex flex-wrap gap-2">
        <CopyButton label="Copy as email" getText={getEmail} />
        <CopyButton label="Copy as chat message" getText={getChat} ghost />
      </div>
    </section>
  );
}
