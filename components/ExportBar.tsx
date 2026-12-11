"use client";
import CopyButton from "./CopyButton";

export default function ExportBar({
  getEmail, getChat, getScope, getMarkdown,
}: { getEmail: () => string; getChat: () => string; getScope: () => string; getMarkdown: () => string }) {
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
    <section className="mt-4 rounded-lg border border-gray-300 bg-white p-3 print:hidden" aria-label="Export">
      <h2 className="mb-2 text-sm font-extrabold">Send or save</h2>
      <div className="flex flex-wrap gap-2">
        <CopyButton label="Copy as email" getText={getEmail} />
        <CopyButton label="Copy as chat message" getText={getChat} />
        <CopyButton label="Copy scope summary" getText={getScope} />
        <button onClick={download} className="rounded bg-black px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800">Download brief (.md)</button>
        <button onClick={() => window.print()} className="rounded border border-black px-3 py-1.5 text-xs font-bold">Print / Save as PDF</button>
      </div>
      <p className="mt-2 text-xs text-gray-500">Emails and chat messages include only the questions that are still open.</p>
    </section>
  );
}
