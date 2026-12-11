"use client";
import { useMemo, useState } from "react";
import CopyButton from "@/components/CopyButton";
import ExportBar from "@/components/ExportBar";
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

type Tab = "request" | "review" | "brief";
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
  const [tab, setTab] = useState<Tab>("review");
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
      setTab("review");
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

  const tabBtn = (t: Tab, label: string) => (
    <button
      onClick={() => setTab(t)}
      className={`flex-1 border-b-2 px-2 py-2 text-sm font-bold ${tab === t ? "border-black" : "border-transparent text-gray-500"}`}
    >
      {label}
    </button>
  );
  const show = (t: Tab) => (tab === t ? "block" : "hidden") + " lg:block print:block";
  const riskStyle = { Low: "border-green-700 bg-green-100 text-green-900", Medium: "border-amber-700 bg-amber-100 text-amber-900", High: "border-red-700 bg-red-100 text-red-900" };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-5">
        <h1 className="text-2xl font-extrabold">BriefReady</h1>
        <p className="text-sm text-gray-600 print:hidden">Paste a client request. See what is confirmed, what is unclear and what is missing.</p>
        <p className="hidden text-sm print:block">Project brief (draft). Fields marked &ldquo;To be confirmed&rdquo; were not stated in the request.</p>
      </header>

      <section className="rounded-lg border border-gray-300 bg-white p-4 print:hidden">
        <label htmlFor="request" className="mb-1 block text-sm font-bold">Paste a client request</label>
        <textarea
          id="request"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          maxLength={4000}
          placeholder="Example: Hi, need a modern website for my bakery, simple, with online ordering. Want it ASAP. Budget is flexible."
          className="w-full rounded border border-gray-400 p-2 text-sm"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label htmlFor="ptype" className="text-xs font-bold">Project type</label>
          <select id="ptype" value={type} onChange={(e) => setType(e.target.value as ProjectType | "auto")} className="rounded border border-gray-400 p-1.5 text-sm">
            <option value="auto">Auto-detect</option>
            {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button onClick={loadSample} className="rounded border border-black px-3 py-1.5 text-sm font-bold">Try a sample request</button>
          <button onClick={run} disabled={loading || text.trim().length < 5} className="rounded bg-black px-4 py-1.5 text-sm font-bold text-white disabled:opacity-40">
            {loading ? "Analysing..." : "Analyse request"}
          </button>
        </div>
        <p className="mt-2 text-xs text-gray-500">Your text is sent to an AI provider for analysis. Nothing is stored on our server.</p>
        {loading && <p role="status" className="mt-2 text-xs text-gray-600">Reading the request. This can take up to 20 seconds.</p>}
        {error && <p role="alert" className="mt-2 rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      </section>

      {!analysis && !loading && (
        <p className="mt-6 text-center text-sm text-gray-500">Paste a request above, or click &ldquo;Try a sample request&rdquo;.</p>
      )}

      {analysis && visible && score && risk && (
        <div className="mt-5">
          {analysis.notice && <p className="mb-3 rounded bg-amber-50 p-2 text-sm text-amber-900">{analysis.notice}</p>}
          {analysis.dropped > 0 && (
            <p className="mb-3 rounded bg-gray-100 p-2 text-xs text-gray-700">
              {analysis.dropped} item(s) from the AI were removed because their quote was not found in your text.
            </p>
          )}
          <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded bg-black px-2 py-1 text-xs font-bold text-white">{TYPE_LABEL[analysis.projectType]}</span>
            <span className={`rounded border px-2 py-1 text-xs font-bold ${score.ready ? "border-green-700 bg-green-100 text-green-900" : "border-amber-700 bg-amber-100 text-amber-900"}`}>
              Clarity: {score.settled} of {score.total} settled &ndash; {score.ready ? "Ready to start" : "Not ready yet"}
            </span>
            <span className={`rounded border px-2 py-1 text-xs font-bold ${riskStyle[risk.level]}`}>Scope risk: {risk.level}</span>
          </div>
          <p className="mb-3 text-xs text-gray-600" aria-label="Scope risk reason">{risk.reason}</p>

          <div className="mb-3 flex border-b border-gray-300 lg:hidden print:hidden">
            {tabBtn("request", "Request")}{tabBtn("review", "Review")}{tabBtn("brief", "Brief")}
          </div>

          <div className="grid min-w-0 gap-4 lg:grid-cols-3">
            <section className={`min-w-0 rounded-lg border border-gray-300 bg-white p-3 ${show("request")}`}>
              <h2 className="mb-2 text-sm font-extrabold">Original request</h2>
              <HighlightedText text={shownText} items={analysis.items.filter((i) => i.origin !== "reply")} activeId={activeId} onSelect={select} />
              <p className="mt-3 text-xs text-gray-500 print:hidden">Green = confirmed. Yellow = unclear. Click a highlight to see why.</p>
            </section>

            <section className={`min-w-0 rounded-lg border border-gray-300 bg-white p-3 ${show("review")}`}>
              <h2 className="mb-2 text-sm font-extrabold">Review</h2>
              <FlagsPanel flags={visible.flags} onDismiss={(id) => setDismissed([...dismissed, id])} />
              <ReviewList items={analysis.items} activeId={activeId} onSelect={select} />
            </section>

            <section className={`min-w-0 rounded-lg border border-gray-300 bg-white p-3 ${show("brief")}`}>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-extrabold">Draft brief (editable)</h2>
                <CopyButton label="Copy brief" getText={() => briefToText(analysis, fields)} />
              </div>
              <div className="space-y-2">
                {fields.map((f, idx) => (
                  <div key={f.key}>
                    <label htmlFor={`f-${f.key}`} className="block text-xs font-bold">{f.label}</label>
                    <textarea
                      id={`f-${f.key}`}
                      value={f.value}
                      rows={Math.max(1, Math.ceil(f.value.length / 42))}
                      onChange={(e) => setFields(fields.map((x, j) => (j === idx ? { ...x, value: e.target.value } : x)))}
                      className={`w-full resize-none rounded border border-gray-400 p-1.5 text-sm ${f.value === TBC ? "text-red-700" : ""}`}
                    />
                    {f.note && <p className="text-xs text-gray-500">{f.note}</p>}
                  </div>
                ))}
              </div>
              <div className="mb-1 mt-4 flex items-center justify-between">
                <h3 className="text-sm font-extrabold">Deliverables checklist</h3>
                <CopyButton label="Copy checklist" getText={() => `DELIVERABLES CHECKLIST\n${checklist}`} />
              </div>
              <textarea
                aria-label="Deliverables checklist"
                value={checklist}
                onChange={(e) => { setChecklist(e.target.value); setChecklistEdited(true); }}
                rows={Math.max(3, checklist.split("\n").length)}
                className="w-full rounded border border-gray-400 p-1.5 text-sm"
              />
            </section>
          </div>

          <section className="mt-4 rounded-lg border border-gray-300 bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-extrabold">Questions for the client (most important first)</h2>
              <CopyButton label="Copy questions" getText={() => questionsToText(openQuestions)} />
            </div>
            <p className="mb-2 text-xs text-gray-600 print:hidden">Tap an answer to fill it into the brief (for example when the client told you by phone).</p>
            <QuestionsPanel
              questions={questions}
              answers={answers}
              onEdit={(idx, value) => setQuestions(questions.map((x, j) => (j === idx ? { ...x, question: value } : x)))}
              onPick={pick}
            />
          </section>

          <ReplyMerge
            reply={reply} setReply={setReply} onMerge={merge} merging={merging} error={mergeError}
            changes={analysis.changes ?? []} mergedReply={mergedReply}
            replyItems={analysis.items.filter((i) => i.origin === "reply")}
            activeId={activeId} onSelect={select}
          />

          <ExportBar
            getEmail={() => questionsAsEmail(analysis, openQuestions)}
            getChat={() => questionsAsChat(openQuestions)}
            getScope={() => scopeSummary(analysis, fields)}
            getMarkdown={() => briefToMarkdown(analysis, fields, checklist, openQuestions)}
          />
        </div>
      )}
    </main>
  );
}
