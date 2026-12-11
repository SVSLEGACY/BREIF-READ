import json, sys, urllib.request
from playwright.sync_api import sync_playwright
BASE = "http://localhost:3111"
fails = []; log = []
def check(name, cond, extra=""):
    (log if cond else fails).append(("PASS " if cond else "FAIL ") + name + (" :: " + str(extra) if (extra and not cond) else ""))

def post(path, body, raw=False):
    data = body if raw else json.dumps(body).encode()
    req = urllib.request.Request(BASE + path, data=data, headers={"content-type": "application/json"})
    try:
        r = urllib.request.urlopen(req); return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")

STEPNAME = {1: "Paste", 2: "Review", 3: "Send"}
def go(pg, n):
    pg.click(f"nav[aria-label=Steps] button:has-text('{STEPNAME[n]}')")
    pg.wait_for_timeout(100)

def analyse(pg, text):
    if not pg.locator("#request").is_visible(): go(pg, 1)
    pg.fill("#request", text)
    with pg.expect_response(lambda r: "/api/analyse" in r.url):
        pg.click("text=Analyse request")
    pg.wait_for_selector("text=Here’s what we found") if False else pg.wait_for_selector("[aria-label=Summary]", timeout=20000)
    pg.wait_for_timeout(150)

def invariant(pg, text, label):
    if not pg.locator("section[aria-label='Original request']").is_visible(): go(pg, 2)
    shown = pg.eval_on_selector("section[aria-label='Original request'] p.whitespace-pre-wrap", "e=>e.textContent")
    check(f"{label}: original text preserved exactly in highlight panel", shown == text.strip(), (shown[:80], text[:80]))

def no_overflow(pg): return not pg.evaluate("document.documentElement.scrollWidth > window.innerWidth")

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1280, "height": 900}, permissions=["clipboard-read", "clipboard-write"])
    pg = ctx.new_page(); errors = []
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    pg.goto(BASE)
    check("home loads with title", "BriefReady" in pg.title())
    check("Analyse disabled when empty", pg.is_disabled("text=Analyse request"))
    check("steps 2 and 3 locked before analysis", pg.is_disabled("nav[aria-label=Steps] button:has-text('Review')") and pg.is_disabled("nav[aria-label=Steps] button:has-text('Send')"))
    check("step 1 is current", pg.get_attribute("nav[aria-label=Steps] button:has-text('Paste')", "aria-current") == "step")

    seen = []
    for _ in range(4):
        pg.click("text=Try a sample request"); seen.append(pg.input_value("#request"))
    check("4 samples cycle and are distinct", len(set(seen)) == 4, seen)
    bakery = seen[1]

    # ---- step 2: review
    analyse(pg, bakery)
    check("moves to step 2 automatically", pg.get_attribute("nav[aria-label=Steps] button:has-text('Review')", "aria-current") == "step")
    check("no AI-fallback notice when model works", pg.locator("text=rules-based review only").count() == 0)
    check("confirmed items shown", pg.locator("section[aria-label=Confirmed] li").count() >= 1)
    check("unclear items shown", pg.locator("section[aria-label=Unclear] li").count() >= 4)
    check("missing items appear as questions with a Missing tag", pg.locator("li[data-label=missing]").count() >= 3 and pg.locator("li[data-label=missing] >> text=Missing").count() >= 3)
    check("review list no longer repeats a separate Missing group", pg.locator("section[aria-label=Missing]").count() == 0)
    check("summary chips: counts and clarity", pg.locator("text=Clarity:").count() == 1 and pg.locator("text=confirmed").count() >= 1 and pg.locator("text=Scope risk:").count() == 1)
    check("conflicts hidden by default", pg.locator("section[aria-label=Conflicts]").count() == 0)
    invariant(pg, bakery, "bakery")
    check("questions: High first", pg.locator("section[aria-label='Still to decide'] ol li").first.inner_text().split("\n")[0].strip() == "High")
    pg.locator("mark").first.click()
    check("clicking highlight activates review item", pg.locator("ul li button.row-active").count() == 1)
    pg.locator("section[aria-label=Unclear] li button").nth(1).click()
    check("clicking review item rings highlight", pg.locator("mark.ring-2").count() >= 1)

    # answer chips
    before = pg.inner_text("text=Clarity:")
    chip = pg.locator("[role=group] button:text-is('Clean and minimal')").first
    chip.click()
    check("chip marked pressed and question tagged Answered", chip.get_attribute("aria-pressed") == "true" and pg.locator("li[data-label] >> text=Answered").count() >= 1)
    check("clarity score goes up after answering", pg.inner_text("text=Clarity:") != before)
    pg.fill("textarea[aria-label='Question 1']", "Edited question one?")
    pg.click("text=Copy questions"); pg.wait_for_selector("text=Copied")
    q = pg.evaluate("navigator.clipboard.readText()")
    check("copy questions numbered + edited + excludes answered", q.startswith("Questions to confirm") and "1. [High] Edited question one?" in q and "What do you mean by \"modern\"" not in q, q[:200])

    # ---- step 3: brief
    pg.click("text=Next: build the brief")
    check("moves to step 3", pg.get_attribute("nav[aria-label=Steps] button:has-text('Send')", "aria-current") == "step")
    check("chip answer filled into brief with a note", pg.input_value("#f-design") == "Clean and minimal" and pg.locator("text=Selected answer (not from the original request)").count() == 1)
    pg.fill("#f-pages", "Home, Menu, Contact")
    pg.fill("textarea[aria-label='Deliverables checklist']", "[ ] Edited line")
    pg.click("text=Copy brief"); pg.wait_for_selector("text=Copied")
    clip = pg.evaluate("navigator.clipboard.readText()")
    check("copy brief has edited value and header", "Pages / sections: Home, Menu, Contact" in clip and "PROJECT BRIEF" in clip, clip[:120])
    check("copy brief marks undecided as To be confirmed", "Deadline: To be confirmed" in clip)
    pg.click("text=Copy checklist"); pg.wait_for_selector("text=Copied")
    check("copy checklist has edit", "[ ] Edited line" in pg.evaluate("navigator.clipboard.readText()"))
    # un-select chip in step 2, restored in step 3
    go(pg, 2); pg.locator("[role=group] button:text-is('Clean and minimal')").first.click(); go(pg, 3)
    check("un-selecting restores To be confirmed", pg.input_value("#f-design") == "To be confirmed", pg.input_value("#f-design"))

    # merge
    pg.click("summary:has-text('I got the client')")
    pg.fill("textarea[aria-label='Client reply']", "Thanks! Deadline is 20 January. Budget is Rs 25,000.")
    pg.click("text=Merge reply into brief"); pg.wait_for_selector("text=What changed")
    wc = pg.inner_text("[aria-label='What changed']")
    check("merge: change log lists deadline and budget", "20 January" in wc and "Rs 25,000" in wc)
    check("merge: deadline field shows reply quote with source", pg.input_value("#f-deadline") == "20 January (client reply)", pg.input_value("#f-deadline"))
    check("merge: budget field shows reply quote", pg.input_value("#f-budget") == "Rs 25,000 (client reply)")
    check("merge: user's edit to another field survives", pg.input_value("#f-pages") == "Home, Menu, Contact")
    check("merge: reply highlighted in its own panel", pg.locator("[aria-label='Client reply highlighted'] mark").count() == 2)
    go(pg, 2)
    check("merge: answered questions removed", pg.locator("textarea[aria-label^='Question']:has-text('exact date')").count() == 0 and pg.locator("textarea[aria-label^='Question']:has-text('amount or range')").count() == 0)
    check("merge: items tagged Client reply", pg.locator("text=Client reply").count() >= 2)
    invariant(pg, bakery, "after merge")
    go(pg, 3)
    pg.fill("textarea[aria-label='Client reply']", "no idea yet"); pg.click("text=Merge reply into brief")
    pg.wait_for_selector("text=No answers were found in the reply")
    check("merge again restarts from the original", pg.input_value("#f-deadline") == "To be confirmed", pg.input_value("#f-deadline"))
    check("re-merge keeps edit", pg.input_value("#f-pages") == "Home, Menu, Contact")

    # exports
    pg.click("text=Copy as email"); pg.wait_for_selector("text=Copied")
    check("export: email text", pg.evaluate("navigator.clipboard.readText()").startswith("Subject: A few quick questions"))
    pg.click("text=Copy as chat message"); pg.wait_for_selector("text=Copied")
    check("export: chat text", pg.evaluate("navigator.clipboard.readText()").startswith("Hi! Quick questions"))
    check("extra exports are tucked into More options", not pg.locator("text=Copy scope summary").is_visible())
    pg.click("summary:has-text('More options')")
    pg.click("text=Copy scope summary"); pg.wait_for_selector("text=Copied")
    scope = pg.evaluate("navigator.clipboard.readText()")
    check("export: scope summary confirmed only + open list", scope.startswith("SCOPE SUMMARY") and "online ordering" in scope and "Not settled yet" in scope and "modern" not in scope, scope[:200])
    with pg.expect_download() as dl:
        pg.click("text=Download brief (.md)")
    d = dl.value; md = open(d.path(), encoding="utf-8").read()
    check("export: markdown download", d.suggested_filename == "project-brief.md" and "# Project brief (draft)" in md and "Home, Menu, Contact" in md, md[:120])
    pg.evaluate("window.__printed=0; window.print=()=>{window.__printed++}; 0")
    pg.click("text=Print / Save as PDF")
    check("export: print button calls print", pg.evaluate("window.__printed") == 1)
    pg.emulate_media(media="print")
    check("print layout hides controls but keeps the brief", pg.locator("#f-pages").is_visible() and not pg.locator("text=Merge reply into brief").is_visible() and not pg.locator("text=Copy as email").is_visible())
    pg.emulate_media(media="screen")

    # re-analyse and model edge cases
    analyse(pg, "Build a modern website quickly")
    check("re-analyse replaces results", pg.locator("section[aria-label=Confirmed] li").count() <= 1)
    check("active reset after re-analyse", pg.locator("mark.ring-2").count() == 0)
    invariant(pg, "Build a modern website quickly", "vague")
    analyse(pg, "Need a site. FAKEQUOTE here")
    check("fake AI quote is dropped and reported", pg.locator("text=removed because their quote was not found").count() == 1)
    check("fake quote not shown as item", pg.locator("text=exactly ten pages").count() == 0)
    analyse(pg, "Need a site. BADJSON please")
    check("bad JSON -> fallback notice", pg.locator("text=did not respond correctly").count() == 1)
    analyse(pg, "Need a site. HTTP500 please")
    check("API 500 -> fallback notice", pg.locator("text=did not respond correctly").count() == 1)
    ov = "Need a modern website OVERLAP for me"
    analyse(pg, ov); invariant(pg, ov, "overlap")
    check("overlap renders marks", pg.locator("mark").count() >= 2)
    xss = "<script>window.__x=1</script><img src=x onerror=window.__x=1> need a site"
    analyse(pg, xss)
    check("XSS not executed", pg.evaluate("window.__x") is None)
    invariant(pg, xss, "xss")
    analyse(pg, "a" * 3000)
    check("long unbroken text does not overflow page (desktop)", no_overflow(pg))
    hing = "Bhai mujhe apne gym ke liye ek simple website chahiye, 5 pages ke saath, 20 January tak ready chahiye."
    analyse(pg, hing); invariant(pg, hing, "hinglish")
    check("Hinglish confirmed 5 pages", pg.locator("section[aria-label=Confirmed] li:has-text('5 pages')").count() == 1)
    emoji = "Need a 🚀 website with café menu – ready ASAP… “quotes”"
    analyse(pg, emoji); invariant(pg, emoji, "unicode")

    # conflicts shown only on request
    analyse(pg, "Need a simple website with 8 pages ASAP")
    check("conflicts hidden until asked", pg.locator("section[aria-label=Conflicts]").count() == 0)
    btn = pg.locator("button:has-text('Show conflicts')")
    check("'Show conflicts' button with a count", btn.count() == 1 and "(" in btn.inner_text())
    btn.click()
    check("conflict about 'simple' shown", pg.locator("section[aria-label=Conflicts]").count() == 1 and "simple" in pg.inner_text("section[aria-label=Conflicts]"))
    n = pg.locator("section[aria-label=Conflicts] >> text=Dismiss").count()
    for _ in range(n): pg.locator("section[aria-label=Conflicts] >> text=Dismiss").first.click()
    check("conflicts can be dismissed", n >= 1 and pg.locator("text=No conflicts left").count() == 1)
    analyse(pg, "Online store for 50 products, pay by UPI, ready by 20 January")
    go(pg, 3)
    check("online store type: payments and products fields", pg.locator("#f-payments").count() == 1 and pg.locator("#f-products").count() == 1)

    # ---- dark mode
    pg.click("button[aria-label='Dark mode']")
    check("dark mode on: html class and dark background", pg.evaluate("document.documentElement.classList.contains('dark')") and pg.evaluate("getComputedStyle(document.body).backgroundColor") in ("rgb(9, 9, 11)", "rgb(10, 10, 10)"), pg.evaluate("getComputedStyle(document.body).backgroundColor"))
    check("dark mode: text is light", pg.evaluate("getComputedStyle(document.body).color") in ("rgb(244, 244, 245)", "rgb(250, 250, 250)"), pg.evaluate("getComputedStyle(document.body).color"))
    check("dark mode: toggle says Light mode and is pressed", pg.get_attribute("button[aria-label='Dark mode']", "aria-pressed") == "true" and "Light mode" in pg.inner_text("button[aria-label='Dark mode']"))
    pg.reload()
    check("dark mode survives reload (no flash)", pg.evaluate("document.documentElement.classList.contains('dark')"))
    analyse(pg, bakery); go(pg, 2)
    pg.screenshot(path="/tmp/final_dark_step2.png", full_page=True)
    go(pg, 3); pg.screenshot(path="/tmp/final_dark_step3.png", full_page=True)
    pg.click("button[aria-label='Dark mode']")
    check("light mode restored", not pg.evaluate("document.documentElement.classList.contains('dark')"))
    analyse(pg, bakery); pg.locator("mark").first.click()
    pg.screenshot(path="/tmp/final_light_step2.png", full_page=True)
    go(pg, 3); pg.screenshot(path="/tmp/final_light_step3.png", full_page=True)
    check("desktop: no console/page errors", not errors, errors)

    # ---- phone
    mctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    m = mctx.new_page(); merr = []
    m.on("console", lambda x: merr.append(x.text) if x.type == "error" else None)
    m.goto(BASE)
    check("mobile step 1: no overflow", no_overflow(m))
    analyse(m, bakery)
    check("mobile step 2: summary and questions visible, no overflow", m.locator("[aria-label=Summary]").is_visible() and m.locator("li[data-label]").first.is_visible() and no_overflow(m))
    m.screenshot(path="/tmp/final_mobile_step2.png", full_page=True)
    m.click("text=Next: build the brief")
    check("mobile step 3: brief and send visible, no overflow", m.locator("#f-pages").is_visible() and m.locator("text=Copy as email").is_visible() and no_overflow(m))
    m.screenshot(path="/tmp/final_mobile_step3.png", full_page=True)
    analyse(m, "a" * 3000)
    check("mobile: long text no overflow (step 2)", no_overflow(m))
    go(m, 3); check("mobile: long text no overflow (step 3)", no_overflow(m))
    m.click("button[aria-label='Dark mode']")
    go(m, 2); check("mobile dark: no overflow", no_overflow(m))
    check("mobile: no console errors", not merr, merr)

    # ---- API
    check("API rejects too-short text", post("/api/analyse", {"text": "hi"})[0] == 400)
    check("API rejects >4000 chars", post("/api/analyse", {"text": "x" * 4001})[0] == 400)
    check("API rejects bad JSON body", post("/api/analyse", b"{not json", raw=True)[0] == 400)
    s, d = post("/api/analyse", {"text": bakery, "projectType": "website"})
    check("API accepts valid + returns shape", s == 200 and {"items", "questions", "score", "projectType", "flags"} <= set(d))
    check("API ignores invalid projectType", post("/api/analyse", {"text": bakery, "projectType": "hack"})[0] == 200)
    s2, d2 = post("/api/analyse", {"text": "Need a logo for my brand", "projectType": "design"})
    check("explicit project type respected", d2.get("projectType") == "design", d2.get("projectType"))
    sm, dm = post("/api/merge", {"request": bakery, "reply": "Deadline is 20 January", "analysis": d})
    check("merge API works and returns changes", sm == 200 and any("20 January" in c for c in dm.get("changes", [])))
    check("merge API rejects empty reply / bad analysis / bad body", post("/api/merge", {"request": bakery, "reply": "", "analysis": d})[0] == 400 and post("/api/merge", {"request": bakery, "reply": "ok ok", "analysis": {"x": 1}})[0] == 400 and post("/api/merge", b"nope", raw=True)[0] == 400)
    b.close()

print("\n".join(log)); print("\n".join(fails)); print(f"\n{len(log)} passed, {len(fails)} failed")
sys.exit(1 if fails else 0)
