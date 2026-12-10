"use client";
import { useState } from "react";
import CopyButton from "@/components/CopyButton";
import HighlightedText from "@/components/HighlightedText";
import ReviewList from "@/components/ReviewList";
import { briefToText, buildBrief, questionsToText, TBC, type BriefField } from "@/lib/brief";
import { SAMPLES } from "@/lib/samples";
import { TYPE_LABEL } from "@/lib/topics";
import type { Analysis, ProjectType, Question } from "@/lib/types";

type Tab = "request" | "review" | "brief";

export default function Home() {
  const [text, setText] = useState("");
  const [type, setType] = useState<ProjectType | "auto">("auto");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [shownText, setShownText] = useState("");
  const [fields, setFields] = useState<BriefField[]>([]);
  const [checklist, setChecklist] = useState("");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("review");
  const [sampleIdx, setSampleIdx] = useState(0);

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
      setAnalysis(a);
      setShownText(text.trim());
      setFields(b.fields);
      setChecklist(b.checklist);
      setQuestions(a.questions);
      setActiveId(null);
      setTab("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function select(id: string) {
    setActiveId(id);
    document.getElementById(`mark-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  const tabBtn = (t: Tab, label: string) => (
    <button
      onClick={() => setTab(t)}
      className={`flex-1 border-b-2 px-2 py-2 text-sm font-bold ${tab === t ? "border-black" : "border-transparent text-gray-500"}`}
    >
      {label}
    </button>
  );
  const show = (t: Tab) => (tab === t ? "block" : "hidden") + " lg:block";

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-5">
        <h1 className="text-2xl font-extrabold">BriefReady</h1>
        <p className="text-sm text-gray-600">Paste a client request. See what is confirmed, what is unclear and what is missing.</p>
      </header>

      <section className="rounded-lg border border-gray-300 bg-white p-4">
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
        {error && <p role="alert" className="mt-2 rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}
      </section>

      {!analysis && !loading && (
        <p className="mt-6 text-center text-sm text-gray-500">Paste a request above, or click &ldquo;Try a sample request&rdquo;.</p>
      )}

      {analysis && (
        <div className="mt-5">
          {analysis.notice && <p className="mb-3 rounded bg-amber-50 p-2 text-sm text-amber-900">{analysis.notice}</p>}
          {analysis.dropped > 0 && (
            <p className="mb-3 rounded bg-gray-100 p-2 text-xs text-gray-700">
              {analysis.dropped} item(s) from the AI were removed because their quote was not found in your request.
            </p>
          )}
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded bg-black px-2 py-1 text-xs font-bold text-white">{TYPE_LABEL[analysis.projectType]}</span>
            <span className={`rounded border px-2 py-1 text-xs font-bold ${analysis.score.ready ? "border-green-700 bg-green-100 text-green-900" : "border-amber-700 bg-amber-100 text-amber-900"}`}>
              Clarity: {analysis.score.settled} of {analysis.score.total} settled &ndash; {analysis.score.ready ? "Ready to start" : "Not ready yet"}
            </span>
          </div>

          <div className="mb-3 flex border-b border-gray-300 lg:hidden">
            {tabBtn("request", "Request")}{tabBtn("review", "Review")}{tabBtn("brief", "Brief")}
          </div>

          <div className="grid min-w-0 gap-4 lg:grid-cols-3">
            <section className={`min-w-0 rounded-lg border border-gray-300 bg-white p-3 ${show("request")}`}>
              <h2 className="mb-2 text-sm font-extrabold">Original request</h2>
              <HighlightedText text={shownText} items={analysis.items} activeId={activeId} onSelect={select} />
              <p className="mt-3 text-xs text-gray-500">Green = confirmed. Yellow = unclear. Click a highlight to see why.</p>
            </section>

            <section className={`min-w-0 rounded-lg border border-gray-300 bg-white p-3 ${show("review")}`}>
              <h2 className="mb-2 text-sm font-extrabold">Review</h2>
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
                      rows={f.value.length > 60 ? 2 : 1}
                      onChange={(e) => setFields(fields.map((x, j) => (j === idx ? { ...x, value: e.target.value } : x)))}
                      className={`w-full rounded border border-gray-400 p-1.5 text-sm ${f.value === TBC ? "text-red-700" : ""}`}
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
                onChange={(e) => setChecklist(e.target.value)}
                rows={Math.max(3, checklist.split("\n").length)}
                className="w-full rounded border border-gray-400 p-1.5 text-sm"
              />
            </section>
          </div>

          <section className="mt-4 rounded-lg border border-gray-300 bg-white p-3">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-extrabold">Questions for the client (most important first)</h2>
              <CopyButton label="Copy questions" getText={() => questionsToText(questions)} />
            </div>
            <ol className="space-y-2">
              {questions.map((q, idx) => (
                <li key={q.id} className="flex gap-2">
                  <span className={`mt-1 h-fit shrink-0 rounded px-1.5 text-[11px] font-bold ${q.priority === "High" ? "bg-black text-white" : "border border-gray-500"}`}>{q.priority}</span>
                  <div className="flex-1">
                    <textarea
                      aria-label={`Question ${idx + 1}`}
                      value={q.question}
                      rows={Math.max(1, Math.ceil(q.question.length / 55))}
                      onChange={(e) => setQuestions(questions.map((x, j) => (j === idx ? { ...x, question: e.target.value } : x)))}
                      className="w-full resize-none rounded border border-gray-300 p-1.5 text-sm"
                    />
                    {q.options && <p className="mt-0.5 text-xs text-gray-600">Options: {q.options.join(" / ")}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </main>
  );
}
