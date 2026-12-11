import { parseModelOutput, type ModelOutput } from "./types";
import { REPLY_ADDENDUM, SYSTEM_PROMPT, userPrompt } from "./prompt";

export class ModelUnavailable extends Error {
  constructor(public reason: "no_key" | "failed", message: string) {
    super(message);
  }
}

export type Mode = "request" | "reply";

function extractJson(raw: string): unknown {
  const cleaned = raw.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned);
}

async function callOnce(text: string, hint: string, mode: Mode): Promise<ModelOutput> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ModelUnavailable("no_key", "GEMINI_API_KEY is not set");
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const base = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com";
  const url = `${base}/v1beta/models/${model}:generateContent`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: mode === "reply" ? SYSTEM_PROMPT + REPLY_ADDENDUM : SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: userPrompt(text, hint, mode) }] }],
        generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new ModelUnavailable("failed", `Model API returned ${res.status}`);
    const data = await res.json();
    const parts: { text?: string }[] = data?.candidates?.[0]?.content?.parts ?? [];
    const raw = parts.map((p) => p.text ?? "").join("");
    return parseModelOutput(extractJson(raw)); // Zod validation, tolerant of single bad items
  } finally {
    clearTimeout(timer);
  }
}

/** Calls the model; one retry if the output cannot be parsed. */
export async function callGemini(text: string, hint: string, mode: Mode = "request"): Promise<ModelOutput> {
  try {
    return await callOnce(text, hint, mode);
  } catch (e) {
    if (e instanceof ModelUnavailable && e.reason === "no_key") throw e;
    try {
      return await callOnce(text, hint, mode);
    } catch (e2) {
      if (e2 instanceof ModelUnavailable) throw e2;
      throw new ModelUnavailable("failed", "Model output was not valid");
    }
  }
}
