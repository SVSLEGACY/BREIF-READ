import { z } from "zod";

export const TOPICS = [
  "pages", "features", "content", "design", "deadline", "budget", "hosting",
  "platform", "revisions", "done", "audience", "deliverables", "other",
] as const;
export type Topic = (typeof TOPICS)[number];

export const CATEGORIES = ["deliverable", "feature", "constraint", "date", "responsibility", "decision"] as const;
export type Category = (typeof CATEGORIES)[number];

export const PROJECT_TYPES = ["website", "app", "design", "video", "other"] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export type Label = "confirmed" | "unclear" | "missing";
export type Priority = "High" | "Medium" | "Low";

/** What the AI model is allowed to return: only items it can quote. */
export const ModelItemSchema = z.object({
  topic: z.enum(TOPICS).catch("other"),
  category: z.enum(CATEGORIES).catch("decision"),
  label: z.enum(["confirmed", "unclear"]),
  text: z.string().min(1).max(200),
  quote: z.string().min(1).max(400),
  why: z.string().max(300).catch(""),
});
export const ModelOutputSchema = z.object({
  projectType: z.enum(PROJECT_TYPES).catch("other"),
  items: z.array(ModelItemSchema).max(40),
});
export type ModelOutput = z.infer<typeof ModelOutputSchema>;

export interface Item {
  id: string;
  topic: Topic;
  category: Category;
  label: Label;
  text: string;
  quote?: string; // exact words from the request (confirmed and unclear only)
  why: string;
  meanings?: string[]; // what a vague word could mean
  start?: number; // character offsets in the original request
  end?: number;
  source: "model" | "rules";
}

export interface Question {
  id: string;
  priority: Priority;
  question: string;
  options?: string[];
  itemId?: string;
}

export interface Analysis {
  projectType: ProjectType;
  items: Item[];
  questions: Question[];
  score: { settled: number; total: number; ready: boolean };
  usedFallback: boolean;
  notice?: string;
  dropped: number; // model items removed because their quote was not found
}
