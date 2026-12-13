import { TYPE_LABEL } from "./topics";
import { TBC, type BriefField } from "./brief";
import type { Analysis, Question } from "./types";

function optionsText(q: Question): string {
  return q.options?.length ? ` (for example: ${q.options.filter((o) => o !== "Not sure").join(" / ")})` : "";
}

/** Polite email that asks only the questions that are still open. */
export function questionsAsEmail(a: Analysis, qs: Question[]): string {
  const lines = qs.map((q, i) => `${i + 1}. ${q.question}${optionsText(q)}`).join("\n");
  return [
    `Subject: A few quick questions before we start your ${TYPE_LABEL[a.projectType].toLowerCase()}`,
    "",
    "Hi,",
    "",
    "Thanks for sending the details. To make sure I build exactly what you have in mind, could you answer these?",
    "",
    lines,
    "",
    "Once I have your answers I can confirm the scope and the timeline.",
    "",
    "Thanks!",
  ].join("\n");
}

/** Short chat-style version (WhatsApp, Slack, DM). */
export function questionsAsChat(qs: Question[]): string {
  const lines = qs.map((q, i) => `${i + 1}) ${q.question}${optionsText(q)}`).join("\n");
  return `Hi! Quick questions before I start:\n${lines}\nThanks, then I can confirm scope and timeline.`;
}

/** Markdown file with the brief, checklist and the questions still open. */
export function briefToMarkdown(a: Analysis, fields: BriefField[], checklist: string, qs: Question[], outOfScope?: string): string {
  const out: string[] = ["# Project brief (draft)", "", `**Project type:** ${TYPE_LABEL[a.projectType]}`, "", "## Brief", ""];
  for (const f of fields) out.push(`- **${f.label}:** ${f.value}`);
  out.push("", "## Deliverables checklist", "");
  for (const line of checklist.split("\n").filter(Boolean)) out.push(`- ${line.replace(/^\[ \]\s*/, "[ ] ")}`);
  if (outOfScope?.trim()) {
    out.push("", "## Not included unless added separately", "", outOfScope.trim());
  }
  if (qs.length) {
    out.push("", "## Questions for the client", "");
    qs.forEach((q, i) => out.push(`${i + 1}. **${q.priority}:** ${q.question}${optionsText(q)}`));
  }
  out.push("", "_Fields marked \"To be confirmed\" were not stated in the request and are not assumed._", "");
  return out.join("\n");
}

/** Confirmed scope only, ready to paste into a quote. Open items are listed separately and excluded. */
export function scopeSummary(a: Analysis, fields: BriefField[]): string {
  const settled = fields.filter((f) => f.value.trim() && f.value.trim() !== TBC);
  const open = fields.filter((f) => !f.value.trim() || f.value.trim() === TBC);
  const out = ["SCOPE SUMMARY (confirmed details only)", `Project type: ${TYPE_LABEL[a.projectType]}`, ""];
  out.push(...(settled.length ? settled.map((f) => `- ${f.label}: ${f.value}`) : ["- Nothing is confirmed yet."]));
  if (open.length) {
    out.push("", "Not settled yet (not included in any estimate):");
    out.push(...open.map((f) => `- ${f.label}`));
  }
  return out.join("\n");
}

