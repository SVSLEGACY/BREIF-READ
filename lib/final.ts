import { isUserAnswerNote, TBC, type BriefField } from "./brief";
import { TYPE_LABEL } from "./topics";
import type { Analysis } from "./types";

export type FinalTone = "standard" | "whatsapp" | "email";

function settledLines(fields: BriefField[]): string[] {
  return fields
    .filter((f) => f.value.trim() && f.value.trim() !== TBC)
    .map((f) => `${f.label}: ${f.value}${isUserAnswerNote(f.note) ? " (your answer)" : ""}`);
}

function openFields(fields: BriefField[]): BriefField[] {
  return fields.filter((f) => !f.value.trim() || f.value.trim() === TBC);
}

/**
 * The "after" message: a clear summary built only from the brief fields (confirmed quotes
 * and answers the user gave), formatted in the selected tone.
 */
export function finalMessage(a: Analysis, fields: BriefField[], tone?: FinalTone): string {
  const settled = settledLines(fields);
  const open = openFields(fields);
  const typeLower = TYPE_LABEL[a.projectType].toLowerCase();

  if (tone === "whatsapp") {
    const out = [`*${TYPE_LABEL[a.projectType]} Scope Summary*`, "", "*Confirmed:*"];
    out.push(...(settled.length ? settled.map((l) => `• ${l}`) : ["• Nothing is confirmed yet."]));
    if (open.length) {
      out.push("", "*Still needed from you:*", ...open.map((f) => `• ${f.label}`), "", "Reply with these details and we can lock this in!");
    } else {
      out.push("", "Everything looks set — let me know if you want any changes before we start!");
    }
    return out.join("\n");
  }

  if (tone === "email") {
    const out = [
      `Subject: Project Scope Confirmation — ${TYPE_LABEL[a.projectType]}`,
      "",
      "Hi,",
      "",
      `Thank you for sharing your requirements. Here is a summary of what is confirmed for your ${typeLower} project:`,
      "",
      "Confirmed details:",
    ];
    out.push(...(settled.length ? settled.map((l) => `- ${l}`) : ["- Nothing is confirmed yet."]));
    if (open.length) {
      out.push(
        "",
        "Still to confirm (excluded from scope until agreed):",
        ...open.map((f) => `- ${f.label}`),
        "",
        "Could you please share these remaining details so I can confirm the final quote and timeline?",
      );
    } else {
      out.push("", "Everything is confirmed. Please let me know if anything needs adjustment before we begin.");
    }
    out.push("", "Best regards,");
    return out.join("\n");
  }

  const out = [`Here is what we have for your ${typeLower} project:`, ""];
  out.push(...(settled.length ? settled.map((l) => `- ${l}`) : ["- Nothing is confirmed yet."]));
  if (open.length) {
    out.push("", "Still to confirm:", ...open.map((f) => `- ${f.label}`), "", "Could you reply with these details so we can start?");
  } else {
    out.push("", "Everything is confirmed. Please tell me if anything is wrong.");
  }
  return out.join("\n");
}
