"use client";
import { useEffect, useRef } from "react";
import lottie from "lottie-web";
import animationData from "@/lib/loading-animation.json";

const STAGES = ["Reading", "Verifying quotes", "Building questions"] as const;

/** Animated Lottie scanning indicator with multi-stage progress shown during Gemini extraction or analysis. */
export default function LoadingAnimation({
  title,
  subtitle,
  stageIndex = 0,
}: {
  title: string;
  subtitle: string;
  stageIndex?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const anim = lottie.loadAnimation({
      container: el,
      renderer: "svg",
      loop: !reduced,
      autoplay: !reduced,
      animationData,
    });
    if (reduced) anim.goToAndStop(15, true);
    return () => {
      anim.destroy();
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-lg border border-zinc-300 bg-[#fafafb]/95 px-4 text-center backdrop-blur-[2px] dark:border-zinc-700 dark:bg-zinc-900/95"
    >
      <div
        ref={containerRef}
        aria-hidden="true"
        className="h-[82px] w-full max-w-[330px] invert dark:invert-0"
      />
      <p className="mt-1 text-sm font-extrabold">{title}</p>
      <p className="muted mt-0.5 max-w-md text-xs">{subtitle}</p>
      <ol className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-[11px]" aria-label="Progress steps">
        {STAGES.map((label, idx) => {
          const active = idx === stageIndex;
          const done = idx < stageIndex;
          return (
            <li
              key={label}
              className={`rounded-full border px-2.5 py-0.5 font-bold ${
                active
                  ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black"
                  : done
                  ? "border-green-600 bg-green-100 text-green-800 dark:border-green-500 dark:bg-green-950 dark:text-green-300"
                  : "border-zinc-300 text-zinc-500 dark:border-zinc-700 dark:text-zinc-400"
              }`}
            >
              {done ? `✓ ${label}` : label}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
