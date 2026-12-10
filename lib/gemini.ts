import { ModelOutputSchema, type ModelOutput } from "./types";
import { SYSTEM_PROMPT, userPrompt } from "./prompt";

export class ModelUnavailable extends Error {
  constructor(public reason: "no_key" | "failed", message: string) {
    super(message);
  }
}

function extractJson(raw: string): unknown {
  const cleaned = raw.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned);
}

async function callOnce(request: string, hint: string): Promise<ModelOutput> {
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
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: userPrompt(request, hint) }] }],
        generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new ModelUnavailable("failed", `Model API returned ${res.status}`);
    const data = await res.json();
    const parts: { text?: string }[] = data?.candidates?.[0]?.content?.parts ?? [];
    const raw = parts.map((p) => p.text ?? "").join("");
    return ModelOutputSchema.parse(extractJson(raw)); // Zod validation
  } finally {
    clearTimeout(timer);
  }
}

/** Calls the model; one retry if the output is not valid JSON for our schema. */
export async function callGemini(request: string, hint: string): Promise<ModelOutput> {
  try {
    return await callOnce(request, hint);
  } catch (e) {
    if (e instanceof ModelUnavailable && e.reason === "no_key") throw e;
    try {
      return await callOnce(request, hint);
    } catch (e2) {
      if (e2 instanceof ModelUnavailable) throw e2;
      throw new ModelUnavailable("failed", "Model output was not valid");
    }
  }
}
