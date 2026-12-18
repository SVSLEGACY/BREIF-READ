"use client";
import { useState } from "react";
import type { EncodeClarifyResult } from "@/lib/clarifyLink";
import { UI_STRINGS, type AppLang } from "@/lib/i18n";
import CopyButton from "./CopyButton";

export default function AskClient({
  getEmail,
  getChat,
  openCount,
  hasContext,
  linkResult,
  onCreateLink,
  lang = "en",
}: {
  getEmail: () => string;
  getChat: () => string;
  openCount: number;
  hasContext: boolean;
  linkResult: EncodeClarifyResult | null;
  onCreateLink: (includeContext: boolean) => Promise<void> | void;
  lang?: AppLang;
}) {
  const [includeContext, setIncludeContext] = useState(false);
  const s = UI_STRINGS[lang];

  return (
    <section className="card space-y-3" aria-label="Ask the client">
      <div>
        <h2 className="text-[15px] font-extrabold">{s.askClientHeading}</h2>
        <p className="muted mt-0.5 text-[13px]">
          {openCount > 0
            ? `Send the ${openCount} open question${openCount === 1 ? "" : "s"} to the client. Answered ones are left out.`
            : "All questions are answered. Nothing left to ask the client."}
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <CopyButton label={s.copyEmailBtn} getText={getEmail} disabled={openCount === 0} />
        <CopyButton label={s.copyChatBtn} getText={getChat} ghost disabled={openCount === 0} />
      </div>

      <div className="border-t border-zinc-200 pt-2.5 dark:border-zinc-800">
        <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => { void onCreateLink(includeContext); }}
            disabled={openCount === 0}
            className="btn-ghost btn-sm w-full sm:w-auto"
          >
            {s.createLinkBtn}
          </button>
          {hasContext && (
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs sm:min-h-0 sm:gap-1.5">
              <input
                type="checkbox"
                checked={includeContext}
                disabled={openCount === 0}
                onChange={(e) => setIncludeContext(e.target.checked)}
                className="h-4 w-4 accent-ink dark:accent-ink-pale sm:h-3.5 sm:w-3.5"
              />
              <span>Include short context</span>
            </label>
          )}
        </div>

        {linkResult && (
          <div className="space-y-1.5" aria-label="Client clarification link">
            <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                readOnly
                value={linkResult.url}
                aria-label="Shareable client link"
                onFocus={(e) => e.currentTarget.select()}
                className="field min-h-[44px] !py-1.5 text-base sm:min-h-0 sm:!py-1 sm:!text-xs"
              />
              <CopyButton label="Copy link" getText={() => linkResult.url} />
            </div>
            {linkResult.warning && (
              <p role="alert" className="notice bg-amber-50 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                {linkResult.warning}
              </p>
            )}
          </div>
        )}

        <p className="muted mt-1.5 text-xs">
          The link stores only these open questions after <code>#</code> &mdash; nothing is saved on our server.
        </p>
      </div>
    </section>
  );
}
