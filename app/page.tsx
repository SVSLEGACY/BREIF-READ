"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import AutoTextarea from "@/components/AutoTextarea";
import CopyButton from "@/components/CopyButton";
import AskClient from "@/components/AskClient";
import BeforeAfter from "@/components/BeforeAfter";
import ExportPanel from "@/components/ExportPanel";
import HistoryPanel from "@/components/HistoryPanel";
import LoadingAnimation from "@/components/LoadingAnimation";
import StatusIcon from "@/components/StatusIcon";
import StickyStatusBar from "@/components/StickyStatusBar";
import Stepper, { type Step } from "@/components/Stepper";
import ThemeToggle from "@/components/ThemeToggle";
import FlagsPanel from "@/components/FlagsPanel";
import HighlightedText from "@/components/HighlightedText";
import QuestionsPanel from "@/components/QuestionsPanel";
import ReplyMerge from "@/components/ReplyMerge";
import ReviewList from "@/components/ReviewList";
import { briefToText, buildBrief, buildOutOfScope, NOTE_ALSO, NOTE_PICKED, NOTE_TYPED, questionsToText, syncChecklistWithFields, TBC, type BriefField } from "@/lib/brief";
import { encodeClarifyLink, type EncodeClarifyResult } from "@/lib/clarifyLink";
import { finalMessage, type FinalTone } from "@/lib/final";
import { buildDraftTitle, clearHistory, deleteHistoryEntry, loadHistory, saveHistoryEntry, type DraftSnapshot } from "@/lib/history";
import { appendBriefSnapshot, createBriefSnapshot, type BriefSnapshot } from "@/lib/snapshots";
import { briefToMarkdown, questionsAsChat, questionsAsEmail, scopeSummary } from "@/lib/exports";
import type { AnswerResult } from "@/lib/answers";
import { SAMPLES } from "@/lib/samples";
import { computeClarityPct, computeRisk, computeScore, isReadyToSend } from "@/lib/score";
import { TOPIC_INFO, TYPE_LABEL } from "@/lib/topics";
import type { Analysis, Item, ProjectType, Question, Topic } from "@/lib/types";

const WALKTHROUGH_KEY = "briefready.walkthrough.dismissed.v1";

interface BriefEditState {
  fields: BriefField[];
  checklist: string;
  checklistEdited: boolean;
  customOutOfScope: string;
  outOfScopeEdited: boolean;
}


async function readJson<T>(res: Response): Promise<T & { error?: string }> {
  const raw = await res.text();
  try {
    return JSON.parse(raw) as T & { error?: string };
  } catch {
    throw new Error(res.status === 413 ? "Uploaded file is too large." : "The server did not respond properly. Please try again.");
  }
}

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
  const [customOutOfScope, setCustomOutOfScope] = useState("");
  const [outOfScopeEdited, setOutOfScopeEdited] = useState(false);
  const [tone, setTone] = useState<FinalTone>("standard");
  const [extracting, setExtracting] = useState(false);
  const [extractNotice, setExtractNotice] = useState("");
  const [draggingFile, setDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [history, setHistory] = useState<DraftSnapshot[]>([]);
  const [snapshots, setSnapshots] = useState<BriefSnapshot[]>([]);
  const [snapshotFeedback, setSnapshotFeedback] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [progressStage, setProgressStage] = useState(0);
  const [failedAction, setFailedAction] = useState<"analyse" | "extract" | null>(null);
  const lastUploadRef = useRef<File | null>(null);
  const [undoStack, setUndoStack] = useState<BriefEditState[]>([]);
  const [redoStack, setRedoStack] = useState<BriefEditState[]>([]);
  const [toast, setToast] = useState("");
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [threePane, setThreePane] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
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
  const [clientLink, setClientLink] = useState<EncodeClarifyResult | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(""), 2200);
  }

  function pushUndoSnapshot() {
    setUndoStack((prev) => [
      ...prev.slice(-39),
      {
        fields: fields.map((f) => ({ ...f })),
        checklist,
        checklistEdited,
        customOutOfScope,
        outOfScopeEdited,
      },
    ]);
    setRedoStack([]);
  }

  function undoBrief() {
    if (!undoStack.length) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [
      ...r,
      {
        fields: fields.map((f) => ({ ...f })),
        checklist,
        checklistEdited,
        customOutOfScope,
        outOfScopeEdited,
      },
    ]);
    setUndoStack((u) => u.slice(0, -1));
    setFields(prev.fields);
    setChecklist(prev.checklist);
    setChecklistEdited(prev.checklistEdited);
    setCustomOutOfScope(prev.customOutOfScope);
    setOutOfScopeEdited(prev.outOfScopeEdited);
    showToast("Undid brief edit");
  }

  function redoBrief() {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [
      ...u,
      {
        fields: fields.map((f) => ({ ...f })),
        checklist,
        checklistEdited,
        customOutOfScope,
        outOfScopeEdited,
      },
    ]);
    setRedoStack((r) => r.slice(0, -1));
    setFields(next.fields);
    setChecklist(next.checklist);
    setChecklistEdited(next.checklistEdited);
    setCustomOutOfScope(next.customOutOfScope);
    setOutOfScopeEdited(next.outOfScopeEdited);
    showToast("Redid brief edit");
  }

  function dismissWalkthrough() {
    setWalkthroughOpen(false);
    try {
      window.localStorage.setItem(WALKTHROUGH_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }

  function loadSample() {
    setText(SAMPLES[sampleIdx % SAMPLES.length].text);
    setError("");
    setFailedAction(null);
    setExtractNotice("");
    setSampleIdx(sampleIdx + 1);
  }

  function clearWorkspaceState() {
    setChecklistEdited(false);
    setOutOfScopeEdited(false);
    setCustomOutOfScope("");
    setUndoStack([]);
    setRedoStack([]);
    setAnswers({});
    setTyped({});
    setNotes({});
    setApplyError("");
    setApplyNotice("");
    setDismissed([]);
    setReply("");
    setMergedReply("");
    setReplyTopics([]);
    setMergeError("");
    setClientLink(null);
    setSnapshotFeedback("");
    setActiveId(null);
    setShowFlags(false);
  }

  function startFresh() {
    setSessionId(null);
    setSnapshots([]);
    setSnapshotFeedback("");
    setThreePane(false);
    setText("");
    setType("auto");
    setError("");
    setFailedAction(null);
    setExtractNotice("");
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

  async function prepareUploadFile(file: File): Promise<File> {
    if (!file.type.startsWith("image/") || file.type === "image/gif" || file.size <= 2.5 * 1024 * 1024) return file;
    try {
      const url = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = url;
      });
      URL.revokeObjectURL(url);
      const maxDim = 1920;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
      if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" });
    } catch {
      return file;
    }
  }

  async function extractFromFile(rawFile: File) {
    lastUploadRef.current = rawFile;
    setError("");
    setFailedAction(null);
    setExtractNotice("");
    if (rawFile.type === "text/plain" || /\.(txt|md)$/i.test(rawFile.name)) {
      try {
        const rawText = (await rawFile.text()).trim();
        if (!rawText) throw new Error("The uploaded text file is empty.");
        setText(rawText.slice(0, 4000));
        setExtractNotice(
          `Loaded ${rawFile.name}${rawText.length > 4000 ? " — trimmed to 4,000 characters" : ""}. Review below, then click Analyse request.`,
        );
      } catch (e) {
        setFailedAction("extract");
        setError(e instanceof Error ? e.message : "Could not read that file.");
      }
      return;
    }
    setProgressStage(0);
    setExtracting(true);
    const t1 = setTimeout(() => setProgressStage(1), 900);
    try {
      const file = await prepareUploadFile(rawFile);
      if (file.size > 4 * 1024 * 1024) {
        throw new Error("Please keep uploaded PDFs, screenshots, or audio notes under 4 MB.");
      }
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/extract", { method: "POST", body: form });
      const data = await readJson<{ text: string; truncated?: boolean; sourceNote?: string }>(res);
      if (!res.ok) throw new Error(data.error || "Could not read that file.");
      setText(data.text);
      const noteBits = [data.sourceNote || file.name];
      if (data.truncated) noteBits.push("trimmed to 4,000 characters");
      setExtractNotice(`Extracted from ${noteBits.join(" — ")}. Review below, then click Analyse request.`);
    } catch (e) {
      setFailedAction("extract");
      setError(e instanceof Error ? e.message : "Could not read that file.");
    } finally {
      clearTimeout(t1);
      setExtracting(false);
    }
  }

  function restoreDraft(entry: DraftSnapshot) {
    setSessionId(entry.id);
    setText(entry.text ?? "");
    setType(entry.type ?? "auto");
    setBase(entry.base);
    setAnalysis(entry.analysis);
    setShownText(entry.shownText ?? entry.text ?? "");
    setFields(entry.fields ?? []);
    setBaseFields(entry.baseFields ?? entry.fields ?? []);
    setChecklist(entry.checklist ?? "");
    setChecklistEdited(Boolean(entry.checklistEdited));
    setCustomOutOfScope(entry.outOfScope ?? "");
    setOutOfScopeEdited(Boolean(entry.outOfScopeEdited));
    setQuestions(entry.questions ?? []);
    setAnswers(entry.answers ?? {});
    setTyped(entry.typed ?? {});
    setNotes(entry.notes ?? {});
    setDismissed(entry.dismissed ?? []);
    setMergedReply(entry.mergedReply ?? "");
    setReplyTopics(entry.replyTopics ?? []);
    setTone(entry.tone === "whatsapp" || entry.tone === "email" ? entry.tone : "standard");
    setSnapshots(
      entry.snapshots?.length
        ? entry.snapshots
        : [
            createBriefSnapshot({
              label: "Original request",
              analysis: entry.base ?? entry.analysis,
              fields: entry.baseFields ?? entry.fields ?? [],
              checklist: entry.checklist ?? "",
              outOfScope: entry.outOfScope ?? "",
              timestamp: entry.updatedAt,
            }),
          ],
    );
    setReply("");
    setError("");
    setExtractNotice("");
    setApplyError("");
    setApplyNotice("");
    setMergeError("");
    setClientLink(null);
    setSnapshotFeedback("");
    setActiveId(null);
    setShowFlags(false);
    setStep(entry.step);
    setHistoryOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function run() {
    setError("");
    setFailedAction(null);
    setExtractNotice("");
    setProgressStage(0);
    setLoading(true);
    const t1 = setTimeout(() => setProgressStage(1), 650);
    const t2 = setTimeout(() => setProgressStage(2), 1400);
    try {
      const res = await fetch("/api/analyse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, projectType: type }),
      });
      const data = await readJson<Analysis>(res);
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      const a = data as Analysis;
      const b = buildBrief(a);
      const nextId = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `draft-${Date.now()}`;
      setSessionId(nextId);
      setBase(a);
      setAnalysis(a);
      setShownText(text.trim());
      setFields(b.fields);
      setBaseFields(b.fields);
      setChecklist(b.checklist);
      setQuestions(a.questions);
      clearWorkspaceState();
      const origSnap = createBriefSnapshot({
        label: "Original request",
        analysis: a,
        fields: b.fields,
        checklist: b.checklist,
        outOfScope: buildOutOfScope(b.fields, a.flags),
        answeredTopics: [],
      });
      setSnapshots([origSnap]);
      setStep(2);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setFailedAction("analyse");
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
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
      const data = await readJson<Analysis>(res);
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      const m = data as Analysis;
      const nb = buildBrief(m);
      const answeredNow = new Set<Topic>(m.items.filter((i) => i.origin === "reply" && i.label === "confirmed").map((i) => i.topic));
      const touched = new Set<Topic>([...replyTopics, ...answeredNow]);
      const prev = new Map(fields.map((f) => [f.key, f]));
      const nextFields = nb.fields.map((f) => (touched.has(f.key as Topic) || !prev.has(f.key) ? f : prev.get(f.key)!));
      setFields(nextFields);
      setBaseFields(nb.fields);
      let nextChecklist = checklist;
      if (!checklistEdited) {
        nextChecklist = nb.checklist;
        setChecklist(nb.checklist);
      } else {
        const have = new Set(checklist.split("\n"));
        const extra = nb.checklist.split("\n").filter((l) => l && !have.has(l));
        if (extra.length) {
          nextChecklist = checklist + "\n" + extra.join("\n");
          setChecklist(nextChecklist);
        }
      }
      const nextEffectiveChecklist = checklistEdited ? nextChecklist : syncChecklistWithFields(nextChecklist, nextFields);
      const nextQuestions = m.questions;
      const nextAnswers = Object.fromEntries(Object.entries(answers).filter(([id]) => nextQuestions.some((q) => q.id === id)));
      const nextAnswered = new Set<Topic>();
      for (const q of nextQuestions) if (q.topic && nextAnswers[q.id] && nextAnswers[q.id] !== "Not sure") nextAnswered.add(q.topic);
      for (const f of nextFields) if (f.value.trim() && f.value.trim() !== TBC) nextAnswered.add(f.key as Topic);
      const nextOos = outOfScopeEdited
        ? customOutOfScope
        : buildOutOfScope(nextFields, m.flags.filter((f) => !dismissed.includes(f.id)));
      setSnapshots((prevSnaps) =>
        appendBriefSnapshot(
          prevSnaps,
          createBriefSnapshot({
            label: "Client reply merged",
            analysis: m,
            fields: nextFields,
            checklist: nextEffectiveChecklist,
            outOfScope: nextOos,
            answeredTopics: [...nextAnswered],
          }),
        ),
      );
      setReplyTopics([...answeredNow]);
      setAnalysis(m);
      setQuestions(nextQuestions);
      setAnswers(nextAnswers);
      setMergedReply(reply.trim());
      setClientLink(null);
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
    setClientLink(null);
    if (answers[q.id] === option) {
      dropAnswer(q.id);
      if (option !== "Not sure") restoreField(q.topic);
      return;
    }
    setNotes((n) => { const { [q.id]: _x, ...rest } = n; void _x; return rest; });
    setTyped((t) => ({ ...t, [q.id]: "" }));
    setAnswers({ ...answers, [q.id]: option });
    if (q.topic) {
      if (option === "Not sure") restoreField(q.topic);
      else setFields(fields.map((f) => (f.key === q.topic ? { ...f, value: option, note: NOTE_PICKED } : f)));
    }
  }

  function clearAnswer(q: Question) {
    setClientLink(null);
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
      const data = await readJson<{ results: AnswerResult[]; notice?: string }>(res);
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      const results = data.results as AnswerResult[];
      let nextFields = fields;
      const nextAnswers = { ...answers };
      const nextNotes = { ...notes };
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
            for (const other of questions) if (other.topic === a.topic && !nextAnswers[other.id]) nextAnswers[other.id] = a.value;
          }
        }
      }
      setFields(nextFields);
      setAnswers(nextAnswers);
      setNotes(nextNotes);
      setClientLink(null);
      setTyped((t) => { const c = { ...t }; for (const r of results) c[r.id] = ""; return c; });
      if (analysis) {
        const nextAnswered = new Set<Topic>();
        for (const q of questions) if (q.topic && nextAnswers[q.id] && nextAnswers[q.id] !== "Not sure") nextAnswered.add(q.topic);
        for (const f of nextFields) if (f.value.trim() && f.value.trim() !== TBC) nextAnswered.add(f.key as Topic);
        const nextChecklist = checklistEdited ? checklist : syncChecklistWithFields(checklist, nextFields);
        const nextOos = outOfScopeEdited
          ? customOutOfScope
          : buildOutOfScope(nextFields, visible?.flags ?? analysis.flags);
        setSnapshots((prevSnaps) =>
          appendBriefSnapshot(
            prevSnaps,
            createBriefSnapshot({
              label: "Answers applied",
              analysis,
              fields: nextFields,
              checklist: nextChecklist,
              outOfScope: nextOos,
              answeredTopics: [...nextAnswered],
            }),
          ),
        );
      }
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

  function clarifyHighlight(item: Item, choice: string) {
    if (!analysis) return;
    pushUndoSnapshot();
    const updatedItems = analysis.items.map((it) => (it.id === item.id ? { ...it, resolved: true } : it));
    setAnalysis({ ...analysis, items: updatedItems });
    const nextAnswers = { ...answers };
    for (const q of questions) {
      if (q.itemId === item.id || (item.topic !== "other" && q.topic === item.topic && !nextAnswers[q.id])) {
        nextAnswers[q.id] = choice;
      }
    }
    setAnswers(nextAnswers);
    if (item.topic !== "other") {
      setFields((fs) => fs.map((f) => (f.key === item.topic ? { ...f, value: choice, note: NOTE_PICKED } : f)));
    }
    setClientLink(null);
    showToast(`Settled ${TOPIC_INFO[item.topic].label}`);
  }

  const answeredTopics = useMemo(() => {
    const t = new Set<Topic>();
    for (const q of questions) if (q.topic && answers[q.id] && answers[q.id] !== "Not sure") t.add(q.topic);
    for (const f of fields) if (f.value.trim() && f.value.trim() !== TBC) t.add(f.key as Topic);
    return [...t];
  }, [questions, answers, fields]);

  const visible = useMemo(
    () => (analysis ? { ...analysis, flags: analysis.flags.filter((f) => !dismissed.includes(f.id)) } : null),
    [analysis, dismissed],
  );
  const score = useMemo(
    () => (visible ? computeScore(visible.items, visible.projectType, answeredTopics, fields) : null),
    [visible, answeredTopics, fields],
  );
  const clarityPct = useMemo(
    () => (visible ? computeClarityPct(visible.items, visible.projectType, answeredTopics, fields) : 0),
    [visible, answeredTopics, fields],
  );
  const risk = useMemo(
    () => (visible ? computeRisk(visible, answeredTopics, fields) : null),
    [visible, answeredTopics, fields],
  );
  const readyToSend = useMemo(
    () => (visible ? isReadyToSend(visible.items, visible.projectType, answeredTopics, fields) : false),
    [visible, answeredTopics, fields],
  );
  const openQuestions = questions.filter((q) => !answers[q.id] || answers[q.id] === "Not sure");
  const effectiveChecklist = useMemo(
    () => (checklistEdited ? checklist : syncChecklistWithFields(checklist, fields)),
    [checklist, checklistEdited, fields],
  );
  const autoOutOfScope = useMemo(
    () => (visible ? buildOutOfScope(fields, visible.flags) : ""),
    [fields, visible],
  );
  const outOfScope = outOfScopeEdited ? customOutOfScope : autoOutOfScope;
  const hasScore = Boolean(score);

  useEffect(() => {
    setHistory(loadHistory());
    try {
      if (!window.localStorage.getItem(WALKTHROUGH_KEY)) setWalkthroughOpen(true);
    } catch {
      // Ignore storage errors
    }
    const onToast = (e: Event) => {
      const msg = (e as CustomEvent<string>).detail;
      if (msg) showToast(msg);
    };
    window.addEventListener("briefready:toast", onToast);
    return () => {
      window.removeEventListener("briefready:toast", onToast);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!sessionId || !base || !analysis || !hasScore) return;
    const updated = saveHistoryEntry({
      id: sessionId,
      updatedAt: Date.now(),
      title: buildDraftTitle(shownText || text),
      projectType: analysis.projectType,
      clarityPct,
      step,
      text,
      shownText,
      type,
      base,
      analysis,
      fields,
      baseFields,
      checklist: effectiveChecklist,
      checklistEdited,
      outOfScope,
      outOfScopeEdited,
      questions,
      answers,
      typed,
      notes,
      dismissed,
      mergedReply,
      replyTopics,
      tone,
      snapshots,
    });
    setHistory(updated);
  }, [
    sessionId, base, analysis, hasScore, clarityPct, step, text, shownText, type,
    fields, baseFields, effectiveChecklist, checklistEdited, outOfScope, outOfScopeEdited,
    questions, answers, typed, notes, dismissed, mergedReply, replyTopics, tone, snapshots,
  ]);

  function saveManualSnapshot(note?: string) {
    if (!analysis) return;
    const snap = createBriefSnapshot({
      label: "Manual edit",
      note,
      analysis,
      fields,
      checklist: effectiveChecklist,
      outOfScope,
      answeredTopics,
    });
    setSnapshots((prevSnaps) => appendBriefSnapshot(prevSnaps, snap));
    setSnapshotFeedback("Snapshot saved");
    showToast("Snapshot saved in browser");
    setTimeout(() => setSnapshotFeedback(""), 1800);
  }

  async function createClientLink(includeContext: boolean) {
    if (!analysis || !openQuestions.length) return;
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "https://breif-read.vercel.app";
    const result = await encodeClarifyLink({
      baseUrl,
      projectType: analysis.projectType,
      questions: openQuestions,
      context: shownText,
      includeContext,
    });
    setClientLink(result);
  }

  function goToStep(next: Step) {
    setActiveId(null);
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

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
      <button type="button" onClick={() => goToStep(back.to)} className="btn-ghost">{back.label}</button>
      {next && <button type="button" onClick={() => goToStep(next.to)} className="btn">{next.label}</button>}
    </div>
  );

  return (
    <main className={`mx-auto max-w-7xl px-4 py-3 sm:px-6 ${analysis ? "pb-20 sm:pb-3" : ""}`}>
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 right-4 z-50 rounded-lg border border-black bg-black px-3 py-2 text-xs font-bold text-white shadow-lg dark:border-white dark:bg-white dark:text-black sm:bottom-4 print:hidden"
        >
          {toast}
        </div>
      )}
      <header className="mb-2.5 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">BriefReady</h1>
          <p className="muted text-xs sm:text-sm print:hidden">Turn a vague client request into a clear brief.</p>
          <p className="hidden text-sm print:block">Project brief (draft). Fields marked &ldquo;To be confirmed&rdquo; were not stated in the request.</p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <button type="button" onClick={() => setHistoryOpen(true)} className="btn-ghost btn-sm">
            History{history.length ? ` (${history.length})` : ""}
          </button>
          <ThemeToggle />
        </div>
      </header>

      <HistoryPanel
        open={historyOpen}
        items={history}
        activeId={sessionId}
        snapshots={snapshots}
        hasActiveBrief={Boolean(analysis)}
        defaultTone={tone}
        onClose={() => setHistoryOpen(false)}
        onRestore={restoreDraft}
        onDelete={(id) => {
          const updated = deleteHistoryEntry(id);
          setHistory(updated);
          if (id === sessionId) {
            setSessionId(null);
            setSnapshots([]);
          }
        }}
        onClear={() => {
          setHistory(clearHistory());
          setSessionId(null);
          setSnapshots([]);
        }}
        onSaveSnapshot={saveManualSnapshot}
      />

      {!(threePane && analysis) && <Stepper step={step} unlocked={!!analysis} onGo={goToStep} />}

      {analysis && risk && (
        <StickyStatusBar
          clarityPct={clarityPct}
          riskLevel={risk.level}
          readyToSend={readyToSend}
          savedLabel={sessionId ? "Saved in this browser" : "Local browser draft"}
          threePane={threePane}
          onToggleThreePane={() => setThreePane((v) => !v)}
        />
      )}

      {!(threePane && analysis) && step === 1 && (
        <section className="card" aria-label="Paste a request">
          {walkthroughOpen && (
            <div
              role="region"
              aria-label="Quick start guide"
              className="mb-3 flex flex-wrap items-start justify-between gap-2 rounded-lg border border-zinc-300 bg-[#f6f6f7] p-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            >
              <div>
                <p className="font-extrabold">Quick guide (first run):</p>
                <p className="muted mt-0.5">
                  1. Paste text or drop a screenshot/PDF &rarr; 2. Tap yellow highlights to clarify vague words &rarr; 3. Share a client link or merge replies &rarr; 4. Copy a scope-safe brief.
                </p>
              </div>
              <button type="button" onClick={dismissWalkthrough} className="btn-ghost btn-sm">Got it</button>
            </div>
          )}
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="request" className="text-sm font-bold">Paste the client&rsquo;s request</label>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,audio/*,.txt,.md"
                className="hidden"
                aria-label="Upload screenshot, PDF, or voice note"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void extractFromFile(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loading || extracting}
                className="btn-ghost btn-sm"
              >
                {extracting ? "Reading file..." : "Upload screenshot / PDF"}
              </button>
            </div>
          </div>
          <div
            onDragOver={(e) => { e.preventDefault(); setDraggingFile(true); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDraggingFile(false); }}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingFile(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void extractFromFile(file);
            }}
            className={`relative rounded-lg ${draggingFile ? "ring-2 ring-black dark:ring-white" : ""}`}
          >
            <textarea
              id="request"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) {
                  setError("");
                  setFailedAction(null);
                }
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && text.trim().length >= 5 && !loading && !extracting) {
                  e.preventDefault();
                  void run();
                }
              }}
              readOnly={loading || extracting}
              rows={11}
              maxLength={4000}
              placeholder="Paste text here, or drop a WhatsApp screenshot, PDF, or voice note. Example: Hi, need a modern website for my bakery, simple, with online ordering. Want it ASAP. Budget is flexible."
              className="field min-h-[240px] resize-none lg:min-h-[300px]"
            />
            {(extracting || loading) && (
              <LoadingAnimation
                stageIndex={progressStage}
                title={extracting ? "Reading uploaded file..." : "Analysing request with Gemini..."}
                subtitle={
                  extracting
                    ? "Extracting text from your screenshot, PDF, or audio note (up to 60s for large PDFs)."
                    : "Checking confirmed details, vague wording, conflicts, and clarity score."
                }
              />
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label htmlFor="ptype" className="text-xs font-bold">Project type</label>
              <select id="ptype" value={type} onChange={(e) => setType(e.target.value as ProjectType | "auto")} className="field !w-auto">
                <option value="auto">Auto-detect</option>
                {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={loadSample} disabled={loading || extracting} className="btn-ghost">Try a sample request</button>
              <button type="button" onClick={run} disabled={loading || extracting || text.trim().length < 5} className="btn">
                {loading ? "Analysing..." : "Analyse request"}
              </button>
            </div>
          </div>
          <p className="muted mt-1.5 hidden text-[11px] sm:block">Tip: Press Ctrl+Enter to analyse quickly.</p>
          {extractNotice && <p role="status" aria-live="polite" className="notice mt-2 bg-green-50 text-xs text-green-800 dark:bg-green-950 dark:text-green-300">{extractNotice}</p>}
          {error && (
            <div role="alert" className="notice mt-2 flex flex-wrap items-center justify-between gap-2 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
              <span>{error}</span>
              {failedAction && (
                <button
                  type="button"
                  onClick={() => {
                    if (failedAction === "extract" && lastUploadRef.current) void extractFromFile(lastUploadRef.current);
                    else void run();
                  }}
                  className="btn-ghost btn-sm !border-red-700 !text-red-700 dark:!border-red-400 dark:!text-red-300"
                >
                  Retry
                </button>
              )}
            </div>
          )}
          {analysis && (
            <p className="muted mt-2.5 text-xs">You already have results. <button type="button" onClick={() => setStep(2)} className="font-bold underline">Go back to the review</button></p>
          )}
          {!analysis && history.length > 0 && (
            <p className="muted mt-2.5 text-xs">
              You have {history.length} saved {history.length === 1 ? "draft" : "drafts"} in this browser.{" "}
              <button type="button" onClick={() => setHistoryOpen(true)} className="font-bold underline">View draft history</button>
            </p>
          )}
        </section>
      )}

      {!(threePane && analysis) && step === 2 && analysis && visible && score && risk && (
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
              <span className={`tag ${readyToSend ? "tag-confirmed" : "tag-unclear"} !px-2 !py-0.5 !text-xs`}>
                <StatusIcon kind={readyToSend ? "ok" : "warn"} />
                Clarity: {clarityPct}% &ndash; {readyToSend ? "Ready to send" : "Not ready yet"}
              </span>
              <span className={`tag ${risk.level === "Low" ? "tag-confirmed" : risk.level === "Medium" ? "tag-unclear" : "tag-missing"} !px-2 !py-0.5 !text-xs`}>
                <StatusIcon kind={risk.level === "Low" ? "ok" : risk.level === "Medium" ? "warn" : "bad"} />
                Scope risk: {risk.level}
              </span>
              {visible.flags.length > 0 && (
                <button type="button" onClick={() => setShowFlags(!showFlags)} className="ml-auto text-xs font-bold underline" aria-expanded={showFlags}>
                  {showFlags ? "Hide conflicts" : `Show conflicts (${visible.flags.length})`}
                </button>
              )}
            </div>
            <p className="muted mt-1 text-xs" aria-label="Scope risk reason">{risk.reason}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="tag tag-unclear"><StatusIcon kind="warn" />{counts.unclear} unclear</span>
              <span className="tag tag-missing"><StatusIcon kind="bad" />{counts.missing} missing</span>
              <span className="tag tag-confirmed"><StatusIcon kind="ok" />{counts.confirmed} already clear</span>
              <span className="muted sm:ml-auto">
                <span className="font-bold text-green-700 dark:text-green-400">Green</span> = clearly stated.{" "}
                <span className="font-bold text-yellow-600 dark:text-yellow-400">Yellow</span> = vague. Tap a highlight to clarify.
              </span>
            </div>
            {showFlags && <div className="mt-2.5"><FlagsPanel flags={visible.flags} onDismiss={(id) => setDismissed([...dismissed, id])} /></div>}
          </section>

          <div className="grid min-w-0 gap-3 lg:grid-cols-12">
            <section className="card flex min-w-0 flex-col lg:col-span-5 lg:h-[calc(100vh-270px)] lg:min-h-[300px]" aria-label="Original request">
              <h2 className="mb-2 shrink-0 text-sm font-extrabold">Original request</h2>
              <div className="min-h-0 flex-1 lg:overflow-y-auto lg:pr-1">
                <HighlightedText text={shownText} items={analysis.items.filter((i) => i.origin !== "reply")} activeId={activeId} onSelect={select} onClarify={clarifyHighlight} />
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

      {!(threePane && analysis) && step === 3 && analysis && (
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
                  onPick={pick}
                  onType={typeAnswer}
                  onClear={clearAnswer}
                />
              </div>
              <div className="mt-2.5 flex shrink-0 flex-wrap items-center gap-2 border-t border-zinc-200 pt-2.5 dark:border-zinc-800">
                <button type="button" onClick={applyTyped} disabled={applying || !questions.some((q) => (typed[q.id] ?? "").trim())} className="btn">
                  {applying ? "Tidying..." : "Use my typed answers"}
                </button>
                <CopyButton label="Copy questions" ghost getText={() => questionsToText(openQuestions)} disabled={openQuestions.length === 0} />
              </div>
            </section>

            <div className="min-w-0 space-y-3 lg:col-span-4 lg:max-h-[calc(100vh-170px)] lg:overflow-y-auto lg:pr-1">
              <AskClient
                openCount={openQuestions.length}
                getEmail={() => questionsAsEmail(analysis, openQuestions)}
                getChat={() => questionsAsChat(openQuestions)}
                hasContext={Boolean(shownText)}
                linkResult={clientLink}
                onCreateLink={createClientLink}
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

      {!(threePane && analysis) && step === 4 && analysis && (
        <div
          className="space-y-3"
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
              if (e.shiftKey && redoStack.length) {
                e.preventDefault();
                redoBrief();
              } else if (!e.shiftKey && undoStack.length) {
                e.preventDefault();
                undoBrief();
              }
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y" && redoStack.length) {
              e.preventDefault();
              redoBrief();
            }
          }}
        >
          <div className="grid min-w-0 gap-3 lg:grid-cols-12 print:block">
            <section className="card flex min-w-0 flex-col lg:col-span-7 lg:h-[calc(100vh-170px)] lg:min-h-[380px] print:h-auto print:overflow-visible" aria-label="Draft brief">
              <div className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold">Your draft brief</h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={undoBrief} disabled={!undoStack.length} className="btn-ghost btn-sm print:hidden" title="Undo (Ctrl+Z)">Undo</button>
                  <button type="button" onClick={redoBrief} disabled={!redoStack.length} className="btn-ghost btn-sm print:hidden" title="Redo (Ctrl+Shift+Z)">Redo</button>
                  <button type="button" onClick={() => saveManualSnapshot()} className="btn-ghost btn-sm print:hidden">
                    {snapshotFeedback || "Save snapshot"}
                  </button>
                  <CopyButton label="Copy brief" getText={() => briefToText(analysis, fields, outOfScope)} />
                </div>
              </div>
              <div className="min-h-0 flex-1 space-y-3 lg:overflow-y-auto lg:pr-1 print:overflow-visible">
                <div className="grid gap-2 sm:grid-cols-2">
                  {fields.map((f, idx) => (
                    <div key={f.key}>
                      <label htmlFor={`f-${f.key}`} className="mb-0.5 block text-xs font-bold">{f.label}</label>
                      <AutoTextarea
                        id={`f-${f.key}`}
                        value={f.value}
                        onChange={(e) => {
                          pushUndoSnapshot();
                          setFields(fields.map((x, j) => (j === idx ? { ...x, value: e.target.value } : x)));
                        }}
                        className={`field !text-[13px] !leading-snug ${f.value === TBC ? "text-red-700 dark:text-red-400" : ""}`}
                      />
                      {f.note && <p className="muted text-[11px]">{f.note}</p>}
                    </div>
                  ))}
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold">Deliverables checklist</h3>
                    <CopyButton label="Copy checklist" getText={() => `DELIVERABLES CHECKLIST\n${effectiveChecklist}`} />
                  </div>
                  <AutoTextarea
                    aria-label="Deliverables checklist"
                    value={effectiveChecklist}
                    onChange={(e) => {
                      pushUndoSnapshot();
                      setChecklist(e.target.value);
                      setChecklistEdited(true);
                    }}
                    className="field min-h-[76px] !text-[13px] !leading-snug"
                  />
                </div>
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-extrabold">Not included unless added separately</h3>
                      {outOfScopeEdited && (
                        <button
                          type="button"
                          onClick={() => {
                            pushUndoSnapshot();
                            setOutOfScopeEdited(false);
                            setCustomOutOfScope("");
                          }}
                          className="text-xs font-bold underline"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <CopyButton label="Copy exclusions" getText={() => `NOT INCLUDED UNLESS ADDED SEPARATELY\n${outOfScope}`} />
                  </div>
                  <AutoTextarea
                    aria-label="Not included unless added separately"
                    value={outOfScope}
                    onChange={(e) => {
                      pushUndoSnapshot();
                      setCustomOutOfScope(e.target.value);
                      setOutOfScopeEdited(true);
                    }}
                    className="field min-h-[76px] !text-[13px] !leading-snug"
                  />
                  <p className="muted mt-1 text-[11px]">Auto-filled from unresolved &ldquo;To be confirmed&rdquo; items and flagged scope conflicts.</p>
                </div>
              </div>
            </section>

            <div className="flex min-w-0 flex-col gap-3 lg:col-span-5 lg:h-[calc(100vh-170px)] lg:min-h-[380px] print:mt-4 print:h-auto">
              <div className="flex min-h-0 flex-1 flex-col [&>section]:flex-1">
                <BeforeAfter
                  before={shownText}
                  after={finalMessage(analysis, fields, tone)}
                  tone={tone}
                  onToneChange={setTone}
                />
              </div>
              <div className="shrink-0">
                <ExportPanel
                  getScope={() => scopeSummary(analysis, fields)}
                  getMarkdown={() => briefToMarkdown(analysis, fields, effectiveChecklist, openQuestions, outOfScope)}
                />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 print:hidden">
            <button type="button" onClick={() => goToStep(3)} className="btn-ghost">Back to clarify</button>
            <button type="button" onClick={startFresh} className="btn">New request</button>
          </div>
        </div>
      )}

      {threePane && analysis && visible && risk && (
        <section aria-label="Three-pane workspace" className="hidden gap-3 xl:grid xl:grid-cols-12">
          <div className="card flex h-[calc(100vh-165px)] min-w-0 flex-col xl:col-span-4">
            <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold">1. Original request</h2>
              {visible.flags.length > 0 && (
                <button type="button" onClick={() => setShowFlags(!showFlags)} className="text-xs font-bold underline">
                  {showFlags ? "Hide conflicts" : `Conflicts (${visible.flags.length})`}
                </button>
              )}
            </div>
            {showFlags && <div className="mb-2 shrink-0"><FlagsPanel flags={visible.flags} onDismiss={(id) => setDismissed([...dismissed, id])} /></div>}
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <HighlightedText text={shownText} items={analysis.items.filter((i) => i.origin !== "reply")} activeId={activeId} onSelect={select} onClarify={clarifyHighlight} />
            </div>
          </div>

          <div className="card flex h-[calc(100vh-165px)] min-w-0 flex-col xl:col-span-4">
            <h2 className="mb-2 shrink-0 text-sm font-extrabold">2. Review &amp; clarify ({openQuestions.length} open)</h2>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
              <QuestionsPanel
                questions={questions}
                answers={answers}
                typed={typed}
                notes={notes}
                labelFor={labelFor}
                onPick={pick}
                onType={typeAnswer}
                onClear={clearAnswer}
              />
              <AskClient
                openCount={openQuestions.length}
                getEmail={() => questionsAsEmail(analysis, openQuestions)}
                getChat={() => questionsAsChat(openQuestions)}
                hasContext={Boolean(shownText)}
                linkResult={clientLink}
                onCreateLink={createClientLink}
              />
              <ReplyMerge
                reply={reply} setReply={setReply} onMerge={merge} merging={merging} error={mergeError}
                changes={analysis.changes ?? []} mergedReply={mergedReply}
                replyItems={analysis.items.filter((i) => i.origin === "reply")}
                activeId={activeId} onSelect={select}
              />
            </div>
          </div>

          <div className="card flex h-[calc(100vh-165px)] min-w-0 flex-col xl:col-span-4">
            <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-1.5">
              <h2 className="text-sm font-extrabold">3. Live draft</h2>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={undoBrief} disabled={!undoStack.length} className="btn-ghost btn-sm">Undo</button>
                <button type="button" onClick={() => saveManualSnapshot()} className="btn-ghost btn-sm">{snapshotFeedback || "Snapshot"}</button>
                <CopyButton label="Copy brief" getText={() => briefToText(analysis, fields, outOfScope)} />
              </div>
            </div>
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {fields.map((f, idx) => (
                <div key={f.key}>
                  <label htmlFor={`tp-${f.key}`} className="mb-0.5 block text-xs font-bold">{f.label}</label>
                  <AutoTextarea
                    id={`tp-${f.key}`}
                    value={f.value}
                    onChange={(e) => {
                      pushUndoSnapshot();
                      setFields(fields.map((x, j) => (j === idx ? { ...x, value: e.target.value } : x)));
                    }}
                    className={`field !text-xs ${f.value === TBC ? "text-red-700 dark:text-red-400" : ""}`}
                  />
                </div>
              ))}
              <BeforeAfter before={shownText} after={finalMessage(analysis, fields, tone)} tone={tone} onToneChange={setTone} />
            </div>
          </div>
        </section>
      )}

      {analysis && (
        <div
          aria-label="Mobile navigation bar"
          className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-zinc-300 bg-[#fafafb]/95 px-3 py-2 backdrop-blur-sm dark:border-zinc-700 dark:bg-zinc-900/95 sm:hidden print:hidden"
        >
          <button
            type="button"
            disabled={step <= 1}
            onClick={() => goToStep(Math.max(1, step - 1) as Step)}
            className="btn-ghost flex-1 !px-2 !text-xs"
          >
            Back
          </button>
          <CopyButton
            label="Copy"
            ghost
            getText={() =>
              step === 3
                ? questionsToText(openQuestions)
                : step === 4
                ? finalMessage(analysis, fields, tone)
                : briefToText(analysis, fields, outOfScope)
            }
          />
          <button
            type="button"
            onClick={() => {
              if (step < 4) goToStep((step + 1) as Step);
              else startFresh();
            }}
            className="btn flex-1 !px-2 !text-xs"
          >
            {step < 4 ? "Next" : "New"}
          </button>
        </div>
      )}
    </main>
  );
}
