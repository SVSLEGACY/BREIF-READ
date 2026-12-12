import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], display: "swap" });

export const metadata: Metadata = {
  title: "BriefReady: turn a vague request into a clear brief",
  description: "Paste a project request. See what is confirmed, what is unclear and what is missing, then copy a draft brief and client questions.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Runs before the page paints so there is no flash: saved choice first, otherwise the device setting.
const THEME_SCRIPT = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body className={inter.className}>{children}</body>
    </html>
  );
}
