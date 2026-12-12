"use client";
import { useMemo, useState } from "react";
import CopyButton from "@/components/CopyButton";
import AskClient from "@/components/AskClient";
import BeforeAfter from "@/components/BeforeAfter";
import ExportPanel from "@/components/ExportPanel";
import Stepper, { type Step } from "@/components/Stepper";
import ThemeToggle from "@/components/ThemeToggle";
import FlagsPanel from "@/components/FlagsPanel";
import HighlightedText from "@/components/HighlightedText";
import QuestionsPanel from "@/components/QuestionsPanel";
import ReplyMerge from "@/components/ReplyMerge";
import ReviewList from "@/components/ReviewList";
import { briefToText, buildBrief, NOTE_ALSO, NOTE_PICKED, NOTE_TYPED, questionsToText, TBC, type BriefField } from "@/lib/brief";
import { finalMessage } from "@/lib/final";
import { briefToMarkdown, questionsAsChat, questionsAsEmail, scopeSummary } from "@/lib/exports";
import type { AnswerResult } from "@/lib/answers";
import { SAMPLES } from "@/lib/samples";
import { computeRisk, computeScore } from "@/lib/score";
import { TYPE_LABEL } from "@/lib/topics";
import type { Analysis, ProjectType, Question, Topic } from "@/lib/types";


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
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [alsoTopics, setAlsoTopics] = useState<Topic[]>([]);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState("");
  const [applyNotice, setApplyNotice] = useState("");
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

  function clearWorkspaceState() {
    setChecklistEdited(false);
    setAnswers({});
    setTyped({});
    setNotes({});
    setAlsoTopics([]);
    setApplyError("");
    setApplyNotice("");
    setDismissed([]);
    setReply("");
    setMergedReply("");
    setReplyTopics([]);
    setMergeError("");
    setActiveId(null);
    setShowFlags(false);
  }

  function startFresh() {
    setText("");
    setType("auto");
    setError("");
    setBase(null);
    setAnalysis(null);
    setShownText("");
    setFields([]);
    setBaseFields([]);
    setChecklist("");
    setQuestions([]);
    clearWorkspaceState();
    setStep(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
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
      setQuestions(a.questions);
      clearWorkspaceState();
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

  function restoreField(topic: Topic | undefined) {
    if (!topic) return;
    const orig = baseFields.find((f) => f.key === topic);
    if (orig) setFields((fs) => fs.map((f) => (f.key === topic ? orig : f)));
  }

  function dropAnswer(id: string) {
    setAnswers((a) => { const { [id]: _x, ...rest } = a; void _x; return rest; });
    setNotes((n) => { const { [id]: _x, ...rest } = n; void _x; return rest; });
  }

  function pick(q: Question, option: string) {
    if (answers[q.id] === option) {
      dropAnswer(q.id);
      if (option !== "Not sure") restoreField(q.topic);
      return;
    }
    setNotes((n) => { const { [q.id]: _x, ...rest } = n; void _x; return rest; });
    setTyped((t) => ({ ...t, [q.id]: "" }));
    setAnswers({ ...answers, [q.id]: option });
    if (q.topic && option !== "Not sure") {
      setFields(fields.map((f) => (f.key === q.topic ? { ...f, value: option, note: NOTE_PICKED } : f)));
    }
  }

  function clearAnswer(q: Question) {
    const had = answers[q.id];
    dropAnswer(q.id);
    setTyped((t) => ({ ...t, [q.id]: "" }));
    if (had && had !== "Not sure") restoreField(q.topic);
  }

  function typeAnswer(q: Question, value: string) {
    setTyped((t) => ({ ...t, [q.id]: value }));
  }

  /** Sends the typed answers to the AI to shorten them and pick out anything else they mention. */
  async function applyTyped() {
    const pending = questions.filter((q) => (typed[q.id] ?? "").trim().length > 0);
    if (!pending.length) return;
    setApplyError("");
    setApplyNotice("");
    setApplying(true);
    try {
      const res = await fetch("/api/answers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectType: analysis?.projectType ?? "other",
          answers: pending.map((q) => ({ id: q.id, topic: q.topic, question: q.question, answer: typed[q.id].trim() })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      const results = data.results as AnswerResult[];
      let nextFields = fields;
      const nextAnswers = { ...answers };
      const nextNotes = { ...notes };
      const extra: Topic[] = [];
      for (const r of results) {
        const q = pending.find((p) => p.id === r.id);
        if (!q) continue;
        const original = typed[q.id].trim();
        nextAnswers[q.id] = r.short;
        nextNotes[q.id] = original;
        if (q.topic) nextFields = nextFields.map((f) => (f.key === q.topic ? { ...f, value: r.short, note: `${NOTE_TYPED}: \u201C${original}\u201D` } : f));
        for (const a of r.also) {
          const f = nextFields.find((x) => x.key === a.topic);
          if (f && f.value === TBC) nextFields = nextFields.map((x) => (x.key === a.topic ? { ...x, value: a.value, note: NOTE_ALSO } : x));
          if (f) {
            extra.push(a.topic);
            for (const other of questions) if (other.topic === a.topic && !nextAnswers[other.id]) nextAnswers[other.id] = a.value;
          }
        }
      }
      setFields(nextFields);
      setAnswers(nextAnswers);
      setNotes(nextNotes);
      setAlsoTopics([...new Set([...alsoTopics, ...extra])]);
      setTyped((t) => { const c = { ...t }; for (const r of results) c[r.id] = ""; return c; });
      if (data.notice) setApplyNotice(data.notice);
    } catch (e) {
      setApplyError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setApplying(false);
    }
  }

  function select(id: string) {
    setActiveId(id);
    document.getElementById(`mark-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  const answeredTopics = useMemo(() => {
    const t = new Set<Topic>();
    for (const q of questions) if (q.topic && answers[q.id] && answers[q.id] !== "Not sure") t.add(q.topic);
    alsoTopics.forEach((x) => t.add(x));
    return [...t];
  }, [questions, answers, alsoTopics]);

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
  const stepNav = (back: { label: string; to: Step }, next?: { label: string; to: Step }) => (
    <div className="flex items-center justify-between gap-2 print:hidden">
      <button onClick={() => setStep(back.to)} className="btn-ghost">{back.label}</button>
      {next && <button onClick={() => setStep(next.to)} className="btn">{next.label}</button>}
    </div>
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
      <header className="mb-2.5 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h1 className="text-xl font-extrabold sm:text-2xl">BriefReady</h1>
          <p className="muted text-xs sm:text-sm print:hidden">Turn a vague client request into a clear brief.</p>
          <p className="hidden text-sm print:block">Project brief (draft). Fields marked &ldquo;To be confirmed&rdquo; were not stated in the request.</p>
        </div>
        <ThemeToggle />
      </header>

      <Stepper step={step} unlocked={!!analysis} onGo={setStep} />

      {step === 1 && (
        <div className="flex min-h-[calc(100vh-145px)] items-center justify-center pb-8">
          <section className="card w-full max-w-4xl" aria-label="Paste a request">
            <label htmlFor="request" className="mb-1.5 block text-sm font-bold">Paste the client&rsquo;s request</label>
            <textarea
              id="request"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={7}
              maxLength={4000}
              placeholder="Example: Hi, need a modern website for my bakery, simple, with online ordering. Want it ASAP. Budget is flexible."
              className="field"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="ptype" className="text-xs font-bold">Project type</label>
                <select id="ptype" value={type} onChange={(e) => setType(e.target.value as ProjectType | "auto")} className="field !w-auto">
                  <option value="auto">Auto-detect</option>
                  {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={loadSample} className="btn-ghost">Try a sample request</button>
                <button onClick={run} disabled={loading || text.trim().length < 5} className="btn">
                  {loading ? "Analysing..." : "Analyse request"}
                </button>
              </div>
            </div>
            {loading && <p role="status" className="muted mt-2 text-xs">Reading the request. This can take up to 20 seconds.</p>}
            {error && <p role="alert" className="notice mt-2 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
            {analysis && (
              <p className="muted mt-2.5 text-xs">You already have results. <button onClick={() => setStep(2)} className="font-bold underline">Go back to the review</button></p>
            )}
          </section>
        </div>
      )}

      {step === 2 && analysis && visible && score && risk && (
        <div className="space-y-3">
          {analysis.notice && <p className="notice bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200">{analysis.notice}</p>}
          {analysis.dropped > 0 && (
            <p className="notice bg-zinc-100 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {analysis.dropped} item(s) from the AI were removed because their quote was not found in your text.
            </p>
          )}

          <section className="card" aria-label="Summary">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-1 text-sm font-extrabold sm:text-base">Here&rsquo;s what needs fixing</h2>
              <span className="tag tag-plain !px-2 !py-0.5 !text-xs">{TYPE_LABEL[analysis.projectType]}</span>
              <span className="tag tag-plain !px-2 !py-0.5 !text-xs">
                Clarity: {score.total > 0 ? Math.round((score.settled / score.total) * 100) : 0}% &ndash; {score.ready ? "Ready to start" : "Not ready yet"}
              </span>
              <span className="tag tag-plain !px-2 !py-0.5 !text-xs">Scope risk: {risk.level}</span>
              {visible.flags.length > 0 && (
                <button onClick={() => setShowFlags(!showFlags)} className="ml-auto text-xs font-bold underline" aria-expanded={showFlags}>
                  {showFlags ? "Hide conflicts" : `Show conflicts (${visible.flags.length})`}
                </button>
              )}
            </div>
            <p className="muted mt-1 text-xs" aria-label="Scope risk reason">{risk.reason}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="tag tag-unclear">{counts.unclear} unclear</span>
              <span className="tag tag-missing">{counts.missing} missing</span>
              <span className="tag tag-confirmed">{counts.confirmed} already clear</span>
              <span className="muted sm:ml-auto">
                <span className="font-bold text-green-700 dark:text-green-400">Green</span> = clearly stated.{" "}
                <span className="font-bold text-yellow-600 dark:text-yellow-400">Yellow</span> = vague. Tap a highlight to see why.
              </span>
            </div>
            {showFlags && <div className="mt-2.5"><FlagsPanel flags={visible.flags} onDismiss={(id) => setDismissed([...dismissed, id])} /></div>}
          </section>

          <div className="grid min-w-0 gap-3 lg:grid-cols-12">
            <section className="card flex min-w-0 flex-col lg:col-span-5 lg:h-[calc(100vh-270px)] lg:min-h-[300px]" aria-label="Original request">
              <h2 className="mb-2 shrink-0 text-sm font-extrabold">Original request</h2>
              <div className="min-h-0 flex-1 lg:overflow-y-auto lg:pr-1">
                <HighlightedText text={shownText} items={analysis.items.filter((i) => i.origin !== "reply")} activeId={activeId} onSelect={select} />
              </div>
            </section>
            <section className="card flex min-w-0 flex-col lg:col-span-7 lg:h-[calc(100vh-270px)] lg:min-h-[300px]" aria-label="Problems found">
              <h2 className="mb-2 shrink-0 text-sm font-extrabold">Problems found</h2>
              <div className="min-h-0 flex-1 lg:overflow-y-auto lg:pr-1">
                <ReviewList items={analysis.items} activeId={activeId} onSelect={select} />
              </div>
            </section>
          </div>

          {stepNav({ label: "Edit request", to: 1 }, { label: "Next: clarify", to: 3 })}
        </div>
      )}

      {step === 3 && analysis && (
        <div className="space-y-3">
          <div className="grid min-w-0 gap-3 lg:grid-cols-12">
            <section className="card flex min-w-0 flex-col lg:col-span-8 lg:h-[calc(100vh-170px)] lg:min-h-[380px]" aria-label="Still to decide">
              <div className="mb-2 shrink-0">
                <h2 className="text-base font-extrabold">Let&rsquo;s clear it up ({questions.length})</h2>
                <p className="muted text-xs">Most important first. Tap an answer, or type it in your own words and we&rsquo;ll tidy it up.</p>
                {applyError && <p role="alert" className="notice mt-2 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">{applyError}</p>}
                {applyNotice && <p className="notice mt-2 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200">{applyNotice}</p>}
              </div>
              <div className="min-h-0 flex-1 lg:overflow-y-auto lg:pr-1">
                <QuestionsPanel
                  questions={questions}
                  answers={answers}
                  typed={typed}
                  notes={notes}
                  labelFor={labelFor}
                  onEdit={(idx, value) => setQuestions(questions.map((x, j) => (j === idx ? { ...x, question: value } : x)))}
                  onPick={pick}
                  onType={typeAnswer}
                  onClear={clearAnswer}
                />
              </div>
              <div className="mt-2.5 flex shrink-0 flex-wrap items-center gap-2 border-t border-zinc-200 pt-2.5 dark:border-zinc-800">
                <button onClick={applyTyped} disabled={applying || !questions.some((q) => (typed[q.id] ?? "").trim())} className="btn">
                  {applying ? "Tidying..." : "Use my typed answers"}
                </button>
                <CopyButton label="Copy questions" ghost getText={() => questionsToText(openQuestions)} />
              </div>
            </section>

            <div className="min-w-0 space-y-3 lg:col-span-4 lg:max-h-[calc(100vh-170px)] lg:overflow-y-auto lg:pr-1">
              <AskClient
                openCount={openQuestions.length}
                getEmail={() => questionsAsEmail(analysis, openQuestions)}
                getChat={() => questionsAsChat(openQuestions)}
              />
              <ReplyMerge
                reply={reply} setReply={setReply} onMerge={merge} merging={merging} error={mergeError}
                changes={analysis.changes ?? []} mergedReply={mergedReply}
                replyItems={analysis.items.filter((i) => i.origin === "reply")}
                activeId={activeId} onSelect={select}
              />
            </div>
          </div>
          {stepNav({ label: "Back to review", to: 2 }, { label: "Next: see the draft", to: 4 })}
        </div>
      )}

      {step === 4 && analysis && (
        <div className="space-y-3">
          <div className="grid min-w-0 gap-3 lg:grid-cols-12 print:block">
            <section className="card flex min-w-0 flex-col lg:col-span-7 lg:h-[calc(100vh-170px)] lg:min-h-[380px] print:h-auto print:overflow-visible" aria-label="Draft brief">
              <div className="mb-2.5 flex shrink-0 items-center justify-between gap-2">
                <h2 className="text-base font-extrabold">Your draft brief</h2>
                <CopyButton label="Copy brief" getText={() => briefToText(analysis, fields)} />
              </div>
              <div className="min-h-0 flex-1 space-y-3 lg:overflow-y-auto lg:pr-1 print:overflow-visible">
                <div className="grid gap-2 sm:grid-cols-2">
                  {fields.map((f, idx) => (
                    <div key={f.key}>
                      <label htmlFor={`f-${f.key}`} className="block text-xs font-bold">{f.label}</label>
                      <textarea
                        id={`f-${f.key}`}
                        value={f.value}
                        rows={Math.max(1, Math.ceil(f.value.length / 36))}
                        onChange={(e) => setFields(fields.map((x, j) => (j === idx ? { ...x, value: e.target.value } : x)))}
                        className={`field resize-none ${f.value === TBC ? "text-red-700 dark:text-red-400" : ""}`}
                      />
                      {f.note && <p className="muted text-[11px]">{f.note}</p>}
                    </div>
                  ))}
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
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
                </div>
              </div>
            </section>

            <div className="flex min-w-0 flex-col gap-3 lg:col-span-5 lg:h-[calc(100vh-170px)] lg:min-h-[380px] print:mt-4 print:h-auto">
              <div className="flex min-h-0 flex-1 flex-col [&>section]:flex-1">
                <BeforeAfter before={shownText} after={finalMessage(analysis, fields)} />
              </div>
              <div className="shrink-0">
                <ExportPanel
                  getScope={() => scopeSummary(analysis, fields)}
                  getMarkdown={() => briefToMarkdown(analysis, fields, checklist, openQuestions)}
                />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 print:hidden">
            <button onClick={() => setStep(3)} className="btn-ghost">Back to clarify</button>
            <button onClick={startFresh} className="btn">New request</button>
          </div>
        </div>
      )}
    </main>
  );
}
