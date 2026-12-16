import { z } from "zod";

export const TOPICS = [
  "pages", "features", "content", "design", "deadline", "budget", "hosting",
  "platform", "revisions", "done", "audience", "deliverables", "products", "payments", "other",
] as const;
export type Topic = (typeof TOPICS)[number];

export const CATEGORIES = ["deliverable", "feature", "constraint", "date", "responsibility", "decision"] as const;
export type Category = (typeof CATEGORIES)[number];

export const PROJECT_TYPES = ["website", "ecommerce", "portfolio", "app", "design", "video", "other"] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export type Label = "confirmed" | "unclear" | "missing";
export type Priority = "High" | "Medium" | "Low";

/** What the AI model is allowed to return: only items it can quote. */
export const ModelItemSchema = z.object({
  topic: z.enum(TOPICS).catch("other"),
  category: z.enum(CATEGORIES).catch("decision"),
  label: z.enum(["confirmed", "unclear"]),
  text: z.preprocess(
    (v) => (typeof v === "string" ? v.trim().slice(0, 200) : v),
    z.string().min(1).max(200),
  ),
  quote: z.preprocess(
    (v) => (typeof v === "string" ? v.trim().slice(0, 400) : v),
    z.string().min(1).max(400),
  ),
  why: z.preprocess(
    (v) => (typeof v === "string" ? v.trim().slice(0, 480) : ""),
    z.string().max(480).catch(""),
  ),
  options: z.preprocess(
    (v) =>
      Array.isArray(v)
        ? v
            .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
            .slice(0, 5)
            .map((x) => x.trim().slice(0, 80))
        : undefined,
    z.array(z.string().min(1).max(80)).max(5).optional(),
  ),
});
export type ModelItem = z.infer<typeof ModelItemSchema>;

export interface ModelOutput {
  projectType: ProjectType;
  items: ModelItem[];
  skipped?: number; // items the model returned in a bad shape (ignored, not fatal)
}

/**
 * Lenient parsing: one badly shaped item should not throw away the whole reply.
 * The top level must still be an object with an items array.
 */
export function parseModelOutput(raw: unknown): ModelOutput {
  const top = z.object({
    projectType: z.enum(PROJECT_TYPES).catch("other"),
    items: z.array(z.unknown()).max(80),
  }).parse(raw);
  const items: ModelItem[] = [];
  let skipped = 0;
  for (const it of top.items) {
    const r = ModelItemSchema.safeParse(it);
    if (r.success && items.length < 40) items.push(r.data);
    else skipped++;
  }
  return { projectType: top.projectType, items, skipped };
}

export const ItemSchema = z.object({
  id: z.string().max(20),
  topic: z.enum(TOPICS),
  category: z.enum(CATEGORIES),
  label: z.enum(["confirmed", "unclear", "missing"]),
  text: z.string().max(400),
  quote: z.string().max(600).optional(),
  why: z.string().max(500),
  meanings: z.array(z.string().max(120)).max(10).optional(),
  start: z.number().int().min(0).optional(),
  end: z.number().int().min(0).optional(),
  source: z.enum(["model", "rules"]),
  origin: z.enum(["request", "reply"]).optional(),
  resolved: z.boolean().optional(),
});
export type Item = z.infer<typeof ItemSchema>;

export const QuestionSchema = z.object({
  id: z.string().max(20),
  priority: z.enum(["High", "Medium", "Low"]),
  question: z.string().max(600),
  options: z.array(z.string().max(120)).max(10).optional(),
  itemId: z.string().max(20).optional(),
  topic: z.enum(TOPICS).optional(),
});
export type Question = z.infer<typeof QuestionSchema>;

export const FlagSchema = z.object({
  id: z.string().max(20),
  severity: z.enum(["warning", "info"]),
  message: z.string().max(600),
  quotes: z.array(z.string().max(300)).max(6),
});
export type Flag = z.infer<typeof FlagSchema>;

export const AnalysisSchema = z.object({
  projectType: z.enum(PROJECT_TYPES),
  items: z.array(ItemSchema).max(120),
  questions: z.array(QuestionSchema).max(30),
  flags: z.array(FlagSchema).max(20),
  score: z.object({ settled: z.number(), total: z.number(), ready: z.boolean() }),
  usedFallback: z.boolean(),
  notice: z.string().max(500).optional(),
  dropped: z.number(),
  changes: z.array(z.string().max(600)).max(40).optional(),
});
export type Analysis = z.infer<typeof AnalysisSchema>;
