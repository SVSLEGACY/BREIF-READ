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
import VoiceWaveIcon from "@/components/VoiceWaveIcon";
import FlagsPanel from "@/components/FlagsPanel";
import HighlightedText from "@/components/HighlightedText";
import QuestionsPanel from "@/components/QuestionsPanel";
import ReplyMerge from "@/components/ReplyMerge";
import ReviewList from "@/components/ReviewList";
import { briefToText, buildBrief, buildOutOfScope, NOTE_ALSO, NOTE_PICKED, NOTE_TYPED, questionsToText, syncChecklistWithFields, TBC, type BriefField } from "@/lib/brief";
import { encodeClarifyLink, type EncodeClarifyResult } from "@/lib/clarifyLink";
import { finalMessage, type FinalTone } from "@/lib/final";
import { isUnconfirmedValue, LANG_LABELS, TBC_BY_LANG, toAppLang, TYPE_LABEL_BY_LANG, UI_STRINGS, type AppLang } from "@/lib/i18n";
import { buildDraftTitle, clearHistory, deleteHistoryEntry, loadHistory, saveHistoryEntry, type DraftSnapshot } from "@/lib/history";
import { appendBriefSnapshot, createBriefSnapshot, type BriefSnapshot } from "@/lib/snapshots";
import { briefToMarkdown, questionsAsChat, questionsAsEmail, scopeSummary } from "@/lib/exports";
import type { AnswerResult } from "@/lib/answers";
import { detectScriptLanguage } from "@/lib/rules";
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

type SpeechRecognitionAlternativeLike = { transcript?: string; confidence?: number };
type SpeechRecognitionEventLike = {
  results: ArrayLike<{
    isFinal: boolean;
    length?: number;
    [index: number]: SpeechRecognitionAlternativeLike | undefined;
  }>;
};

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function mergeSpokenSegments(prev: string, next: string): string {
  const a = prev.trim();
  const b = next.trim();
  if (!a) return b;
  if (!b) return a;
  const wa = a.split(/\s+/);
  const wb = b.split(/\s+/);
  const maxOverlap = Math.min(4, wa.length, wb.length);
  for (let n = maxOverlap; n >= 1; n -= 1) {
    const tail = wa.slice(-n).join(" ").toLowerCase();
    const head = wb.slice(0, n).join(" ").toLowerCase();
    if (tail === head) {
      return [...wa, ...wb.slice(n)].join(" ");
    }
  }
  return `${a} ${b}`;
}

function cleanLiveText(s: string): string {
  return s.replace(/[ \t]{2,}/g, " ").replace(/\s+([,.;!?])/g, "$1").trim();
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  const ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return typeof ctor === "function" ? (ctor as new () => SpeechRecognitionLike) : null;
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
  const [detectedLang, setDetectedLang] = useState<{ code: string; name: string } | null>(null);
  const [outputLang, setOutputLang] = useState<AppLang>("en");
  const [draggingFile, setDraggingFile] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordCancelRef = useRef(false);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const requestTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const recordingActiveRef = useRef(false);
  const preRecordTextRef = useRef("");
  const committedDictationRef = useRef("");
  const lastTurnFinalRef = useRef("");
  const liveDictatedRef = useRef("");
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
  const runRef = useRef<() => void>(() => {});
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
    const nextText = SAMPLES[sampleIdx % SAMPLES.length].text;
    setText(nextText);
    setError("");
    setFailedAction(null);
    setExtractNotice("");
    setDetectedLang(null);
    setOutputLang("en");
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

  function stopLiveSpeechRecognition(abort = false) {
    const sr = speechRecRef.current;
    speechRecRef.current = null;
    if (!sr) return;
    sr.onresult = null;
    sr.onerror = null;
    sr.onend = null;
    try {
      if (abort) sr.abort();
      else sr.stop();
    } catch {
      // Ignore browser speech stop race
    }
  }

  function startLiveSpeechRecognition() {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    stopLiveSpeechRecognition(true);
    try {
      const sr = new Ctor();
      sr.continuous = true;
      sr.interimResults = true;
      sr.maxAlternatives = 3;
      const langLocale: Record<AppLang, string> = {
        en: typeof navigator !== "undefined" && navigator.language ? navigator.language : "en-IN",
        hi: "hi-IN",
        mr: "mr-IN",
        ta: "ta-IN",
        bn: "bn-IN",
      };
      sr.lang = langLocale[outputLang] ?? "en-IN";
      sr.onresult = (ev) => {
        if (!recordingActiveRef.current) return;
        const finalParts: string[] = [];
        const interimParts: string[] = [];
        for (let i = 0; i < ev.results.length; i += 1) {
          const item = ev.results[i];
          if (!item) continue;
          let best = item[0]?.transcript ?? "";
          let bestConf = typeof item[0]?.confidence === "number" ? item[0].confidence : -1;
          const altLen = typeof item.length === "number" ? item.length : 1;
          for (let j = 1; j < altLen; j += 1) {
            const alt = item[j];
            if (alt?.transcript && typeof alt.confidence === "number" && alt.confidence > bestConf) {
              best = alt.transcript;
              bestConf = alt.confidence;
            }
          }
          const cleanChunk = best.trim();
          if (!cleanChunk) continue;
          if (item.isFinal) finalParts.push(cleanChunk);
          else interimParts.push(cleanChunk);
        }
        lastTurnFinalRef.current = cleanLiveText(finalParts.join(" "));
        const turnMerged = mergeSpokenSegments(lastTurnFinalRef.current, cleanLiveText(interimParts.join(" ")));
        const spoken = mergeSpokenSegments(committedDictationRef.current, turnMerged);
        liveDictatedRef.current = spoken;
        const prefix = preRecordTextRef.current;
        const combined = (prefix && spoken ? `${prefix}\n${spoken}` : spoken || prefix).slice(0, 4000);
        setText(combined);
        requestAnimationFrame(() => {
          const ta = requestTextareaRef.current;
          if (ta) ta.scrollTop = ta.scrollHeight;
        });
      };
      sr.onerror = (ev) => {
        if (ev?.error === "not-allowed" || ev?.error === "service-not-allowed") {
          stopLiveSpeechRecognition(true);
        }
      };
      sr.onend = () => {
        if (!recordingActiveRef.current) return;
        if (lastTurnFinalRef.current) {
          committedDictationRef.current = mergeSpokenSegments(committedDictationRef.current, lastTurnFinalRef.current);
          lastTurnFinalRef.current = "";
        }
        startLiveSpeechRecognition();
      };
      speechRecRef.current = sr;
      sr.start();
    } catch {
      // Live browser speech preview is optional; MediaRecorder + server STT remain active
    }
  }

  function cleanupRecorder() {
    recordingActiveRef.current = false;
    stopLiveSpeechRecognition(true);
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    mediaStreamRef.current = null;
    mediaRecorderRef.current = null;
    setRecording(false);
    setRecordingSec(0);
  }

  function stopVoiceRecording(cancel = false) {
    recordingActiveRef.current = false;
    stopLiveSpeechRecognition(cancel);
    recordCancelRef.current = cancel;
    if (cancel) {
      setText(preRecordTextRef.current);
      liveDictatedRef.current = "";
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      try {
        rec.stop();
        return;
      } catch {
        // Fall through to cleanup
      }
    }
    cleanupRecorder();
  }

  async function startVoiceRecording() {
    if (loading || extracting || recording) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Microphone recording is not supported in this browser. Try Chrome/Edge or upload an audio file.");
      return;
    }
    setError("");
    setFailedAction(null);
    setExtractNotice("");
    preRecordTextRef.current = text.trim();
    committedDictationRef.current = "";
    lastTurnFinalRef.current = "";
    liveDictatedRef.current = "";
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
          },
        });
      } catch (constraintErr) {
        const errName = constraintErr instanceof DOMException ? constraintErr.name : "";
        if (errName === "OverconstrainedError" || errName === "TypeError") {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } else {
          throw constraintErr;
        }
      }
      const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
      const pickedMime =
        typeof MediaRecorder.isTypeSupported === "function"
          ? candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? ""
          : "";
      let recorder: MediaRecorder;
      try {
        recorder = pickedMime
          ? new MediaRecorder(stream, { mimeType: pickedMime, audioBitsPerSecond: 64000 })
          : new MediaRecorder(stream, { audioBitsPerSecond: 64000 });
      } catch {
        recorder = pickedMime ? new MediaRecorder(stream, { mimeType: pickedMime }) : new MediaRecorder(stream);
      }
      recordChunksRef.current = [];
      recordCancelRef.current = false;
      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const cancelled = recordCancelRef.current;
        const liveText = liveDictatedRef.current.trim();
        const basePrefix = preRecordTextRef.current;
        const rawMime = recorder.mimeType || pickedMime || "audio/webm";
        const cleanMime = rawMime.split(";")[0].trim() || "audio/webm";
        const ext = cleanMime.includes("mp4") ? "m4a" : cleanMime.includes("ogg") ? "ogg" : "webm";
        const chunks = [...recordChunksRef.current];
        recordChunksRef.current = [];
        cleanupRecorder();
        if (cancelled) return;
        const blob = new Blob(chunks, { type: cleanMime });
        if (blob.size === 0) {
          if (!liveText) setError("No audio was captured. Speak clearly and try again.");
          return;
        }
        const recordedFile = new File([blob], `voice-note.${ext}`, { type: cleanMime });
        void extractFromFile(recordedFile, { keepLiveText: liveText, preRecordPrefix: basePrefix });
      };

      recordingActiveRef.current = true;
      recorder.start(250);
      setRecording(true);
      setRecordingSec(0);
      startLiveSpeechRecognition();
      let secs = 0;
      recordTimerRef.current = setInterval(() => {
        secs += 1;
        setRecordingSec(secs);
        if (secs >= 90) stopVoiceRecording(false);
      }, 1000);
    } catch (e) {
      cleanupRecorder();
      const name = e instanceof DOMException ? e.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setError("Microphone access was blocked. Allow microphone permission in your browser or upload an audio file.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setError("No microphone was detected on this device. You can still upload a voice note file.");
      } else {
        setError(e instanceof Error ? e.message : "Could not start microphone recording.");
      }
    }
  }

  function startFresh() {
    stopVoiceRecording(true);
    setSessionId(null);
    setSnapshots([]);
    setSnapshotFeedback("");
    setThreePane(false);
    setText("");
    setType("auto");
    setError("");
    setFailedAction(null);
    setExtractNotice("");
    setDetectedLang(null);
    setOutputLang("en");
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

  async function extractFromFile(rawFile: File, voiceCtx?: { keepLiveText?: string; preRecordPrefix?: string }) {
    lastUploadRef.current = rawFile;
    setError("");
    setFailedAction(null);
    setExtractNotice("");
    setDetectedLang(null);
    if (rawFile.type === "text/plain" || /\.(txt|md)$/i.test(rawFile.name)) {
      try {
        const rawText = (await rawFile.text()).trim();
        if (!rawText) throw new Error("The uploaded text file is empty.");
        const trimmed = rawText.slice(0, 4000);
        setText(trimmed);
        const lang = detectScriptLanguage(trimmed);
        setDetectedLang({ code: lang.code, name: lang.label });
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
      const data = await readJson<{ text: string; truncated?: boolean; sourceNote?: string; language?: string; languageName?: string }>(res);
      if (!res.ok) throw new Error(data.error || "Could not read that file.");
      const prefix = voiceCtx?.preRecordPrefix?.trim() ?? "";
      const finalText = (prefix ? `${prefix}\n${data.text}` : data.text).slice(0, 4000);
      setText(finalText);
      if (data.language && data.language !== "und") {
        setDetectedLang({ code: data.language, name: data.languageName || data.language.toUpperCase() });
      }
      const noteBits = [data.sourceNote || file.name];
      if (data.truncated || finalText.length >= 4000) noteBits.push("trimmed to 4,000 characters");
      setExtractNotice(`Extracted from ${noteBits.join(" — ")}. Review below, then click Analyse request.`);
    } catch (e) {
      if (voiceCtx?.keepLiveText) {
        const prefix = voiceCtx.preRecordPrefix?.trim() ?? "";
        const preserved = (prefix ? `${prefix}\n${voiceCtx.keepLiveText}` : voiceCtx.keepLiveText).slice(0, 4000);
        setText(preserved);
        const fallbackLang = detectScriptLanguage(voiceCtx.keepLiveText);
        if (fallbackLang.code !== "en") setDetectedLang({ code: fallbackLang.code, name: fallbackLang.label });
        setExtractNotice("Kept your live voice transcription. Review below, then click Analyse request.");
      } else {
        setFailedAction("extract");
        setError(e instanceof Error ? e.message : "Could not read that file.");
      }
    } finally {
      clearTimeout(t1);
      setExtracting(false);
    }
  }

  function restoreDraft(entry: DraftSnapshot) {
    stopVoiceRecording(true);
    setDetectedLang(null);
    setUndoStack([]);
    setRedoStack([]);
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
    setOutputLang(toAppLang(entry.outputLang));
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
        body: JSON.stringify({ text, projectType: type, outputLang }),
      });
      const data = await readJson<Analysis>(res);
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      const a = data as Analysis;
      const b = buildBrief(a, outputLang);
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
        outOfScope: buildOutOfScope(b.fields, a.flags, outputLang),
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
        body: JSON.stringify({ request: shownText, reply, analysis: base, outputLang }),
      });
      const data = await readJson<Analysis>(res);
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      const m = data as Analysis;
      const nb = buildBrief(m, outputLang);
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
      const nextEffectiveChecklist = checklistEdited ? nextChecklist : syncChecklistWithFields(nextChecklist, nextFields, outputLang);
      const nextQuestions = m.questions;
      const nextAnswers = Object.fromEntries(Object.entries(answers).filter(([id]) => nextQuestions.some((q) => q.id === id)));
      const nextAnswered = new Set<Topic>();
      for (const q of nextQuestions) if (q.topic && nextAnswers[q.id] && nextAnswers[q.id] !== "Not sure" && nextAnswers[q.id] !== UI_STRINGS[outputLang].notSureLabel) nextAnswered.add(q.topic);
      for (const f of nextFields) if (!isUnconfirmedValue(f.value)) nextAnswered.add(f.key as Topic);
      const nextOos = outOfScopeEdited
        ? customOutOfScope
        : buildOutOfScope(nextFields, m.flags.filter((f) => !dismissed.includes(f.id)), outputLang);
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
    const notSure = UI_STRINGS[outputLang].notSureLabel;
    const isSkipOpt = option === "Not sure" || option === notSure;
    if (answers[q.id] === option) {
      dropAnswer(q.id);
      if (!isSkipOpt) restoreField(q.topic);
      return;
    }
    setNotes((n) => { const { [q.id]: _x, ...rest } = n; void _x; return rest; });
    setTyped((t) => ({ ...t, [q.id]: "" }));
    setAnswers({ ...answers, [q.id]: option });
    if (q.topic) {
      if (isSkipOpt) restoreField(q.topic);
      else setFields(fields.map((f) => (f.key === q.topic ? { ...f, value: option, note: NOTE_PICKED } : f)));
    }
  }

  function clearAnswer(q: Question) {
    setClientLink(null);
    const notSure = UI_STRINGS[outputLang].notSureLabel;
    const had = answers[q.id];
    dropAnswer(q.id);
    setTyped((t) => ({ ...t, [q.id]: "" }));
    if (had && had !== "Not sure" && had !== notSure) restoreField(q.topic);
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
          outputLang,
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
          if (f && isUnconfirmedValue(f.value)) nextFields = nextFields.map((x) => (x.key === a.topic ? { ...x, value: a.value, note: NOTE_ALSO } : x));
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
        const notSure = UI_STRINGS[outputLang].notSureLabel;
        for (const q of questions) if (q.topic && nextAnswers[q.id] && nextAnswers[q.id] !== "Not sure" && nextAnswers[q.id] !== notSure) nextAnswered.add(q.topic);
        for (const f of nextFields) if (!isUnconfirmedValue(f.value)) nextAnswered.add(f.key as Topic);
        const nextChecklist = checklistEdited ? checklist : syncChecklistWithFields(checklist, nextFields, outputLang);
        const nextOos = outOfScopeEdited
          ? customOutOfScope
          : buildOutOfScope(nextFields, visible?.flags ?? analysis.flags, outputLang);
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

  const detectedPromptLang: AppLang = useMemo(() => {
    if (text.trim().length < 5) return "en";
    const byText = toAppLang(detectScriptLanguage(text).code);
    if (byText !== "en") return byText;
    if (detectedLang?.code) {
      const fromUpload = toAppLang(detectedLang.code);
      if (fromUpload !== "en") return fromUpload;
    }
    return "en";
  }, [text, detectedLang]);

  useEffect(() => {
    if (outputLang !== "en" && detectedPromptLang !== outputLang && !analysis) {
      setOutputLang("en");
    }
  }, [detectedPromptLang, outputLang, analysis]);

  const answeredTopics = useMemo(() => {
    const t = new Set<Topic>();
    const notSure = UI_STRINGS[outputLang].notSureLabel;
    for (const q of questions) if (q.topic && answers[q.id] && answers[q.id] !== "Not sure" && answers[q.id] !== notSure) t.add(q.topic);
    for (const f of fields) if (!isUnconfirmedValue(f.value)) t.add(f.key as Topic);
    return [...t];
  }, [questions, answers, fields, outputLang]);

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
    () => (visible ? computeRisk(visible, answeredTopics, fields, outputLang) : null),
    [visible, answeredTopics, fields, outputLang],
  );
  const readyToSend = useMemo(
    () => (visible ? isReadyToSend(visible.items, visible.projectType, answeredTopics, fields) : false),
    [visible, answeredTopics, fields],
  );
  const ui = UI_STRINGS[outputLang];
  const openQuestions = questions.filter((q) => !answers[q.id] || answers[q.id] === "Not sure" || answers[q.id] === ui.notSureLabel);
  const effectiveChecklist = useMemo(
    () => (checklistEdited ? checklist : syncChecklistWithFields(checklist, fields, outputLang)),
    [checklist, checklistEdited, fields, outputLang],
  );
  const autoOutOfScope = useMemo(
    () => (visible ? buildOutOfScope(fields, visible.flags, outputLang) : ""),
    [fields, visible, outputLang],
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
      cleanupRecorder();
    };
  }, []);

  runRef.current = () => {
    if (text.trim().length >= 5 && !loading && !extracting && !recording) {
      void run();
    }
  };

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (step !== 1 || threePane || historyOpen) return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === "Enter" || e.code === "Enter" || e.key === "NumpadEnter")) {
        e.preventDefault();
        runRef.current();
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [step, threePane, historyOpen]);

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
      outputLang,
      snapshots,
    });
    setHistory(updated);
  }, [
    sessionId, base, analysis, hasScore, clarityPct, step, text, shownText, type,
    fields, baseFields, effectiveChecklist, checklistEdited, outOfScope, outOfScopeEdited,
    questions, answers, typed, notes, dismissed, mergedReply, replyTopics, tone, outputLang, snapshots,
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
      lang: outputLang,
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
    <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap print:hidden">
      <button type="button" onClick={() => goToStep(back.to)} className="btn-ghost flex-1 sm:flex-none">{back.label}</button>
      {next && <button type="button" onClick={() => goToStep(next.to)} className="btn flex-1 sm:flex-none">{next.label}</button>}
    </div>
  );

  return (
    <main className={`mx-auto max-w-7xl px-3 py-2 sm:px-6 ${analysis ? "pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:pb-4" : "pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-4"}`}>
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed inset-x-3 z-50 rounded-lg border border-ink bg-ink px-3 py-2 text-center text-xs font-bold text-white shadow-lg dark:border-ink-pale dark:bg-ink-pale dark:text-ink sm:inset-x-auto sm:bottom-4 sm:right-4 sm:text-left print:hidden ${
            analysis ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom))]" : "bottom-[max(1rem,env(safe-area-inset-bottom))]"
          }`}
        >
          {toast}
        </div>
      )}
      <header className="glass-nav mb-2.5 flex items-center justify-between gap-1.5 px-2.5 py-2 sm:gap-3 sm:px-4 print:mb-2 print:border-0 print:px-0 print:py-0">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h1 className="whitespace-nowrap text-lg font-extrabold leading-tight tracking-tight sm:text-3xl">BriefReady</h1>
          <p className="muted hidden text-xs sm:inline sm:text-sm print:hidden">Turn a vague client request into a clear brief.</p>
          <p className="hidden text-sm print:block">Project brief (draft). Fields marked &ldquo;To be confirmed&rdquo; were not stated in the request.</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 print:hidden">
          <button type="button" onClick={() => setHistoryOpen(true)} className="btn-ghost btn-sm whitespace-nowrap !px-2.5 sm:!px-3">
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

      <div id="workflow">
      {!(threePane && analysis) && <Stepper step={step} unlocked={!!analysis} onGo={goToStep} lang={outputLang} />}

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
        <>
        <section className="card" aria-label="Paste a request">
          {walkthroughOpen && (
            <div
              role="region"
              aria-label="Quick start guide"
              className="glass-sub mb-3 flex flex-col items-stretch justify-between gap-2 p-3 text-[13px] sm:flex-row sm:items-start"
            >
              <div>
                <p className="font-bold">How this works:</p>
                <p className="muted mt-0.5">
                  Paste what the client wrote. BriefReady marks the vague parts in yellow. Answer the questions yourself or send them to your client, then copy the finished brief.
                </p>
              </div>
              <button type="button" onClick={dismissWalkthrough} className="btn-ghost btn-sm w-full shrink-0 sm:w-auto">Got it</button>
            </div>
          )}
          <div className="mb-3 flex flex-col items-stretch justify-between gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <label htmlFor="request" className="text-[15px] font-bold">Paste the client&rsquo;s request</label>
            <div className="grid grid-cols-2 items-stretch gap-2 sm:flex sm:flex-wrap sm:items-center">
              {detectedLang && (
                <span data-testid="detected-language" className="tag tag-plain col-span-2 justify-self-start !px-2 !py-0.5 !text-[11px] sm:col-span-1">
                  Language: {detectedLang.name} ({detectedLang.code})
                </span>
              )}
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
                disabled={loading || extracting || recording}
                className="btn-ghost btn-sm px-2.5 text-center leading-tight sm:px-3"
              >
                {extracting ? "Reading file..." : "Upload screenshot / PDF"}
              </button>
              {!recording ? (
                <button
                  type="button"
                  onClick={() => { void startVoiceRecording(); }}
                  disabled={loading || extracting}
                  aria-label="Record voice note"
                  className="btn-ghost btn-sm gap-1.5 px-2.5 sm:px-3"
                >
                  <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10 3a2.5 2.5 0 0 0-2.5 2.5v4a2.5 2.5 0 0 0 5 0v-4A2.5 2.5 0 0 0 10 3Zm-5 6.5a5 5 0 0 0 10 0M10 14.5v2.5m-2.5 0h5" />
                  </svg>
                  <span>Record voice</span>
                </button>
              ) : (
                <div className="col-span-2 grid grid-cols-[1fr_auto] items-center gap-1.5 sm:flex" role="status" aria-live="polite">
                  <button
                    type="button"
                    onClick={() => stopVoiceRecording(false)}
                    aria-label="Stop and transcribe voice note"
                    className="btn-voice-stop gap-1.5"
                  >
                    <VoiceWaveIcon className="h-4 w-4 shrink-0 [&_path]:!stroke-current" />
                    <span>Stop ({Math.floor(recordingSec / 60)}:{String(recordingSec % 60).padStart(2, "0")})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stopVoiceRecording(true)}
                    aria-label="Cancel voice recording"
                    className="btn-ghost btn-sm"
                  >
                    Cancel
                  </button>
                </div>
              )}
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
            className={`relative rounded-xl ${draggingFile ? "ring-2 ring-ink dark:ring-ink-pale" : ""}`}
          >
            <textarea
              ref={requestTextareaRef}
              id="request"
              value={text}
              onChange={(e) => {
                const nextVal = e.target.value;
                setText(nextVal);
                if (detectedLang) setDetectedLang(null);
                const detectedNow = nextVal.trim().length >= 5 ? toAppLang(detectScriptLanguage(nextVal).code) : "en";
                if (outputLang !== "en" && detectedNow !== outputLang) {
                  setOutputLang("en");
                }
                if (error) {
                  setError("");
                  setFailedAction(null);
                }
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === "Enter" || e.code === "Enter" || e.key === "NumpadEnter") && text.trim().length >= 5 && !loading && !extracting && !recording) {
                  e.preventDefault();
                  void run();
                }
              }}
              readOnly={loading || extracting}
              rows={6}
              maxLength={4000}
              placeholder={
                recording
                  ? "Listening — speak naturally, your words will appear and update here live..."
                  : "Paste text here, or drop a WhatsApp screenshot, PDF, or record a voice note. Example: Hi, need a modern website for my bakery, simple, with online ordering. Want it ASAP. Budget is flexible."
              }
              className={`field prompt-glow min-h-[160px] resize-none !rounded-xl lg:min-h-[195px] ${recording ? "ring-2 ring-red-500/45 dark:ring-red-400/45" : ""}`}
            />
            {(extracting || loading) && (() => {
              const isAudio =
                extracting &&
                (Boolean(lastUploadRef.current?.type.startsWith("audio/")) ||
                  /\.(mp3|wav|ogg|m4a|aac|webm)$/i.test(lastUploadRef.current?.name ?? ""));
              return (
                <LoadingAnimation
                  stageIndex={progressStage}
                  title={
                    extracting
                      ? isAudio
                        ? "Polishing voice transcript..."
                        : "Reading uploaded file..."
                      : "Analysing request with Gemini..."
                  }
                  subtitle={
                    extracting
                      ? isAudio
                        ? "Refining punctuation, numbers, and original-language script with speech recognition."
                        : "Extracting text from your screenshot, PDF, or audio note (up to 60s for large PDFs)."
                      : "Checking confirmed details, vague wording, conflicts, and clarity score."
                  }
                />
              );
            })()}
          </div>
          <div className="mt-3.5 flex flex-col items-stretch justify-between gap-2.5 sm:mt-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
            <div className="flex items-center gap-2">
              <label htmlFor="ptype" className="shrink-0 text-[13px] font-bold">Project type</label>
              <select id="ptype" value={type} onChange={(e) => setType(e.target.value as ProjectType | "auto")} className="field min-h-[44px] flex-1 sm:min-h-0 sm:!w-auto sm:flex-none">
                <option value="auto">Auto-detect</option>
                {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <button type="button" onClick={loadSample} disabled={loading || extracting || recording} className="btn-ghost w-full sm:w-auto">Try a sample request</button>
              <button type="button" onClick={run} disabled={loading || extracting || recording || text.trim().length < 5} className="btn w-full sm:w-auto">
                {loading ? "Analysing..." : "Analyse request"}
              </button>
            </div>
          </div>
          {detectedPromptLang !== "en" && (
            <div
              role="region"
              aria-label="Language choice"
              className="glass-sub mt-3 flex flex-col items-stretch justify-between gap-2.5 p-3 text-[13px] sm:flex-row sm:flex-wrap sm:items-center"
            >
              <div>
                <p className="font-bold">
                  We detected {LANG_LABELS[detectedPromptLang].english} ({LANG_LABELS[detectedPromptLang].native}) in your request.
                </p>
                <p className="muted mt-0.5">
                  Would you like the review, follow-up questions, and final brief in {LANG_LABELS[detectedPromptLang].english} or in English?
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  aria-pressed={outputLang === detectedPromptLang}
                  onClick={() => setOutputLang(detectedPromptLang)}
                  className={`min-h-[44px] w-full rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors sm:min-h-0 sm:w-auto ${
                    outputLang === detectedPromptLang
                      ? "border-ink bg-ink text-white dark:border-ink-pale dark:bg-ink-pale dark:text-ink"
                      : "btn-ghost !py-1.5 !text-xs"
                  }`}
                >
                  Continue in {LANG_LABELS[detectedPromptLang].english} ({LANG_LABELS[detectedPromptLang].native})
                </button>
                <button
                  type="button"
                  aria-pressed={outputLang === "en"}
                  onClick={() => setOutputLang("en")}
                  className={`min-h-[44px] w-full rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors sm:min-h-0 sm:w-auto ${
                    outputLang === "en"
                      ? "border-ink bg-ink text-white dark:border-ink-pale dark:bg-ink-pale dark:text-ink"
                      : "btn-ghost !py-1.5 !text-xs"
                  }`}
                >
                  Continue in English
                </button>
              </div>
            </div>
          )}
          <p className="muted mt-1.5 hidden text-xs sm:block">Tip: Press Ctrl+Enter to analyse quickly.</p>
          {extractNotice && <p role="status" aria-live="polite" className="mt-2 text-xs font-bold text-zinc-900 dark:text-zinc-100">{extractNotice}</p>}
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

        <section id="features" aria-label="Core capabilities" className="mt-4 grid grid-cols-1 gap-2.5 sm:mt-5 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-3 print:hidden">
          <article className="glass-feature">
            <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/60 bg-white/70 text-ink dark:border-white/20 dark:bg-white/10 dark:text-ink-pale">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 3a2.5 2.5 0 0 0-2.5 2.5v4a2.5 2.5 0 0 0 5 0v-4A2.5 2.5 0 0 0 10 3Zm-5 6.5a5 5 0 0 0 10 0M10 14.5v2.5m-2.5 0h5" />
              </svg>
            </div>
            <h2 className="text-[15px] font-extrabold">Live voice-to-text dictation</h2>
            <p className="muted mt-1 text-[13.5px] leading-relaxed">
              Speak into your mic to watch words appear and refine live, then polish punctuation, numbers, and script via ElevenLabs Scribe + Gemini.
            </p>
          </article>
          <article className="glass-feature">
            <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/60 bg-white/70 text-ink dark:border-white/20 dark:bg-white/10 dark:text-ink-pale">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.5 5.5h7M7 3.5v2m-2 0c.3 2.5 1.8 4.7 4 6m-1.8-6c-.4 2.4-1.8 4.6-3.7 6m6.5 4 2.5-6.5L15 15.5m-4.2-2h3.4" />
              </svg>
            </div>
            <h2 className="text-[15px] font-extrabold">5-language intelligence</h2>
            <p className="muted mt-1 text-[13.5px] leading-relaxed">
              Detects English, Hindi/Hinglish, Marathi, Tamil, and Bengali (native script or Romanized) with one-tap localized questions and briefs.
            </p>
          </article>
          <article className="glass-feature">
            <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/60 bg-white/70 text-ink dark:border-white/20 dark:bg-white/10 dark:text-ink-pale">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5 8 14l7.5-8" />
              </svg>
            </div>
            <h2 className="text-[15px] font-extrabold">Word-for-word verification</h2>
            <p className="muted mt-1 text-[13.5px] leading-relaxed">
              Every confirmed detail, vague highlight, and conflict warning quotes the client&rsquo;s exact words. Unverified AI output is dropped.
            </p>
          </article>
          <article className="glass-feature">
            <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/60 bg-white/70 text-ink dark:border-white/20 dark:bg-white/10 dark:text-ink-pale">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 3.5h5.5L15 7v9.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1Zm5 0V7h3.5M7.5 11h5M7.5 14h3.5" />
              </svg>
            </div>
            <h2 className="text-[15px] font-extrabold">Screenshots, PDFs &amp; audio files</h2>
            <p className="muted mt-1 text-[13.5px] leading-relaxed">
              Drop WhatsApp screenshots, multi-page PDFs, or recorded audio files—BriefReady extracts client requirements verbatim without translating.
            </p>
          </article>
          <article className="glass-feature">
            <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/60 bg-white/70 text-ink dark:border-white/20 dark:bg-white/10 dark:text-ink-pale">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 11.5 11.5 8.5M7 9l-2 2a2.8 2.8 0 0 0 4 4l2-2M13 11l2-2a2.8 2.8 0 0 0-4-4l-2 2" />
              </svg>
            </div>
            <h2 className="text-[15px] font-extrabold">Zero-storage client link</h2>
            <p className="muted mt-1 text-[13.5px] leading-relaxed">
              Share prioritized questions in a compressed URL fragment. Clients tap answers on any phone with zero login or server database.
            </p>
          </article>
          <article className="glass-feature">
            <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/60 bg-white/70 text-ink dark:border-white/20 dark:bg-white/10 dark:text-ink-pale">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h12M4 10h8M4 14h6m5-1 2 2 3-3" />
              </svg>
            </div>
            <h2 className="text-[15px] font-extrabold">Scope-creep diff, tones &amp; exports</h2>
            <p className="muted mt-1 text-[13.5px] leading-relaxed">
              Track revision snapshots, auto-populate exclusions, check clarity %, and copy Standard, WhatsApp, Email, Markdown, or PDF briefs.
            </p>
          </article>
        </section>
      </>
      )}

      {!(threePane && analysis) && step === 2 && analysis && visible && score && risk && (
        <div className="space-y-2">
          {analysis.notice && <p className="notice bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200">{analysis.notice}</p>}
          {analysis.dropped > 0 && (
            <p className="notice bg-zinc-100 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {analysis.dropped} item(s) from the AI were removed because their quote was not found in your text.
            </p>
          )}

          <section className="card !p-3 sm:!p-3.5" aria-label="Summary">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-1 text-sm font-extrabold sm:text-base">{ui.reviewHeading}</h2>
              <span className="tag tag-plain !px-2 !py-0.5 !text-xs">{TYPE_LABEL_BY_LANG[outputLang][analysis.projectType]}</span>
              {visible.flags.length > 0 && (
                <button type="button" onClick={() => setShowFlags(!showFlags)} className="ml-auto inline-flex min-h-[44px] items-center px-1 text-xs font-bold underline sm:min-h-0 sm:px-0" aria-expanded={showFlags}>
                  {showFlags ? "Hide conflicts" : `Show conflicts (${visible.flags.length})`}
                </button>
              )}
            </div>
            <p className="muted mt-1 text-[13px]" aria-label="Scope risk reason">{risk.reason}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px]">
              <span className="tag tag-unclear"><StatusIcon kind="warn" />{counts.unclear} {ui.unclearTag.toLowerCase()}</span>
              <span className="tag tag-missing"><StatusIcon kind="bad" />{counts.missing} {ui.missingTag.toLowerCase()}</span>
              <span className="tag tag-confirmed"><StatusIcon kind="ok" />{counts.confirmed} {ui.confirmedTag.toLowerCase()}</span>
              <span className="muted sm:ml-auto">
                Yellow words in the request are vague. Tap one to settle it.
              </span>
            </div>
            {showFlags && <div className="mt-2.5"><FlagsPanel flags={visible.flags} onDismiss={(id) => setDismissed([...dismissed, id])} /></div>}
          </section>

          <div className="grid min-w-0 gap-3 lg:grid-cols-12">
            <section className={`card flex min-w-0 flex-col lg:col-span-5 ${analysis.notice || analysis.dropped > 0 ? "lg:h-[calc(100vh-385px)] lg:min-h-[200px]" : "lg:h-[calc(100vh-335px)] lg:min-h-[240px]"}`} aria-label="Original request">
              <h2 className="mb-2 shrink-0 text-sm font-extrabold">{ui.originalHeading}</h2>
              <div className="min-h-0 flex-1 lg:overflow-y-auto lg:pr-1">
                <HighlightedText text={shownText} items={analysis.items.filter((i) => i.origin !== "reply")} activeId={activeId} onSelect={select} onClarify={clarifyHighlight} lang={outputLang} />
              </div>
            </section>
            <section className={`card flex min-w-0 flex-col lg:col-span-7 ${analysis.notice || analysis.dropped > 0 ? "lg:h-[calc(100vh-385px)] lg:min-h-[200px]" : "lg:h-[calc(100vh-335px)] lg:min-h-[240px]"}`} aria-label="Problems found">
              <h2 className="mb-2 shrink-0 text-sm font-extrabold">{ui.problemsHeading}</h2>
              <div className="min-h-0 flex-1 lg:overflow-y-auto lg:pr-1">
                <ReviewList items={analysis.items} activeId={activeId} onSelect={select} lang={outputLang} />
              </div>
            </section>
          </div>

          {stepNav({ label: ui.editRequestBtn, to: 1 }, { label: ui.nextClarifyBtn, to: 3 })}
        </div>
      )}

      {!(threePane && analysis) && step === 3 && analysis && (
        <div className="space-y-2">
          <div className="grid min-w-0 gap-3 lg:grid-cols-12">
            <section className="card flex min-w-0 flex-col lg:col-span-8 lg:h-[calc(100vh-250px)] lg:min-h-[280px]" aria-label="Still to decide">
              <div className="mb-2 shrink-0">
                <h2 className="text-base font-extrabold">{ui.clarifyHeading} ({questions.length})</h2>
                <p className="muted text-[13px]">{ui.clarifySubtitle}</p>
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
                  lang={outputLang}
                />
              </div>
              <div className="mt-2.5 flex shrink-0 flex-col gap-2 border-t border-zinc-200 pt-2.5 dark:border-zinc-800 sm:flex-row sm:flex-wrap sm:items-center">
                <button type="button" onClick={applyTyped} disabled={applying || !questions.some((q) => (typed[q.id] ?? "").trim())} className="btn w-full sm:w-auto">
                  {applying ? "Tidying..." : ui.useTypedBtn}
                </button>
                <CopyButton label={ui.copyQuestionsBtn} ghost getText={() => questionsToText(openQuestions, outputLang)} disabled={openQuestions.length === 0} />
              </div>
            </section>

            <div className="min-w-0 space-y-3 lg:col-span-4 lg:max-h-[calc(100vh-250px)] lg:overflow-y-auto lg:pr-1">
              <AskClient
                openCount={openQuestions.length}
                getEmail={() => questionsAsEmail(analysis, openQuestions, outputLang)}
                getChat={() => questionsAsChat(openQuestions, outputLang)}
                hasContext={Boolean(shownText)}
                linkResult={clientLink}
                onCreateLink={createClientLink}
                lang={outputLang}
              />
              <ReplyMerge
                reply={reply} setReply={setReply} onMerge={merge} merging={merging} error={mergeError}
                changes={analysis.changes ?? []} mergedReply={mergedReply}
                replyItems={analysis.items.filter((i) => i.origin === "reply")}
                activeId={activeId} onSelect={select}
                lang={outputLang}
              />
            </div>
          </div>
          {stepNav({ label: ui.backReviewBtn, to: 2 }, { label: ui.nextDraftBtn, to: 4 })}
        </div>
      )}

      {!(threePane && analysis) && step === 4 && analysis && (
        <div
          className="space-y-2"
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
            <section className="card flex min-w-0 flex-col lg:col-span-7 lg:h-[calc(100vh-250px)] lg:min-h-[280px] print:h-auto print:overflow-visible" aria-label="Draft brief">
              <div className="mb-2.5 flex shrink-0 flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <h2 className="text-base font-extrabold">{ui.draftHeading}</h2>
                <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
                  <button type="button" onClick={undoBrief} disabled={!undoStack.length} className="btn-link px-2 sm:px-1" title="Undo (Ctrl+Z)">Undo</button>
                  <button type="button" onClick={redoBrief} disabled={!redoStack.length} className="btn-link px-2 sm:px-1" title="Redo (Ctrl+Shift+Z)">Redo</button>
                  <button type="button" onClick={() => saveManualSnapshot()} className="btn-ghost btn-sm print:hidden">
                    {snapshotFeedback || ui.saveSnapshotBtn}
                  </button>
                  <CopyButton label={ui.copyBriefBtn} ghost getText={() => briefToText(analysis, fields, outOfScope, outputLang)} />
                </div>
              </div>
              <div className="min-h-0 flex-1 space-y-3 lg:overflow-y-auto lg:pr-1 print:overflow-visible">
                <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-2">
                  {fields.map((f, idx) => (
                    <div key={f.key}>
                      <label htmlFor={`f-${f.key}`} className="mb-0.5 block text-[13px] font-bold">{f.label}</label>
                      <AutoTextarea
                        id={`f-${f.key}`}
                        value={f.value}
                        onChange={(e) => {
                          pushUndoSnapshot();
                          setFields(fields.map((x, j) => (j === idx ? { ...x, value: e.target.value } : x)));
                        }}
                        className={`field min-h-[44px] text-base !leading-snug sm:min-h-0 sm:!text-sm ${isUnconfirmedValue(f.value) ? "text-red-700 dark:text-red-400" : ""}`}
                      />
                      {f.note && <p className="muted text-xs">{f.note}</p>}
                    </div>
                  ))}
                </div>
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold">{ui.checklistHeading}</h3>
                    <CopyButton label={ui.copyChecklistBtn} ghost getText={() => `${ui.checklistHeading.toUpperCase()}\n${effectiveChecklist}`} />
                  </div>
                  <AutoTextarea
                    aria-label="Deliverables checklist"
                    value={effectiveChecklist}
                    onChange={(e) => {
                      pushUndoSnapshot();
                      setChecklist(e.target.value);
                      setChecklistEdited(true);
                    }}
                    className="field min-h-[76px] text-base !leading-snug sm:!text-[13px]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-extrabold">{ui.exclusionsHeading}</h3>
                      {outOfScopeEdited && (
                        <button
                          type="button"
                          onClick={() => {
                            pushUndoSnapshot();
                            setOutOfScopeEdited(false);
                            setCustomOutOfScope("");
                          }}
                          className="inline-flex min-h-[44px] items-center px-1 text-xs font-bold underline sm:min-h-0"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <CopyButton label={ui.copyExclusionsBtn} ghost getText={() => `${ui.exclusionsHeading.toUpperCase()}\n${outOfScope}`} />
                  </div>
                  <AutoTextarea
                    aria-label="Not included unless added separately"
                    value={outOfScope}
                    onChange={(e) => {
                      pushUndoSnapshot();
                      setCustomOutOfScope(e.target.value);
                      setOutOfScopeEdited(true);
                    }}
                    className="field min-h-[76px] text-base !leading-snug sm:!text-[13px]"
                  />
                  <p className="muted mt-1 text-[11px]">Auto-filled from unresolved &ldquo;{TBC_BY_LANG[outputLang]}&rdquo; items and flagged scope conflicts.</p>
                </div>
              </div>
            </section>

            <div className="flex min-w-0 flex-col gap-2.5 lg:col-span-5 lg:h-[calc(100vh-250px)] lg:min-h-[280px] print:mt-4 print:h-auto">
              <div className="flex min-h-0 flex-1 flex-col [&>section]:flex-1">
                <BeforeAfter
                  before={shownText}
                  after={finalMessage(analysis, fields, tone, outputLang)}
                  tone={tone}
                  onToneChange={setTone}
                  lang={outputLang}
                />
              </div>
              <div className="shrink-0">
                <ExportPanel
                  getScope={() => scopeSummary(analysis, fields, outputLang)}
                  getMarkdown={() => briefToMarkdown(analysis, fields, effectiveChecklist, openQuestions, outOfScope, outputLang)}
                  lang={outputLang}
                />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap print:hidden">
            <button type="button" onClick={() => goToStep(3)} className="btn-ghost flex-1 sm:flex-none">{ui.backClarifyBtn}</button>
            <button type="button" onClick={startFresh} className="btn flex-1 sm:flex-none">{ui.newRequestBtn}</button>
          </div>
        </div>
      )}

      {threePane && analysis && visible && risk && (
        <section aria-label="Three-pane workspace" className="hidden gap-3 xl:grid xl:grid-cols-12">
          <div className="card flex h-[calc(100vh-165px)] min-w-0 flex-col xl:col-span-4">
            <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold">1. {ui.originalHeading}</h2>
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
            <h2 className="mb-2 shrink-0 text-sm font-extrabold">2. {ui.steps[1]} &amp; {ui.steps[2]} ({openQuestions.length} open)</h2>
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
                lang={outputLang}
              />
              <AskClient
                openCount={openQuestions.length}
                getEmail={() => questionsAsEmail(analysis, openQuestions, outputLang)}
                getChat={() => questionsAsChat(openQuestions, outputLang)}
                hasContext={Boolean(shownText)}
                linkResult={clientLink}
                onCreateLink={createClientLink}
                lang={outputLang}
              />
              <ReplyMerge
                reply={reply} setReply={setReply} onMerge={merge} merging={merging} error={mergeError}
                changes={analysis.changes ?? []} mergedReply={mergedReply}
                replyItems={analysis.items.filter((i) => i.origin === "reply")}
                activeId={activeId} onSelect={select}
                lang={outputLang}
              />
            </div>
          </div>

          <div className="card flex h-[calc(100vh-165px)] min-w-0 flex-col xl:col-span-4">
            <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-1.5">
              <h2 className="text-sm font-extrabold">{outputLang === "en" ? "3. Live draft" : `3. ${ui.steps[3]}`}</h2>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" onClick={undoBrief} disabled={!undoStack.length} className="btn-ghost btn-sm">Undo</button>
                <button type="button" onClick={() => saveManualSnapshot()} className="btn-ghost btn-sm">{snapshotFeedback || "Snapshot"}</button>
                <CopyButton label={ui.copyBriefBtn} ghost getText={() => briefToText(analysis, fields, outOfScope, outputLang)} />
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
                    className={`field !text-xs ${isUnconfirmedValue(f.value) ? "text-red-700 dark:text-red-400" : ""}`}
                  />
                </div>
              ))}
              <BeforeAfter before={shownText} after={finalMessage(analysis, fields, tone, outputLang)} tone={tone} onToneChange={setTone} lang={outputLang} />
            </div>
          </div>
        </section>
      )}

      {analysis && (
        <div
          aria-label="Mobile navigation bar"
          className="glass-surface glass-overlay fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 !rounded-none border-x-0 border-b-0 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:hidden print:hidden"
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
                ? questionsToText(openQuestions, outputLang)
                : step === 4
                ? finalMessage(analysis, fields, tone, outputLang)
                : briefToText(analysis, fields, outOfScope, outputLang)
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
      </div>
    </main>
  );
}
