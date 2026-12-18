import type { Metadata, Viewport } from "next";
import { Noto_Sans_Bengali, Noto_Sans_Devanagari, Noto_Sans_Tamil } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

// Self-hosted (SIL OFL): Atkinson Hyperlegible for reading, Bricolage Grotesque for headings.
const body = localFont({
  src: [
    { path: "./fonts/Atkinson-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Atkinson-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-body",
  display: "swap",
});
const display = localFont({ src: "./fonts/Bricolage-Variable.woff2", weight: "200 800", variable: "--font-display", display: "swap" });
const notoDeva = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "700"], variable: "--font-noto-deva", display: "swap" });
const notoTamil = Noto_Sans_Tamil({ subsets: ["tamil"], weight: ["400", "700"], variable: "--font-noto-tamil", display: "swap" });
const notoBengali = Noto_Sans_Bengali({ subsets: ["bengali"], weight: ["400", "700"], variable: "--font-noto-bengali", display: "swap" });

export const metadata: Metadata = {
  title: "BriefReady: turn a vague request into a clear brief",
  description: "Paste a project request. See what is confirmed, what is unclear and what is missing, then copy a draft brief and client questions.",
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Runs before the page paints so there is no flash: saved choice first, otherwise the device setting.
const THEME_SCRIPT = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body className={`${body.variable} ${display.variable} ${notoDeva.variable} ${notoTamil.variable} ${notoBengali.variable} relative min-h-[100dvh] font-sans`}>
        <div aria-hidden="true" className="liquid-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden">
          <div className="liquid-blob liquid-blob-1" />
          <div className="liquid-blob liquid-blob-2" />
          <div className="liquid-blob liquid-blob-3" />
          <div className="liquid-blob liquid-blob-4" />
        </div>
        {children}
      </body>
    </html>
  );
}
