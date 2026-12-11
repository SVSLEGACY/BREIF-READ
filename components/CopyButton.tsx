"use client";
import { useState } from "react";

export default function CopyButton({ getText, label, ghost = false }: { getText: () => string; label: string; ghost?: boolean }) {
  const [done, setDone] = useState(false);
  async function copy() {
    const text = getText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  }
  return (
    <button onClick={copy} className={`${ghost ? "btn-ghost" : "btn"} !px-3 !py-1.5 !text-xs`}>
      {done ? "Copied" : label}
    </button>
  );
}
