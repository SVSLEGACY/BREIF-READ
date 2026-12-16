# BriefReady — Round 3 Implementation & Technical Notes

**Repository:** `github.com/SVSLEGACY/BREIF-READ` (`main` branch)  
**Live Deployment:** `https://breif-read.vercel.app/`  
**Stack (Unchanged Core):** Next.js `14.2.15` (App Router), React `18.3.1`, TypeScript `5.5.3`, Tailwind CSS `3.4.6`, Zod `3.23.8`, Google Gemini `v1beta` REST API (`lottie-web` kept from Round 2 for the scanning overlay; zero new dependencies added in Round 3).

---

## 1. Completed Round 3 Improvements

### Phase 1: Shareable Client Clarification Link (`#fragment` Zero-Server Flow)
- **Zero-storage `#fragment` encoding (`lib/clarifyLink.ts`):** Encodes open questions (`v: 1`, `projectType`, optional `context` off by default, and High-priority-first `questions` up to 10) using built-in `CompressionStream("deflate-raw")` + URL-safe `base64url` after `#` (`c1.` compressed or `u1.` UTF-8 fallback), so no client questions ever reach server logs or any database.
- **Length safety & validation:** Enforces a `2000`-character URL budget (`MAX_CLARIFY_URL_LEN`): automatically omits `context` first if exceeded, warns the builder if still over limit, and validates decoded payloads with Zod (`ClarifyPayloadSchema`), separating `empty`, `malformed`, and `unsupported_version` (`v !== 1`) errors cleanly.
- **Client `/clarify` response route (`app/clarify/page.tsx`):** Pure client page making zero AI or server calls, featuring mobile-ready `44px` tap targets, High-first questions, suggested chips, free-text input, per-question **Skip/Unskip**, progress bar, Light/Dark theme, **Copy reply**, **Share via WhatsApp** (`wa.me`), and **Share via Email** (`mailto:`). All untrusted fragment strings render strictly through React JSX text nodes to prevent script injection.
- **Builder link UI & rules-only reply merge (`components/AskClient.tsx`, `lib/rules.ts`, `lib/merge.ts`):** Added **Include short context** (off by default), **Create client link**, **Copy link**, and length warnings. Added `extractReplyFromText` in `lib/rules.ts` so strict numbered replies (e.g. `1. What style do you want?: Minimal`) are matched to topics with exact verbatim offsets even without Gemini.

### Phase 2: Brief Revision History & Scope-Creep Diff
- **Snapshot persistence (`lib/snapshots.ts`, `lib/history.ts`):** Captures timestamp, label (`Original request`, `Client reply merged`, `Answers applied`, `Manual edit`), optional user note, verified items (`topic`, `status`, `quote`/`answer`, `source`), fields, checklist, exclusions, clarity %, and risk level inside browser `localStorage` (`briefready.history.v1`, 10 drafts max), capped at `20` snapshots per draft while always preserving snapshot `[0]` (`Original request`). All storage reads/writes are wrapped in `try/catch` with `sanitizeSnapshots` defensive parsing.
- **Automatic & manual snapshots (`app/page.tsx`):** Automatically snapshots initial analysis, every reply merge, and every typed-answer batch, plus **Save snapshot** controls (on Step 4 Draft and inside History with optional note).
- **Timeline & scope-creep diff (`lib/diff.ts`, `components/HistoryPanel.tsx`):** Side panel on desktop / slide-over drawer on mobile with **Revisions & diff** and **Saved drafts** tabs, clarity delta timeline badges, selectable **From** / **To** snapshots (defaulting `Original` vs `Latest`), **Added**, **Changed** (`before -> after` with `quote` / `client reply` / `your answer` source), **Removed**, collapsed **Unchanged**, and **`Added after original request`** scope-growth badges.
- **Verified client change summary (`formatChangeSummary`):** One-click **Copy change summary** in **Standard**, **WhatsApp**, and **Formal Email** tones built strictly from verified quotes and user answers.

### Phase 3: UI/UX Polish Pass (All 7 Items)
1. **Sticky status bar (`components/StickyStatusBar.tsx`, `lib/score.ts`):** Displays SVG circular clarity ring, icon + Risk badge, **Ready to send / Not ready yet** pill (`isReadyToSend`: true only when **zero High-priority checklist items are unsettled AND weighted clarity >= 70%**), `"Saved in this browser"` label, and desktop wide-screen view switcher.
2. **Multi-stage progress & retry (`components/LoadingAnimation.tsx`, `app/page.tsx`):** Shows `Reading` → `Verifying quotes` → `Building questions` stages during extraction/analysis (supporting up to 60s multimodal extraction) plus an inline **Retry** action on error banners with `aria-live="polite"` / `role="alert"`.
3. **Click-a-highlight keyboard popover (`components/HighlightedText.tsx`, `app/page.tsx`):** Clicking or pressing `Enter`/`Space` on an `unclear` highlight explains why it is vague and offers 2–4 one-tap clarifications that settle the item, update fields & clarity immediately, and close cleanly on `Esc` while restoring focus back to the exact `<mark>`.
4. **Autosave, keyboard shortcuts, Undo/Redo & toasts (`app/page.tsx`, `components/CopyButton.tsx`):** `"Saved in this browser"` status, `Ctrl+Enter` (`Cmd+Enter`) to analyse from `#request`, `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` (plus **Undo / Redo** buttons) for Step 4 brief edits, and non-blocking copy/action toasts.
5. **Phone layout (`360x640` & `390x844`):** Fixed mobile bottom action bar (`Back` / `Copy` / `Next`) on `< sm`, `44px` minimum tap targets on buttons/chips/stepper controls, full-width stacked chips on phones, and zero horizontal overflow down to `360x640`.
6. **Accessibility & first-run guide (`components/StatusIcon.tsx`, `app/globals.css`, `app/page.tsx`):** Added inline SVG status icons paired with every status label (`Confirmed`, `Unclear`, `Missing`, `Conflict`, `Ready to send`, `Scope risk`), WCAG-safe contrast across soft light (`#fafafb` / `zinc-700`) and dark (`zinc-900` / `zinc-300`) modes, visible focus outlines, `aria-live` announcements, and a dismissible **Quick guide (first run)** banner persisted via `localStorage`.
7. **Three-pane wide workspace (`app/page.tsx`):** Added a toggleable **3-pane view** (`1. Original request` | `2. Review & clarify` | `3. Live draft`) on `xl:` wide screens while keeping the 4-step Stepper workflow on phones and default step-by-step screens.

---

## 2. Core Guarantees & Round 2 Bug Fixes Included
- **Zero-hallucination guarantee preserved:** AI still never writes brief prose or invents requirements; every `Confirmed`/`Unclear` item and diff entry traces back to verbatim substring matching (`lib/verifyQuotes.ts`) or explicit user answers (`To be confirmed` otherwise).
- **Round 2 fixes carried in:**
  - Fixed invalid Tailwind opacity class `/92` → `/95` on `LoadingAnimation.tsx` backdrop and added `prefers-reduced-motion` support.
  - Restored `FlagsPanel` empty-state rendering (`No conflicts left.`) after all conflicts are dismissed.
  - Added `readJson()` helper in `app/page.tsx` so non-JSON server/gateway responses (e.g. `413` / `504`) show clear errors instead of `SyntaxError`.
  - Synced unedited Step 4 deliverables checklist lines (`syncChecklistWithFields`) with Step 3 clarifications, fixed drag-and-drop flicker, added instant `.txt`/`.md` loading, and aligned `tests/e2e/e2e.py` selectors with read-only question paragraphs and Windows clipboard CRLF normalization.

---

## 3. Testing Summary (Verified Locally)
- **TypeScript typecheck (`npx.cmd tsc --noEmit`):** Exit code `0` (zero errors).
- **Next.js production build & lint (`npm.cmd run build`):** Compiled cleanly (`/` `103 kB`, `/clarify` `2.57 kB`, all 4 API routes built, `0` warnings/errors).
- **Unit & integration suite (`npm.cmd test` — `tests/run.ts`):** **44 / 44 passed**, covering quote verification, Hinglish/Devanagari rules, fallback paths, `clarifyLink` round trip / compression / version errors / XSS safety, numbered reply rules merge, 20-snapshot capping, corrupt storage resilience, diff logic, 3-tone summaries, and `isReadyToSend`.
- **Browser E2E suite (`tests/e2e/e2e.py` against `tests/e2e/mock_gemini.py`):** **128 / 128 passed, 0 failed**, covering desktop (`1280x900`, `1440x900`), mobile (`390x844` and `360x640`), dark/light modes, print layout, `/clarify` full merge loop & XSS safety, revision timeline & scope-creep diff copy, walkthrough persistence, `Ctrl+Enter`, highlight popover `Esc` focus restoration & settlement, Undo/Redo, 3-pane workspace, API validation limits, and zero console/page errors.

---

## 4. Plan Changes & Notes
- **No new npm runtime dependencies added:** Built `#fragment` compression using Web/Node standard `CompressionStream("deflate-raw")` with a clean UTF-8 base64url fallback (`u1.`).
- **3-pane workspace as an `xl:` mode toggle instead of replacing Steps 1–4 by default:** Keeps the familiar 4-step guided flow intact on laptops (`1280px`) and all phones while offering a single-click **3-pane view** on wide screens.
- **Local Python `.venv` for Playwright E2E:** Installed Python `playwright` inside a gitignored `.venv` driving installed Microsoft Edge (`channel="msedge"`) so all 128 browser assertions run cleanly on Windows without adding packages to `package.json`.

---

## 5. Team Member Contributions
- **Soham (Solo Developer):** Architecture, prompt & quote-verification design, Next.js frontend & API routes, Round 2 multimodal OCR/history/theming improvements, Round 3 Phases 1–3 implementation (`/clarify` link flow, revision snapshots & scope-creep diff, UI/UX & accessibility polish), automated unit & Playwright E2E test suites, and deployment setup.


## Final review pass: bugs fixed and plain-language redesign

**Bugs found while testing the Round 2 + Round 3 flow (all fixed, with regression tests)**
1. A numbered `/clarify` reply was only parsed by code when the model call failed; if Gemini succeeded but returned nothing, client answers were silently lost. Code now reads the strict numbered lines first, then adds model items.
2. Our own echoed question text (`You wrote "ASAP"...`) was scanned as client wording and created fake Unclear items. Those ranges are now skipped.
3. "Copy change summary" repeated the source tag, e.g. `(client reply) (client reply, added after original request)`. The suffix is now stripped for display.
4. Promise-only chips ("A fixed amount I will share") are no longer treated as a settled answer in the reply merge; they stay "To be confirmed".
5. The first-run walkthrough e2e test raced hydration; it now waits for the banner.

**UI simplification**
- Plainer labels: "Clarity: 27%" is now "27% clear", "Scope risk" is "Scope-creep risk", "Not ready yet" is "Not ready to send", "3-pane view" is "Side by side".
- Review summary card no longer repeats the badges already in the sticky status bar.
- Client page: removed the internal "High" priority tag, simpler wording ("A few quick questions about your project", "N of M done").
- Undo/Redo are quiet text links; only "Copy final message" is a filled primary button, other Copy buttons are outlined.
- New visual identity: self-hosted Atkinson Hyperlegible (body) and Bricolage Grotesque (headings), both SIL OFL, in `app/fonts/`; cool slate palette with a navy primary (`ink`) replacing pure black/white. Removing the Google Fonts request also lets `npm run build` work offline.

**Verification:** `tsc` clean, 44/44 unit tests, 128/128 browser tests, production build succeeds.

---

## 6. Phase 4: Multi-Language Support (Marathi, Tamil, Bengali)
- **Rules & Pattern Matching (`lib/rules.ts`):** Extended `scanVague` and `fallbackExtract` with native-script and Roman-transliteration rules for **Marathi** (`लवकर`, `स्वस्त`, `छान`, `साधी`, `आधुनिक`, `लवचिक`, `lavkar`, `swast`, `chhan`, `sadhi`), **Tamil** (`சீக்கிரம்`, `உடனே`, `மலிவான`, `நவீன`, `எளிமையான`, `நல்ல`, `seekiram`, `malivu`, `naveena`, `nalla`), and **Bengali** (`তাড়াতাড়ি`, `জরুরি`, `সস্তা`, `কম বাজেট`, `আধুনিক`, `সহজ`, `ভালো`, `taratari`, `sosta`, `bhalo`, `sohoj`), plus native page/product/currency/UPI/timeframe extractors without duplicating existing Hindi Devanagari matches.
- **Unicode & Combining-Character Safety (`lib/verifyQuotes.ts`, `components/HighlightedText.tsx`):** Updated `findQuote` to segment text into Unicode grapheme clusters (`Intl.Segmenter` + combining-mark fallback) and fold each cluster via `.normalize("NFC")`, guaranteeing NFD/NFC equivalence and ensuring highlight `[start, end)` offsets never cut mid-combining-mark or mid-surrogate-pair.
- **Prompt, Voice Transcription & Language Detection (`lib/prompt.ts`, `lib/gemini.ts`, `app/api/extract/route.ts`, `app/page.tsx`):** Updated extraction and analysis prompts to preserve exact non-English quotes without translation, added `[[LANG:<code>]]` detection on `/api/extract` (with deterministic script fallback), and displayed a `Language: <Name> (<code>)` badge in Step 1.
- **Fonts & Samples (`app/layout.tsx`, `tailwind.config.ts`, `lib/samples.ts`):** Added `Noto_Sans_Devanagari`, `Noto_Sans_Tamil`, and `Noto_Sans_Bengali` via `next/font/google` (`display: "swap"`) alongside the existing local Latin fonts, and appended Marathi, Tamil, and Bengali sample requests.
- **Known Limits (Honest Documentation):**
  - **Telugu and Gujarati** were omitted in this pass per scope priority ("only if time remains") to keep all shipped terms high-confidence and verified.
  - **Google Fonts build network note:** Loading `Noto Sans` families via `next/font/google` requires outbound access to Google Fonts during `next build` (local self-hosted fonts remain for Latin UI).
  - **Dialect / Roman spelling variety:** Informal regional Roman spellings (e.g., `taarataari` vs `taratari`, spoken contractions) not explicitly listed rely on Gemini's multilingual extraction rather than regex fallback.
  - **Voice notes (`/api/extract`):** Live audio transcription quality depends on audio clarity and Gemini availability; deterministic rule fallback applies only to text once extracted.
