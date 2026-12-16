"use client";
import { useEffect, useRef } from "react";
import lottie from "lottie-web";
import voiceAnimationData from "@/lib/voice-animation.json";

/** Compact inline Lottie voice waveform icon used inside the active recording Stop control. */
export default function VoiceWaveIcon({ className = "h-4 w-4" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const anim = lottie.loadAnimation({
      container: el,
      renderer: "svg",
      loop: !reduced,
      autoplay: !reduced,
      animationData: voiceAnimationData,
    });
    if (reduced) anim.goToAndStop(15, true);
    return () => {
      anim.destroy();
    };
  }, []);

  return <div ref={ref} aria-hidden="true" data-variant="voice" className={className} />;
}
