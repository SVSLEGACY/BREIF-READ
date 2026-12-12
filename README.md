# BriefReady

Paste a vague client project request and get a draft brief: what is **Confirmed**, what is **Unclear**, and what is **Missing** ("To be confirmed"), with the client's own words quoted, an editable deliverables checklist, and prioritised client questions.

Built for the TryHackingMe hackathon (Round 2). Team Legacy (solo): Soham Vishwanath Waingade.

![Review step](docs/screenshot-desktop.png)
![Clarify step](docs/screenshot-clarify.png)
![Draft step (before and after)](docs/screenshot-send.png)
![Dark mode](docs/screenshot-dark.png)

## What it does
Four simple steps: **1 Paste**, **2 Review** (problems only), **3 Clarify** (answer the questions), **4 Draft** (before / after and the brief). Light and dark themes (the switch is top right; your choice is remembered).

- **Core:** paste request, review (Confirmed / Unclear / Missing with quotes), editable brief and checklist, prioritised questions, copy buttons, clarity score, sample requests, phone layout.
- **Clarify step:** every missing or vague point becomes a question. Tap an answer, or **type it in your own words**. The AI shortens what you typed (it may not add numbers or facts) and picks out any other details in it, such as a budget mentioned in a deadline answer. If the AI is down, your words are used as typed.
- **Before / After:** the Draft opens with the client's original message next to a clear final message built only from confirmed quotes and your answers (marked "your answer").
- **Contradiction flags** (shown on request): warns when the request pulls in different directions (for example "simple" with 8 pages, "ASAP" with a big scope, "modern" and "classic"). Every flag shows quotes from the text and can be dismissed.
- **Clickable multiple-choice answers:** tap an answer under a question to fill it into the brief (marked as "Selected answer", not from the request). The clarity score updates.
- **Answer-merge loop:** paste the client's reply. Answers found in it become Confirmed, quoted from the reply and verified word for word. Answered questions disappear and a "What changed" log is shown.
- **Send-ready exports:** copy the open questions as an email or a chat message, copy a confirmed-only scope summary for quotes, download the brief as Markdown, or print / save as PDF.
- **Scope-risk rating:** Low / Medium / High with a one-line reason.
- **Project types:** website, online store, portfolio, app, logo / design, video, other. Each has its own list of decisions to settle.
- **Hinglish:** the prompt and rules understand common Hinglish and Devanagari wording (jaldi, sasta, 15k, kal tak).

## How it stays honest
1. `POST /api/analyse` sends the pasted text to Google Gemini (JSON output, validated with Zod; one bad item does not break the rest).
2. **Quote check** (`lib/verifyQuotes.ts`): every quote must appear word for word in the text. Items that fail are removed and counted.
3. **Rules layer** (`lib/rules.ts`, `lib/topics.ts`, `lib/contradictions.ts`): flags vague words, creates Missing items from a checklist for the project type, finds conflicts, builds questions.
4. **Brief builder** (`lib/brief.ts`, `lib/exports.ts`): plain code builds everything from confirmed quotes. The AI never writes the brief. Everything else says "To be confirmed".
5. If the model is unavailable, a rules-only fallback still returns a labelled review with a notice.

Nothing is stored on the server. The API key stays server-side.

## Run locally
```bash
npm install
cp .env.example .env.local     # then paste your Gemini key (never commit it)
npm run dev                    # http://localhost:3000
npm test                       # 27 unit tests
npm run typecheck && npm run build
```
Browser tests (100+ checks, uses a mock model, no key needed): see `tests/e2e/README.md`.

## Environment variables
| Name | Purpose |
|---|---|
| `GEMINI_API_KEY` | Secret key from Google AI Studio. Without it the rules fallback is used. |
| `GEMINI_MODEL` | Model name, default `gemini-flash-latest`. Change it here to swap models. |
| `RATE_LIMIT_PER_MIN` | Optional, default 15 requests per minute per IP. |
| `GEMINI_BASE_URL` | Optional, used by tests to point at a mock server. |

## Deploy (Vercel)
1. Import the GitHub repo in Vercel.
2. Add `GEMINI_API_KEY` and `GEMINI_MODEL` as environment variables.
3. Deploy, then open the link in an incognito window to check it works with no sign-in.

## Project layout
`app/` pages and API routes (`/api/analyse`, `/api/merge`, `/api/answers`) | `components/` UI pieces | `lib/` all logic (quote check, rules, flags, merge, exports, score) | `tests/` unit and browser tests.

## Disclosure
Libraries: Next.js, React, Tailwind CSS, Zod, tsx (tests), Playwright (browser tests). AI model inside the product: Google Gemini (set by `GEMINI_MODEL`). No templates or boilerplate beyond the standard Next.js setup.
