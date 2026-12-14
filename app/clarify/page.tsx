"use client";
import { useEffect, useMemo, useState } from "react";
import CopyButton from "@/components/CopyButton";
import ThemeToggle from "@/components/ThemeToggle";
import {
  buildMailtoShareUrl,
  buildWhatsAppShareUrl,
  decodeClarifyFragment,
  formatClarifyReply,
  type ClarifyPayload,
} from "@/lib/clarifyLink";
import { TYPE_LABEL } from "@/lib/topics";

export default function ClarifyClientPage() {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [payload, setPayload] = useState<ClarifyPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [skipped, setSkipped] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    async function load() {
      const res = await decodeClarifyFragment(window.location.hash);
      if (!active) return;
      if (res.ok) {
        setPayload(res.data);
        setAnswers({});
        setSkipped({});
        setErrorMsg("");
        setStatus("ready");
      } else {
        setPayload(null);
        setErrorMsg(res.message);
        setStatus("error");
      }
    }
    void load();
    const onHash = () => { void load(); };
    window.addEventListener("hashchange", onHash);
    return () => {
      active = false;
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  const total = payload?.questions.length ?? 0;
  const answeredCount = useMemo(() => {
    if (!payload) return 0;
    return payload.questions.filter((q) => !skipped[q.id] && Boolean(answers[q.id]?.trim())).length;
  }, [payload, answers, skipped]);
  const handledCount = useMemo(() => {
    if (!payload) return 0;
    return payload.questions.filter((q) => skipped[q.id] || Boolean(answers[q.id]?.trim())).length;
  }, [payload, answers, skipped]);

  const replyText = useMemo(() => {
    if (!payload) return "";
    return formatClarifyReply(payload.questions, answers, skipped);
  }, [payload, answers, skipped]);

  function pickOption(qid: string, option: string) {
    setSkipped((s) => ({ ...s, [qid]: false }));
    setAnswers((a) => ({ ...a, [qid]: a[qid] === option ? "" : option }));
  }

  function typeAnswer(qid: string, val: string) {
    setSkipped((s) => ({ ...s, [qid]: false }));
    setAnswers((a) => ({ ...a, [qid]: val }));
  }

  function toggleSkip(qid: string) {
    setSkipped((s) => ({ ...s, [qid]: !s[qid] }));
  }

  const progressPct = total > 0 ? Math.round((handledCount / total) * 100) : 0;

  return (
    <main className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">BriefReady</h1>
            {payload && <span className="tag tag-plain !px-2 !py-0.5 !text-xs">{TYPE_LABEL[payload.projectType]}</span>}
          </div>
          <p className="muted text-xs sm:text-sm">Quick questions to lock in your project scope.</p>
        </div>
        <ThemeToggle />
      </header>

      {status === "loading" && (
        <section className="card" role="status" aria-live="polite">
          <p className="text-sm font-bold">Loading questions...</p>
        </section>
      )}

      {status === "error" && (
        <section className="card space-y-2" role="alert">
          <h2 className="text-base font-extrabold">Cannot open clarification link</h2>
          <p className="text-sm">{errorMsg}</p>
          <p className="muted text-xs">Ask the sender to share a newly created clarification link from BriefReady.</p>
        </section>
      )}

      {status === "ready" && payload && (
        <div className="space-y-4">
          {payload.context && (
            <section className="card" aria-label="Project context">
              <h2 className="mb-1 text-xs font-bold uppercase tracking-wide">Original note</h2>
              <p className="whitespace-pre-wrap break-words text-sm">{payload.context}</p>
            </section>
          )}

          <section className="card" aria-label="Progress">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span>{handledCount} of {total} reviewed ({answeredCount} answered)</span>
              <span>{progressPct}%</span>
            </div>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={handledCount}
              aria-label="Clarification progress"
              className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
            >
              <div
                className="h-full bg-black transition-all dark:bg-white"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </section>

          <ol className="space-y-3" aria-label="Clarification questions">
            {payload.questions.map((q, idx) => {
              const ans = answers[q.id] ?? "";
              const isSkipped = Boolean(skipped[q.id]);
              const isAnswered = !isSkipped && Boolean(ans.trim());
              return (
                <li
                  key={q.id}
                  data-clarify-q={q.id}
                  className={`card transition-colors ${isAnswered ? "border-green-600 dark:border-green-500" : isSkipped ? "opacity-75" : ""}`}
                >
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className={`tag ${q.priority === "High" ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black" : "tag-plain"}`}>
                      {q.priority}
                    </span>
                    <span className="muted text-xs font-bold">Question {idx + 1}</span>
                    {isAnswered && <span className="tag tag-confirmed">Answered</span>}
                    {isSkipped && <span className="tag tag-plain">Skipped</span>}
                    <button
                      type="button"
                      onClick={() => toggleSkip(q.id)}
                      aria-pressed={isSkipped}
                      className="ml-auto inline-flex min-h-[44px] items-center rounded-lg px-2.5 text-xs font-bold underline"
                    >
                      {isSkipped ? "Unskip" : "Skip"}
                    </button>
                  </div>

                  <p className="text-sm font-semibold leading-snug sm:text-base">{q.question}</p>

                  {!isSkipped && (
                    <>
                      {q.options && q.options.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label={`Suggested options for question ${idx + 1}`}>
                          {q.options.map((opt) => {
                            const selected = ans === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => pickOption(q.id, opt)}
                                className={`min-h-[44px] rounded-full border px-3.5 py-2 text-xs sm:text-sm ${
                                  selected
                                    ? "border-black bg-black font-bold text-white dark:border-white dark:bg-white dark:text-black"
                                    : "border-zinc-400 bg-[#f6f6f7] font-medium text-zinc-700 hover:border-zinc-500 dark:border-zinc-600 dark:bg-zinc-950 dark:text-zinc-300"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <label htmlFor={`c-${q.id}`} className="sr-only">Your answer for question {idx + 1}</label>
                      <textarea
                        id={`c-${q.id}`}
                        value={ans}
                        onChange={(e) => typeAnswer(q.id, e.target.value)}
                        rows={2}
                        maxLength={500}
                        placeholder="Type your answer here..."
                        className="field mt-2.5 min-h-[44px] resize-none"
                      />
                    </>
                  )}
                </li>
              );
            })}
          </ol>

          <section className="card space-y-3" aria-label="Your reply to send back">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold">Your reply</h2>
                <p className="muted text-xs">Send this back so the brief updates with your exact answers.</p>
              </div>
              <CopyButton label="Copy reply" getText={() => replyText} disabled={!replyText} />
            </div>

            <textarea
              aria-label="Generated reply text"
              readOnly
              value={replyText}
              rows={Math.max(3, Math.min(10, replyText.split("\n").length + 1))}
              placeholder="Answer at least one question above to generate your reply."
              className="field resize-none text-xs sm:text-sm"
            />

            <div className="flex flex-wrap gap-2">
              <a
                href={replyText ? buildWhatsAppShareUrl(replyText) : "#"}
                target={replyText ? "_blank" : undefined}
                rel={replyText ? "noopener noreferrer" : undefined}
                aria-disabled={!replyText}
                onClick={(e) => { if (!replyText) e.preventDefault(); }}
                className={`btn-ghost min-h-[44px] ${!replyText ? "pointer-events-none opacity-40" : ""}`}
              >
                Share via WhatsApp
              </a>
              <a
                href={replyText ? buildMailtoShareUrl(payload.projectType, replyText) : "#"}
                aria-disabled={!replyText}
                onClick={(e) => { if (!replyText) e.preventDefault(); }}
                className={`btn-ghost min-h-[44px] ${!replyText ? "pointer-events-none opacity-40" : ""}`}
              >
                Share via Email
              </a>
            </div>

            <p className="muted text-[11px]">
              Runs entirely in your browser. Zero AI calls are made and nothing is sent to or saved on any server.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
