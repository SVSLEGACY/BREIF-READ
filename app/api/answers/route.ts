import { NextResponse } from "next/server";
import { z } from "zod";
import { interpretAnswers } from "@/lib/answers";
import { AnswerInputSchema } from "@/lib/answerSchema";
import { SUPPORTED_LANGS } from "@/lib/i18n";
import { clientIp, rateLimited } from "@/lib/rateLimit";
import { PROJECT_TYPES } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const BodySchema = z.object({
  projectType: z.enum(PROJECT_TYPES),
  answers: z.array(AnswerInputSchema).min(1).max(12),
  outputLang: z.enum(SUPPORTED_LANGS).optional(),
});

export async function POST(req: Request) {
  if (rateLimited(clientIp(req))) {
    return NextResponse.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429 });
  }
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Type an answer first (up to 500 characters each)." }, { status: 400 });
  try {
    return NextResponse.json(await interpretAnswers(parsed.data.answers, parsed.data.projectType, undefined, parsed.data.outputLang ?? "en"));
  } catch {
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
