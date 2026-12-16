import { NextResponse } from "next/server";
import { callElevenLabsStt } from "@/lib/elevenlabs";
import { callExtractMediaGemini, ModelUnavailable } from "@/lib/gemini";
import { clientIp, rateLimited } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB limit to stay comfortably inside serverless body limits
const ALLOWED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/mp4",
  "audio/aac",
  "audio/m4a",
  "audio/x-m4a",
  "audio/webm",
]);

function normalizeMime(raw: string, fileName: string): string {
  const m = raw.toLowerCase().split(";")[0].trim();
  const mapped =
    m === "image/jpg"
      ? "image/jpeg"
      : m === "audio/mp3"
      ? "audio/mpeg"
      : m === "audio/x-wav"
      ? "audio/wav"
      : m === "audio/m4a" || m === "audio/x-m4a"
      ? "audio/mp4"
      : m;
  if (ALLOWED_MIME.has(mapped)) return mapped;
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  const byExt: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    gif: "image/gif",
    pdf: "application/pdf",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    m4a: "audio/mp4",
    aac: "audio/aac",
    webm: "audio/webm",
  };
  return byExt[ext] ?? "";
}

export async function POST(req: Request) {
  if (rateLimited(clientIp(req))) {
    return NextResponse.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid file upload." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose an image, PDF, or audio file first." }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "The uploaded file is empty." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Please keep uploaded files under 4 MB." }, { status: 400 });
  }

  const mimeType = normalizeMime(file.type, file.name);
  if (!ALLOWED_MIME.has(mimeType)) {
    return NextResponse.json(
      { error: "Unsupported file type. Upload a PNG/JPG/WebP screenshot, PDF, or audio note." },
      { status: 400 },
    );
  }

  try {
    const audioOrDocBuffer = await file.arrayBuffer();
    let result: { text: string; sourceNote: string; language: string; languageName: string } | null = null;
    if (mimeType.startsWith("audio/") && process.env.ELEVENLABS_API_KEY?.trim()) {
      try {
        const speechResult = await callElevenLabsStt(audioOrDocBuffer, mimeType, file.name);
        if (speechResult && speechResult.text.trim()) {
          result = speechResult;
        }
      } catch {
        // Automatic fallback to Gemini multimodal audio transcription below
      }
    }
    if (!result) {
      const base64 = Buffer.from(audioOrDocBuffer).toString("base64");
      result = await callExtractMediaGemini(mimeType, base64);
    }
    const cleaned = result.text.trim();
    if (!cleaned) {
      return NextResponse.json(
        { error: result.sourceNote || "Could not find a client request inside that file." },
        { status: 422 },
      );
    }
    return NextResponse.json({
      text: cleaned.slice(0, 4000),
      truncated: cleaned.length > 4000,
      sourceNote: result.sourceNote,
      language: result.language,
      languageName: result.languageName,
    });
  } catch (e) {
    if (e instanceof ModelUnavailable && e.reason === "no_key") {
      return NextResponse.json(
        { error: "AI file reading needs GEMINI_API_KEY configured. Paste the message text directly instead." },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: "Could not read that file right now. Please paste the text or try another file." }, { status: 502 });
  }
}
