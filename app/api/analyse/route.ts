import { NextResponse } from "next/server";
import { analyse } from "@/lib/analyse";
import { PROJECT_TYPES, type ProjectType } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_CHARS = 4000;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = Number(process.env.RATE_LIMIT_PER_MIN) || 15;
// Best-effort, in-memory rate limit (per server instance). Nothing is stored about the request text.
const hits = new Map<string, { count: number; reset: number }>();

function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now > h.reset) {
    hits.set(ip, { count: 1, reset: now + WINDOW_MS });
    return false;
  }
  h.count++;
  return h.count > MAX_PER_WINDOW;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) {
    return NextResponse.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429 });
  }

  let body: { text?: unknown; projectType?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (text.length < 5) {
    return NextResponse.json({ error: "Paste a project request first." }, { status: 400 });
  }
  if (text.length > MAX_CHARS) {
    return NextResponse.json({ error: `Please keep the request under ${MAX_CHARS} characters.` }, { status: 400 });
  }
  const hint: ProjectType | "auto" =
    typeof body.projectType === "string" && (PROJECT_TYPES as readonly string[]).includes(body.projectType)
      ? (body.projectType as ProjectType)
      : "auto";

  try {
    const analysis = await analyse(text, hint);
    return NextResponse.json(analysis);
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
