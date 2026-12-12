import { isUserAnswerNote, TBC, type BriefField } from "./brief";
import { TYPE_LABEL } from "./topics";
import type { Analysis } from "./types";

/**
 * The "after" message: a clear summary built only from the brief fields (confirmed quotes
 * and answers the user gave). Undecided fields are listed as still to confirm.
 */
export function finalMessage(a: Analysis, fields: BriefField[]): string {
  const settled = fields.filter((f) => f.value.trim() && f.value.trim() !== TBC);
  const open = fields.filter((f) => !f.value.trim() || f.value.trim() === TBC);
  const out = [`Here is what we have for your ${TYPE_LABEL[a.projectType].toLowerCase()} project:`, ""];
  out.push(...(settled.length ? settled.map((f) => `- ${f.label}: ${f.value}${isUserAnswerNote(f.note) ? " (your answer)" : ""}`) : ["- Nothing is confirmed yet."]));
  if (open.length) {
    out.push("", "Still to confirm:", ...open.map((f) => `- ${f.label}`), "", "Could you reply with these details so we can start?");
  } else {
    out.push("", "Everything is confirmed. Please tell me if anything is wrong.");
  }
  return out.join("\n");
}
