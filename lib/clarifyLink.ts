import { z } from "zod";
import { SUPPORTED_LANGS, type AppLang } from "./i18n";
import { PRIORITY_ORDER } from "./topics";
import { PROJECT_TYPES, TOPICS, type Priority, type ProjectType, type Question, type Topic } from "./types";

export const CLARIFY_VERSION = 1;
export const MAX_CLARIFY_URL_LEN = 2000;
const MAX_FRAGMENT_CHARS = 12000;
const MAX_DECOMPRESSED_BYTES = 32 * 1024;
const MAX_QUESTIONS = 10;
const MAX_CONTEXT_LEN = 240;

const ClarifyQuestionSchema = z.object({
  id: z.string().min(1).max(20),
  priority: z.enum(["High", "Medium", "Low"]),
  question: z.string().min(1).max(300),
  topic: z.enum(TOPICS).optional(),
  options: z.array(z.string().min(1).max(80)).max(6).optional(),
});

export const ClarifyPayloadSchema = z.object({
  v: z.literal(CLARIFY_VERSION),
  projectType: z.enum(PROJECT_TYPES),
  lang: z.enum(SUPPORTED_LANGS).optional(),
  context: z.string().max(MAX_CONTEXT_LEN).optional(),
  questions: z.array(ClarifyQuestionSchema).min(1).max(MAX_QUESTIONS),
});

export type ClarifyQuestion = z.infer<typeof ClarifyQuestionSchema>;
export type ClarifyPayload = z.infer<typeof ClarifyPayloadSchema>;

export interface EncodeClarifyResult {
  url: string;
  fragment: string;
  droppedContext: boolean;
  tooLong: boolean;
  warning?: string;
}

export type DecodeClarifyResult =
  | { ok: true; data: ClarifyPayload }
  | { ok: false; reason: "empty" | "malformed" | "unsupported_version"; message: string };

function stripControlChars(s: string): string {
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = typeof btoa === "function" ? btoa(bin) : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(token)) throw new Error("Invalid base64url");
  const padLen = (4 - (token.length % 4)) % 4;
  const b64 = token.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(padLen);
  if (typeof atob === "function") {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

async function readStreamCapped(stream: ReadableStream<Uint8Array>, maxBytes: number): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) throw new Error("Payload exceeds safe size");
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

async function compressRaw(text: string): Promise<string> {
  const rawBytes = new TextEncoder().encode(text);
  if (typeof CompressionStream !== "undefined") {
    try {
      const cs = new CompressionStream("deflate-raw");
      const writer = cs.writable.getWriter();
      const writeP = writer.write(rawBytes).then(() => writer.close());
      const [compressed] = await Promise.all([readStreamCapped(cs.readable, MAX_DECOMPRESSED_BYTES), writeP]);
      if (compressed.length < rawBytes.length) return `c1.${toBase64Url(compressed)}`;
    } catch {
      // Fallback to uncompressed UTF-8 base64url below
    }
  }
  return `u1.${toBase64Url(rawBytes)}`;
}

async function decompressToken(token: string): Promise<string> {
  if (token.startsWith("c1.")) {
    if (typeof DecompressionStream === "undefined") throw new Error("Compression unsupported");
    const bytes = fromBase64Url(token.slice(3));
    const ds = new DecompressionStream("deflate-raw");
    const writer = ds.writable.getWriter();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const writeP = writer.write(copy).then(() => writer.close());
    const [raw] = await Promise.all([readStreamCapped(ds.readable, MAX_DECOMPRESSED_BYTES), writeP]);
    return new TextDecoder("utf-8", { fatal: true }).decode(raw);
  }
  if (token.startsWith("u1.")) {
    const bytes = fromBase64Url(token.slice(3));
    if (bytes.byteLength > MAX_DECOMPRESSED_BYTES) throw new Error("Payload exceeds safe size");
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }
  throw new Error("Unknown token prefix");
}

export function sortClarifyQuestions(questions: Question[]): ClarifyQuestion[] {
  return [...questions]
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority])
    .slice(0, MAX_QUESTIONS)
    .map((q) => ({
      id: stripControlChars(q.id).slice(0, 20) || "q",
      priority: q.priority as Priority,
      question: stripControlChars(q.question).slice(0, 300),
      ...(q.topic ? { topic: q.topic as Topic } : {}),
      ...(q.options?.length ? { options: q.options.map((o) => stripControlChars(o).slice(0, 80)).filter(Boolean).slice(0, 6) } : {}),
    }))
    .filter((q) => q.question.length > 0);
}

/** Build a compressed #fragment client link. Drops optional context first if over safe length. */
export async function encodeClarifyLink(
  params: {
    baseUrl: string;
    projectType: ProjectType;
    questions: Question[];
    lang?: AppLang;
    context?: string;
    includeContext?: boolean;
  },
): Promise<EncodeClarifyResult> {
  const cleanOrigin = params.baseUrl.split("#")[0].split("?")[0].replace(/\/$/, "");
  const sorted = sortClarifyQuestions(params.questions);
  if (!sorted.length) throw new Error("At least one open question is required.");

  const rawCtx = params.includeContext && params.context ? stripControlChars(params.context).slice(0, MAX_CONTEXT_LEN) : "";
  const buildUrl = async (ctx: string) => {
    const payload: ClarifyPayload = {
      v: CLARIFY_VERSION,
      projectType: params.projectType,
      ...(params.lang && params.lang !== "en" ? { lang: params.lang } : {}),
      ...(ctx ? { context: ctx } : {}),
      questions: sorted,
    };
    const token = await compressRaw(JSON.stringify(payload));
    const url = `${cleanOrigin}/clarify#${token}`;
    return { token, url };
  };

  let droppedContext = false;
  let { token, url } = await buildUrl(rawCtx);
  if (url.length > MAX_CLARIFY_URL_LEN && rawCtx) {
    droppedContext = true;
    ({ token, url } = await buildUrl(""));
  }

  const tooLong = url.length > MAX_CLARIFY_URL_LEN;
  let warning: string | undefined;
  if (droppedContext && !tooLong) {
    warning = "Short context was omitted to keep the share link under a safe URL length.";
  } else if (tooLong) {
    warning = droppedContext
      ? `Even without context, this link is ${url.length} characters (recommended max ${MAX_CLARIFY_URL_LEN}). Try using Copy as email or WhatsApp instead if a messaging app truncates it.`
      : `This link is ${url.length} characters (recommended max ${MAX_CLARIFY_URL_LEN}). Some older chat apps may truncate very long links.`;
  }

  return { url, fragment: `#${token}`, droppedContext, tooLong, warning };
}

/** Decode and Zod-validate a #fragment (or full URL). Never trusts unvalidated fields. */
export async function decodeClarifyFragment(hashOrUrl: string): Promise<DecodeClarifyResult> {
  const hashIdx = hashOrUrl.indexOf("#");
  const rawToken = (hashIdx >= 0 ? hashOrUrl.slice(hashIdx + 1) : hashOrUrl).trim();
  if (!rawToken) {
    return { ok: false, reason: "empty", message: "No clarification questions were found in this link." };
  }
  if (rawToken.length > MAX_FRAGMENT_CHARS) {
    return { ok: false, reason: "malformed", message: "This clarification link is too large or corrupted." };
  }

  let parsed: unknown;
  try {
    const jsonText = await decompressToken(rawToken);
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, reason: "malformed", message: "This clarification link appears incomplete or damaged." };
  }

  if (parsed && typeof parsed === "object" && "v" in parsed) {
    const ver = (parsed as { v: unknown }).v;
    if (typeof ver === "number" && ver !== CLARIFY_VERSION) {
      return {
        ok: false,
        reason: "unsupported_version",
        message: `This link uses format v${ver}, which this page cannot open yet. Ask the sender for a fresh link.`,
      };
    }
  }

  const valid = ClarifyPayloadSchema.safeParse(parsed);
  if (!valid.success) {
    return { ok: false, reason: "malformed", message: "This clarification link has invalid or missing question data." };
  }
  return { ok: true, data: valid.data };
}

/** Format answered questions into strict numbered plain-text lines using question wording. */
export function formatClarifyReply(
  questions: ClarifyQuestion[],
  answers: Record<string, string>,
  skipped: Record<string, boolean> = {},
): string {
  const lines: string[] = [];
  for (const q of questions) {
    if (skipped[q.id]) continue;
    const ans = stripControlChars((answers[q.id] ?? "").replace(/[\r\n]+/g, " "));
    if (!ans) continue;
    const prompt = stripControlChars(q.question).replace(/[:\s]+$/, "");
    lines.push(`${lines.length + 1}. ${prompt}: ${ans}`);
  }
  return lines.join("\n");
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildMailtoShareUrl(projectType: ProjectType, text: string): string {
  const subject = `Project clarifications (${projectType})`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
}
