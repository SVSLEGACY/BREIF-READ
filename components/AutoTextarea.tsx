"use client";
import { useEffect, useRef, type TextareaHTMLAttributes } from "react";

/** Textarea that expands cleanly to fit wrapped content at any viewport width. */
export default function AutoTextarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);

  function syncHeight() {
    const el = ref.current;
    if (!el || el.offsetParent === null) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }

  useEffect(() => {
    syncHeight();
  }, [props.value]);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => syncHeight());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return <textarea ref={ref} rows={1} {...props} className={`${props.className ?? ""} resize-none overflow-hidden`} />;
}
