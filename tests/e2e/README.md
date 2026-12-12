# Browser tests

100+ end-to-end checks (four-step flow, typed answers, before/after, dark mode, desktop, phone, copy buttons, exports, answer chips, reply merge, flags, errors, XSS, long text, API limits).
They run against a mock Gemini server, so no API key is needed.

```bash
pip install playwright && playwright install chromium
npm run build
python3 tests/e2e/mock_gemini.py &
GEMINI_API_KEY=test GEMINI_BASE_URL=http://127.0.0.1:3222 RATE_LIMIT_PER_MIN=1000 npm run start -- -p 3111 &
python3 tests/e2e/e2e.py
```
