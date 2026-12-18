"use client";
import { UI_STRINGS, type AppLang } from "@/lib/i18n";
import CopyButton from "./CopyButton";

export default function ExportPanel({
  getScope, getMarkdown, lang = "en",
}: { getScope: () => string; getMarkdown: () => string; lang?: AppLang }) {
  const s = UI_STRINGS[lang];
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
      <h2 className="mb-2 text-sm font-extrabold">{s.shareHeading}</h2>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <CopyButton label={s.copyScopeBtn} ghost getText={getScope} />
      </div>
      <details className="mt-2.5 sm:mt-3">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-xs font-bold sm:min-h-0">More options</summary>
        <div className="mt-1.5 flex flex-col gap-2 sm:mt-2 sm:flex-row sm:flex-wrap">
          <button type="button" onClick={download} className="btn-ghost w-full !px-3 !py-1.5 !text-xs sm:w-auto">Download brief (.md)</button>
          <button type="button" onClick={() => window.print()} className="btn-ghost w-full !px-3 !py-1.5 !text-xs sm:w-auto">Print / Save as PDF</button>
        </div>
      </details>
    </section>
  );
}
