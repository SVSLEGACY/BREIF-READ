import { NextResponse } from "next/server";
import { analyse } from "@/lib/analyse";
import { toAppLang } from "@/lib/i18n";
import { clientIp, rateLimited } from "@/lib/rateLimit";
import { PROJECT_TYPES, type ProjectType } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_CHARS = 4000;

export async function POST(req: Request) {
  if (rateLimited(clientIp(req))) {
    return NextResponse.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429 });
  }

  let body: { text?: unknown; projectType?: unknown; outputLang?: unknown };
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
  const outputLang = typeof body.outputLang === "string" ? toAppLang(body.outputLang) : "en";

  try {
    return NextResponse.json(await analyse(text, hint, undefined, outputLang));
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
