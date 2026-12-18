"use client";
import { useEffect, useRef } from "react";
import lottie from "lottie-web";
import animationData from "@/lib/loading-animation.json";

const STAGES = ["Reading", "Verifying quotes", "Building questions"] as const;

/** Animated Lottie scanning indicator with multi-stage progress shown during extraction or analysis. */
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
      className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-xl border border-zinc-300 bg-white/95 px-3 py-2 text-center backdrop-blur-[2px] dark:border-zinc-700 dark:bg-zinc-900/95 sm:px-4"
    >
      <div
        ref={containerRef}
        aria-hidden="true"
        className="h-[54px] w-full max-w-[260px] invert dark:invert-0 sm:h-[82px] sm:max-w-[330px]"
      />
      <p className="mt-1 text-xs font-extrabold sm:text-sm">{title}</p>
      <p className="muted mt-0.5 max-w-md text-[11px] leading-snug sm:text-xs">{subtitle}</p>
      <ol className="mt-1.5 flex flex-wrap items-center justify-center gap-1 text-[10px] sm:mt-2.5 sm:gap-1.5 sm:text-[11px]" aria-label="Progress steps">
        {STAGES.map((label, idx) => {
          const active = idx === stageIndex;
          const done = idx < stageIndex;
          return (
            <li
              key={label}
              className={`rounded-full border px-2.5 py-0.5 font-bold ${
                active
                  ? "border-ink bg-ink text-white dark:border-ink-pale dark:bg-ink-pale dark:text-ink"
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
