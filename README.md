# BriefReady

Paste a vague project request and get a draft brief: what is **Confirmed**, what is **Unclear**, and what is **Missing** ("To be confirmed"), with the client's own words quoted, an editable deliverables checklist, and prioritised client questions.

Built for the TryHackingMe hackathon, Round 2. Team Legacy (solo): Soham Vishwanath Waingade.

## How it works
1. `POST /api/analyse` sends the pasted text to Google Gemini (JSON output, validated with Zod).
2. **Quote check** (`lib/verifyQuotes.ts`): every quote must appear word for word in the request. Items that fail are removed.
3. **Rules layer** (`lib/rules.ts`, `lib/topics.ts`): flags vague words, adds Missing items from a checklist for the project type, and builds the client questions.
4. **Brief builder** (`lib/brief.ts`): plain code builds the brief from confirmed quotes only. The AI never writes the brief. Everything else says "To be confirmed".
5. If the model is unavailable, a rules-only fallback still returns a labelled review, with a notice.

Nothing is stored on the server. API key stays server-side.

## Run locally
```bash
npm install
cp .env.example .env.local     # then paste your Gemini key
npm run dev                    # http://localhost:3000
npm test                       # unit tests for the core logic
```

## Deploy (Vercel)
1. Push this folder to a public GitHub repo.
2. Import the repo in Vercel.
3. Add environment variables `GEMINI_API_KEY` and `GEMINI_MODEL` (see `.env.example`).
4. Deploy, then open the link in an incognito window to check it works with no sign-in.

## Stack
Next.js 14 (React, TypeScript), Tailwind CSS, Next.js API routes, Google Gemini API, Zod. The model name is read from `GEMINI_MODEL`, so it can be swapped (for example to another Gemini model) without code changes.

## Disclosure
Libraries: Next.js, React, Tailwind CSS, Zod, tsx (tests). AI model inside the product: Google Gemini (set by `GEMINI_MODEL`). No templates or boilerplate beyond the standard Next.js setup.
