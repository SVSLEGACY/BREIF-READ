"use client";
import { useEffect, useRef, useState } from "react";

export default function CopyButton({
  getText, label, ghost = false, disabled = false,
}: {
  getText: () => string;
  label: string;
  ghost?: boolean;
  disabled?: boolean;
}) {
  const [done, setDone] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  async function copy() {
    if (disabled) return;
    const text = getText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    setDone(true);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("briefready:toast", { detail: `${label}: copied to clipboard` }));
    }
    timerRef.current = setTimeout(() => setDone(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      disabled={disabled}
      className={`${ghost ? "btn-ghost" : "btn"} shrink-0 whitespace-nowrap !px-3 !py-1.5 !text-xs`}
    >
      {done ? "Copied" : label}
    </button>
  );
}
