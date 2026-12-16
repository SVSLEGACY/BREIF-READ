import type { BriefField } from "./brief";
import type { FinalTone } from "./final";
import type { AppLang } from "./i18n";
import { sanitizeSnapshots, type BriefSnapshot } from "./snapshots";
import type { Analysis, ProjectType, Question, Topic } from "./types";

const STORAGE_KEY = "briefready.history.v1";
const MAX_HISTORY = 10;

export interface DraftSnapshot {
  id: string;
  updatedAt: number;
  title: string;
  projectType: ProjectType;
  clarityPct: number;
  step: 1 | 2 | 3 | 4;
  text: string;
  shownText: string;
  type: ProjectType | "auto";
  base: Analysis;
  analysis: Analysis;
  fields: BriefField[];
  baseFields: BriefField[];
  checklist: string;
  checklistEdited: boolean;
  outOfScope: string;
  outOfScopeEdited: boolean;
  questions: Question[];
  answers: Record<string, string>;
  typed: Record<string, string>;
  notes: Record<string, string>;
  dismissed: string[];
  mergedReply: string;
  replyTopics: Topic[];
  tone: FinalTone;
  outputLang?: AppLang;
  snapshots?: BriefSnapshot[];
}

export function buildDraftTitle(text: string): string {
  const firstLine = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean) ?? "Untitled brief";
  return firstLine.length > 64 ? `${firstLine.slice(0, 61)}...` : firstLine;
}

export function loadHistory(): DraftSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is DraftSnapshot => Boolean(x && typeof x.id === "string" && x.analysis && Array.isArray(x.fields)))
      .map((x) => ({ ...x, snapshots: sanitizeSnapshots(x.snapshots) }));
  } catch {
    return [];
  }
}

function writeHistory(items: DraftSnapshot[]): DraftSnapshot[] {
  const capped = items.slice(0, MAX_HISTORY);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(capped));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }
  return capped;
}

export function saveHistoryEntry(entry: DraftSnapshot): DraftSnapshot[] {
  const existing = loadHistory().filter((item) => item.id !== entry.id);
  return writeHistory([entry, ...existing]);
}

export function deleteHistoryEntry(id: string): DraftSnapshot[] {
  return writeHistory(loadHistory().filter((item) => item.id !== id));
}

export function clearHistory(): DraftSnapshot[] {
  return writeHistory([]);
}
