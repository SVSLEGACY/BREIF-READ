import type { Metadata, Viewport } from "next";
import "./globals.css";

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
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
