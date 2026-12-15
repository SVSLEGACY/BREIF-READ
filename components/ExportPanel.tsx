"use client";
import CopyButton from "./CopyButton";

export default function ExportPanel({
  getScope, getMarkdown,
}: { getScope: () => string; getMarkdown: () => string }) {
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
    <section className="card print:hidden" aria-label="Export">
      <h2 className="mb-2 text-sm font-extrabold">Share it</h2>
      <div className="flex flex-wrap gap-2">
        <CopyButton label="Copy scope summary" ghost getText={getScope} />
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-bold">More options</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={download} className="btn-ghost !px-3 !py-1.5 !text-xs">Download brief (.md)</button>
          <button type="button" onClick={() => window.print()} className="btn-ghost !px-3 !py-1.5 !text-xs">Print / Save as PDF</button>
        </div>
      </details>
    </section>
  );
}
