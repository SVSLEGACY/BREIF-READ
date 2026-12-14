"use client";
import { useEffect, useRef } from "react";
import lottie from "lottie-web";
import animationData from "@/lib/loading-animation.json";

/** Animated Lottie scanning indicator shown while Gemini extracts files or analyses a request. */
export default function LoadingAnimation({ title, subtitle }: { title: string; subtitle: string }) {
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
    </div>
  );
}
