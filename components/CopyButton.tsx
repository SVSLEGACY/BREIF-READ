"use client";
import { useRef, useState } from "react";

export default function CopyButton({ getText, label, ghost = false }: { getText: () => string; label: string; ghost?: boolean }) {
  const [done, setDone] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    if (timerRef.current) clearTimeout(timerRef.current);
    setDone(true);
    timerRef.current = setTimeout(() => setDone(false), 1500);
  }

  return (
    <button type="button" onClick={copy} className={`${ghost ? "btn-ghost" : "btn"} shrink-0 whitespace-nowrap !px-3 !py-1.5 !text-xs`}>
      {done ? "Copied" : label}
    </button>
  );
}
