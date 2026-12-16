import { detectScriptLanguage, languageLabel } from "./rules";

export interface ExtractMediaResult {
  text: string;
  sourceNote: string;
  language: string;
  languageName: string;
}

const ISO3_TO_ISO1: Record<string, string> = {
  eng: "en",
  hin: "hi",
  mar: "mr",
  tam: "ta",
  ben: "bn",
  tel: "te",
  guj: "gu",
  kan: "kn",
  mal: "ml",
  pan: "pa",
  urd: "ur",
  ori: "or",
  asm: "as",
  spa: "es",
  fra: "fr",
  deu: "de",
  por: "pt",
  ara: "ar",
};

const AUDIO_EVENT_TAG_RE =
  /\s*[\[(][^\]\)\n]{0,45}(?:clears?\s+throat|cough(?:ing|s)?|sigh(?:s|ing)?|laugh(?:s|ter|ing)?|applause|music|noise|silence|inaudible|breathing|background\s+noise|gasp(?:s|ing)?|snort(?:s|ing)?|horn|barking|आवाज़|आवाज|ध्वनि|शोर|हॉर्न)[^\]\)\n]{0,20}[\])]\s*/giu;

/** Remove non-speech event tags and redundant whitespace while keeping wording verbatim. */
export function cleanSpeechTranscript(raw: string): string {
  return raw
    .replace(AUDIO_EVENT_TAG_RE, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .trim();
}

/** Normalize ElevenLabs ISO-639-3 / BCP-47 language code to BriefReady's short code, using script detection for disambiguation. */
export function normalizeSpeechLangCode(rawCode: unknown, text: string): string {
  const scriptLang = detectScriptLanguage(text);
  const raw = typeof rawCode === "string" ? rawCode.trim().toLowerCase().split(/[-_]/)[0] : "";
  const mapped = ISO3_TO_ISO1[raw] || (raw.length === 2 ? raw : "");

  // Prefer explicit non-English script detection (e.g. Marathi vs Hindi Devanagari, Romanized Hinglish/Tamil/Bengali)
  if (!mapped || mapped === "en" || mapped === "und") {
    return scriptLang.code;
  }
  if ((mapped === "hi" || mapped === "mr") && (scriptLang.code === "mr" || scriptLang.code === "hi")) {
    return scriptLang.code;
  }
  return mapped;
}

/** Parse ElevenLabs `/v1/speech-to-text` JSON payload into BriefReady's extract response shape. */
export function parseElevenLabsTranscript(payload: unknown): ExtractMediaResult {
  const obj = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const rawText = typeof obj.text === "string" ? obj.text : "";
  const text = cleanSpeechTranscript(rawText);
  if (!text) {
    return {
      text: "",
      sourceNote: "No readable speech found in audio.",
      language: "und",
      languageName: languageLabel("und"),
    };
  }
  const code = normalizeSpeechLangCode(obj.language_code, text);
  return {
    text,
    sourceNote: "voice note",
    language: code,
    languageName: languageLabel(code),
  };
}

/** Transcribe audio via ElevenLabs Scribe API. Returns null if ELEVENLABS_API_KEY is unset; throws on HTTP/timeout failures. */
export async function callElevenLabsStt(
  audioBuffer: ArrayBuffer,
  mimeType: string,
  fileName: string,
): Promise<ExtractMediaResult | null> {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key) return null;

  const base = (process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io").replace(/\/+$/, "");
  const modelId = process.env.ELEVENLABS_STT_MODEL || "scribe_v2";

  const form = new FormData();
  form.append("model_id", modelId);
  form.append("tag_audio_events", "false");
  form.append("file", new Blob([audioBuffer], { type: mimeType || "audio/webm" }), fileName || "voice-note.webm");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(`${base}/v1/speech-to-text`, {
      method: "POST",
      headers: { "xi-api-key": key },
      body: form,
      signal: ctrl.signal,
    });
    if (!res.ok) {
      throw new Error(`ElevenLabs STT returned ${res.status}`);
    }
    const json: unknown = await res.json();
    return parseElevenLabsTranscript(json);
  } finally {
    clearTimeout(timer);
  }
}
