"use client";
import { useEffect, useState } from "react";

/** Light/dark switch. Remembers the choice, and always prints in light colours. */
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    let wasDark = false;
    const before = () => { wasDark = document.documentElement.classList.contains("dark"); document.documentElement.classList.remove("dark"); };
    const after = () => { if (wasDark) document.documentElement.classList.add("dark"); };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => { window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, []);

  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch { /* private mode: ignore */ }
  }

  return (
    <button type="button" onClick={toggle} aria-pressed={dark} aria-label="Dark mode" className="btn-ghost shrink-0 whitespace-nowrap !px-2.5 !py-1.5 !text-xs sm:!px-3">
      {dark ? "Light mode" : "Dark mode"}
    </button>
  );
}
