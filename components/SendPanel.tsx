"use client";
import CopyButton from "./CopyButton";

export default function SendPanel({
  getEmail, getChat, getScope, getMarkdown, openCount,
}: { getEmail: () => string; getChat: () => string; getScope: () => string; getMarkdown: () => string; openCount: number }) {
  function download() {
    const blob = new Blob([getMarkdown()], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "project-brief.md";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="card print:hidden" aria-label="Send to the client">
      <h2 className="text-sm font-extrabold">Send the questions to the client</h2>
      <p className="muted mb-3 text-xs">{openCount} open question{openCount === 1 ? "" : "s"}. Answered ones are left out.</p>
      <div className="flex flex-wrap gap-2">
        <CopyButton label="Copy as email" getText={getEmail} />
        <CopyButton label="Copy as chat message" getText={getChat} ghost />
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-bold">More options</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          <CopyButton label="Copy scope summary" getText={getScope} ghost />
          <button onClick={download} className="btn-ghost !px-3 !py-1.5 !text-xs">Download brief (.md)</button>
          <button onClick={() => window.print()} className="btn-ghost !px-3 !py-1.5 !text-xs">Print / Save as PDF</button>
        </div>
      </details>
    </section>
  );
}
