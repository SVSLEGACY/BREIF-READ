import { NextResponse } from "next/server";
import { toAppLang } from "@/lib/i18n";
import { mergeReply } from "@/lib/merge";
import { clientIp, rateLimited } from "@/lib/rateLimit";
import { AnalysisSchema } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_REPLY = 3000;

export async function POST(req: Request) {
  if (rateLimited(clientIp(req))) {
    return NextResponse.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429 });
  }
  let body: { request?: unknown; reply?: unknown; analysis?: unknown; outputLang?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const request = typeof body.request === "string" ? body.request : "";
  const reply = typeof body.reply === "string" ? body.reply.trim() : "";
  if (reply.length < 2) return NextResponse.json({ error: "Paste the client's reply first." }, { status: 400 });
  if (reply.length > MAX_REPLY) {
    return NextResponse.json({ error: `Please keep the reply under ${MAX_REPLY} characters.` }, { status: 400 });
  }
  if (request.length < 5 || request.length > 4000) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const parsed = AnalysisSchema.safeParse(body.analysis);
  if (!parsed.success) return NextResponse.json({ error: "Invalid analysis." }, { status: 400 });
  const outputLang = typeof body.outputLang === "string" ? toAppLang(body.outputLang) : "en";

  try {
    return NextResponse.json(await mergeReply(parsed.data, request, reply, undefined, outputLang));
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
