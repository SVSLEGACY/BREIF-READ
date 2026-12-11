"use client";
import { useMemo, useState } from "react";
import CopyButton from "@/components/CopyButton";
import SendPanel from "@/components/SendPanel";
import Stepper, { type Step } from "@/components/Stepper";
import ThemeToggle from "@/components/ThemeToggle";
import FlagsPanel from "@/components/FlagsPanel";
import HighlightedText from "@/components/HighlightedText";
import QuestionsPanel from "@/components/QuestionsPanel";
import ReplyMerge from "@/components/ReplyMerge";
import ReviewList from "@/components/ReviewList";
import { briefToText, buildBrief, questionsToText, TBC, type BriefField } from "@/lib/brief";
import { briefToMarkdown, questionsAsChat, questionsAsEmail, scopeSummary } from "@/lib/exports";
import { SAMPLES } from "@/lib/samples";
import { computeRisk, computeScore } from "@/lib/score";
import { TYPE_LABEL } from "@/lib/topics";
import type { Analysis, ProjectType, Question, Topic } from "@/lib/types";

const PICKED_NOTE = "Selected answer (not from the original request)";

export default function Home() {
  const [text, setText] = useState("");
  const [type, setType] = useState<ProjectType | "auto">("auto");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [base, setBase] = useState<Analysis | null>(null); // analysis of the original request
  const [analysis, setAnalysis] = useState<Analysis | null>(null); // base, or base + client reply
  const [shownText, setShownText] = useState("");
  const [fields, setFields] = useState<BriefField[]>([]);
  const [baseFields, setBaseFields] = useState<BriefField[]>([]);
  const [checklist, setChecklist] = useState("");
  const [checklistEdited, setChecklistEdited] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [step, setStep] = useState<Step>(1);
  const [showFlags, setShowFlags] = useState(false);
  const [sampleIdx, setSampleIdx] = useState(0);
  const [reply, setReply] = useState("");
  const [mergedReply, setMergedReply] = useState("");
  const [replyTopics, setReplyTopics] = useState<Topic[]>([]);
  const [merging, setMerging] = useState(false);
  const [mergeError, setMergeError] = useState("");

  function loadSample() {
    setText(SAMPLES[sampleIdx % SAMPLES.length].text);
    setSampleIdx(sampleIdx + 1);
  }

  async function run() {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/analyse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, projectType: type }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      const a = data as Analysis;
      const b = buildBrief(a);
      setBase(a);
      setAnalysis(a);
      setShownText(text.trim());
      setFields(b.fields);
      setBaseFields(b.fields);
      setChecklist(b.checklist);
      setChecklistEdited(false);
      setQuestions(a.questions);
      setAnswers({});
      setDismissed([]);
      setReply("");
      setMergedReply("");
      setReplyTopics([]);
      setMergeError("");
      setActiveId(null);
      setShowFlags(false);
      setStep(2);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function merge() {
    if (!base) return;
    setMergeError("");
    setMerging(true);
    try {
      const res = await fetch("/api/merge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ request: shownText, reply, analysis: base }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      const m = data as Analysis;
      const nb = buildBrief(m);
      const answeredNow = new Set<Topic>(m.items.filter((i) => i.origin === "reply" && i.label === "confirmed").map((i) => i.topic));
      const touched = new Set<Topic>([...replyTopics, ...answeredNow]);
      const prev = new Map(fields.map((f) => [f.key, f]));
      setFields(nb.fields.map((f) => (touched.has(f.key as Topic) || !prev.has(f.key) ? f : prev.get(f.key)!)));
      setBaseFields(nb.fields);
      if (!checklistEdited) setChecklist(nb.checklist);
      else {
        const have = new Set(checklist.split("\n"));
        const extra = nb.checklist.split("\n").filter((l) => l && !have.has(l));
        if (extra.length) setChecklist(checklist + "\n" + extra.join("\n"));
      }
      setReplyTopics([...answeredNow]);
      setAnalysis(m);
      setQuestions(m.questions);
      setAnswers((a) => Object.fromEntries(Object.entries(a).filter(([id]) => m.questions.some((q) => q.id === id))));
      setMergedReply(reply.trim());
      setActiveId(null);
    } catch (e) {
      setMergeError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setMerging(false);
    }
  }

  function pick(q: Question, option: string) {
    const cur = answers[q.id];
    if (cur === option) {
      const { [q.id]: _removed, ...rest } = answers;
      void _removed;
      setAnswers(rest);
      if (q.topic && option !== "Not sure") {
        const orig = baseFields.find((f) => f.key === q.topic);
        if (orig) setFields(fields.map((f) => (f.key === q.topic ? orig : f)));
      }
      return;
    }
    setAnswers({ ...answers, [q.id]: option });
    if (q.topic && option !== "Not sure") {
      setFields(fields.map((f) => (f.key === q.topic ? { ...f, value: option, note: PICKED_NOTE } : f)));
    }
  }

  function select(id: string) {
    setActiveId(id);
    document.getElementById(`mark-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  const answeredTopics = useMemo(() => {
    const t = new Set<Topic>();
    for (const q of questions) if (q.topic && answers[q.id] && answers[q.id] !== "Not sure") t.add(q.topic);
    return [...t];
  }, [questions, answers]);

  const visible = analysis ? { ...analysis, flags: analysis.flags.filter((f) => !dismissed.includes(f.id)) } : null;
  const score = visible ? computeScore(visible.items, visible.projectType, answeredTopics) : null;
  const risk = visible ? computeRisk(visible, answeredTopics) : null;
  const openQuestions = questions.filter((q) => !answers[q.id] || answers[q.id] === "Not sure");

  const labelFor = (q: Question): "missing" | "unclear" =>
    analysis?.items.find((i) => i.id === q.itemId)?.label === "unclear" ? "unclear" : "missing";
  const counts = analysis
    ? {
        confirmed: analysis.items.filter((i) => i.label === "confirmed").length,
        unclear: analysis.items.filter((i) => i.label === "unclear" && !i.resolved).length,
        missing: analysis.items.filter((i) => i.label === "missing").length,
      }
    : { confirmed: 0, unclear: 0, missing: 0 };
  const riskStyle = {
    Low: "border-green-700 bg-green-100 text-green-900 dark:border-green-500 dark:bg-green-950 dark:text-green-300",
    Medium: "border-amber-700 bg-amber-100 text-amber-900 dark:border-amber-500 dark:bg-amber-950 dark:text-amber-300",
    High: "border-red-700 bg-red-100 text-red-900 dark:border-red-500 dark:bg-red-950 dark:text-red-300",
  };
  const stepNav = (back: { label: string; to: Step }, next?: { label: string; to: Step }) => (
    <div className="flex items-center justify-between gap-2 print:hidden">
      <button onClick={() => setStep(back.to)} className="btn-ghost">{back.label}</button>
      {next && <button onClick={() => setStep(next.to)} className="btn">{next.label}</button>}
    </div>
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-5">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">BriefReady</h1>
          <p className="muted text-sm print:hidden">Turn a vague client request into a clear brief.</p>
          <p className="hidden text-sm print:block">Project brief (draft). Fields marked &ldquo;To be confirmed&rdquo; were not stated in the request.</p>
        </div>
        <ThemeToggle />
      </header>

      <Stepper step={step} unlocked={!!analysis} onGo={setStep} />

      {step === 1 && (
        <section className="card" aria-label="Paste a request">
          <label htmlFor="request" className="mb-1 block text-sm font-bold">Paste the client&rsquo;s request</label>
          <textarea
            id="request"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            maxLength={4000}
            placeholder="Example: Hi, need a modern website for my bakery, simple, with online ordering. Want it ASAP. Budget is flexible."
            className="field"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label htmlFor="ptype" className="text-xs font-bold">Project type</label>
            <select id="ptype" value={type} onChange={(e) => setType(e.target.value as ProjectType | "auto")} className="field !w-auto">
              <option value="auto">Auto-detect</option>
              {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button onClick={run} disabled={loading || text.trim().length < 5} className="btn">
              {loading ? "Analysing..." : "Analyse request"}
            </button>
            <button onClick={loadSample} className="btn-ghost">Try a sample request</button>
          </div>
          <p className="muted mt-3 text-xs">Your text is sent to an AI provider for analysis. Nothing is stored on our server.</p>
          {loading && <p role="status" className="muted mt-2 text-xs">Reading the request. This can take up to 20 seconds.</p>}
          {error && <p role="alert" className="notice mt-2 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
          {analysis && (
            <p className="muted mt-3 text-xs">You already have results. <button onClick={() => setStep(2)} className="font-bold underline">Go back to the review</button></p>
          )}
        </section>
      )}

      {step === 2 && analysis && visible && score && risk && (
        <div className="space-y-4">
          {analysis.notice && <p className="notice bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200">{analysis.notice}</p>}
          {analysis.dropped > 0 && (
            <p className="notice bg-zinc-100 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {analysis.dropped} item(s) from the AI were removed because their quote was not found in your text.
            </p>
          )}

          <section className="card" aria-label="Summary">
            <h2 className="mb-2 text-base font-extrabold">Here&rsquo;s what we found</h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="tag tag-plain !text-xs">{TYPE_LABEL[analysis.projectType]}</span>
              <span className={`rounded border px-2 py-0.5 text-xs font-bold ${score.ready ? riskStyle.Low : riskStyle.Medium}`}>
                Clarity: {score.settled} of {score.total} settled &ndash; {score.ready ? "Ready to start" : "Not ready yet"}
              </span>
              <span className={`rounded border px-2 py-0.5 text-xs font-bold ${riskStyle[risk.level]}`}>Scope risk: {risk.level}</span>
            </div>
            <p className="muted mt-1.5 text-xs" aria-label="Scope risk reason">{risk.reason}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="tag tag-confirmed">{counts.confirmed} confirmed</span>
              <span className="tag tag-unclear">{counts.unclear} unclear</span>
              <span className="tag tag-missing">{counts.missing} missing</span>
              {visible.flags.length > 0 && (
                <button onClick={() => setShowFlags(!showFlags)} className="ml-auto underline" aria-expanded={showFlags}>
                  {showFlags ? "Hide conflicts" : `Show conflicts (${visible.flags.length})`}
                </button>
              )}
            </div>
            {showFlags && <div className="mt-3"><FlagsPanel flags={visible.flags} onDismiss={(id) => setDismissed([...dismissed, id])} /></div>}
          </section>

          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            <section className="card min-w-0" aria-label="Original request">
              <h2 className="mb-2 text-sm font-extrabold">Original request</h2>
              <HighlightedText text={shownText} items={analysis.items.filter((i) => i.origin !== "reply")} activeId={activeId} onSelect={select} />
              <p className="muted mt-3 text-xs">Green = clearly stated. Yellow = vague. Tap a highlight to see why.</p>
            </section>
            <section className="card min-w-0" aria-label="What we found">
              <h2 className="mb-2 text-sm font-extrabold">What we found</h2>
              <ReviewList items={analysis.items} activeId={activeId} onSelect={select} />
            </section>
          </div>

          <section className="card" aria-label="Still to decide">
            <div className="mb-1 flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold">Still to decide ({questions.length})</h2>
              <CopyButton label="Copy questions" getText={() => questionsToText(openQuestions)} />
            </div>
            <p className="muted mb-3 text-xs">Missing or vague points, most important first. Tap an answer if you already know it.</p>
            <QuestionsPanel
              questions={questions}
              answers={answers}
              labelFor={labelFor}
              onEdit={(idx, value) => setQuestions(questions.map((x, j) => (j === idx ? { ...x, question: value } : x)))}
              onPick={pick}
            />
          </section>

          {stepNav({ label: "Edit request", to: 1 }, { label: "Next: build the brief", to: 3 })}
        </div>
      )}

      {step === 3 && analysis && (
        <div className="space-y-4">
          <div className="grid min-w-0 gap-4 lg:grid-cols-5">
            <section className="card min-w-0 lg:col-span-3" aria-label="Draft brief">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold">Your draft brief</h2>
                <CopyButton label="Copy brief" getText={() => briefToText(analysis, fields)} />
              </div>
              <div className="space-y-2.5">
                {fields.map((f, idx) => (
                  <div key={f.key}>
                    <label htmlFor={`f-${f.key}`} className="block text-xs font-bold">{f.label}</label>
                    <textarea
                      id={`f-${f.key}`}
                      value={f.value}
                      rows={Math.max(1, Math.ceil(f.value.length / 50))}
                      onChange={(e) => setFields(fields.map((x, j) => (j === idx ? { ...x, value: e.target.value } : x)))}
                      className={`field resize-none ${f.value === TBC ? "text-red-700 dark:text-red-400" : ""}`}
                    />
                    {f.note && <p className="muted text-xs">{f.note}</p>}
                  </div>
                ))}
              </div>
              <div className="mb-1 mt-4 flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold">Deliverables checklist</h3>
                <CopyButton label="Copy checklist" getText={() => `DELIVERABLES CHECKLIST\n${checklist}`} />
              </div>
              <textarea
                aria-label="Deliverables checklist"
                value={checklist}
                onChange={(e) => { setChecklist(e.target.value); setChecklistEdited(true); }}
                rows={Math.max(3, checklist.split("\n").length)}
                className="field"
              />
            </section>

            <div className="min-w-0 space-y-4 lg:col-span-2">
              <SendPanel
                openCount={openQuestions.length}
                getEmail={() => questionsAsEmail(analysis, openQuestions)}
                getChat={() => questionsAsChat(openQuestions)}
                getScope={() => scopeSummary(analysis, fields)}
                getMarkdown={() => briefToMarkdown(analysis, fields, checklist, openQuestions)}
              />
              <ReplyMerge
                reply={reply} setReply={setReply} onMerge={merge} merging={merging} error={mergeError}
                changes={analysis.changes ?? []} mergedReply={mergedReply}
                replyItems={analysis.items.filter((i) => i.origin === "reply")}
                activeId={activeId} onSelect={select}
              />
            </div>
          </div>
          {stepNav({ label: "Back to review", to: 2 })}
        </div>
      )}
    </main>
  );
}
