import base64, json, os, sys, tempfile, urllib.request
from playwright.sync_api import sync_playwright
TMP = tempfile.gettempdir()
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

STEPNAME = {1: "Paste", 2: "Review", 3: "Clarify", 4: "Draft"}
def go(pg, n):
    pg.click(f"nav[aria-label=Steps] button:has-text('{STEPNAME[n]}')")
    pg.wait_for_timeout(100)

def analyse(pg, text):
    if not pg.locator("#request").is_visible(): go(pg, 1)
    pg.fill("#request", text)
    with pg.expect_response(lambda r: "/api/analyse" in r.url):
        pg.click("text=Analyse request")
    pg.wait_for_selector("[aria-label=Summary]", timeout=20000)
    pg.wait_for_timeout(150)

def invariant(pg, text, label):
    if not pg.locator("section[aria-label='Original request']").is_visible(): go(pg, 2)
    shown = pg.eval_on_selector("section[aria-label='Original request'] p.whitespace-pre-wrap", "e=>e.textContent")
    check(f"{label}: original text preserved exactly in highlight panel", shown == text.strip(), (shown[:80], text[:80]))

def no_overflow(pg): return not pg.evaluate("document.documentElement.scrollWidth > window.innerWidth")

def qidx(pg, s):
    return pg.evaluate("(s)=>[...document.querySelectorAll('li[data-label]')].findIndex(li=>(li.querySelector('p')?.textContent||'').includes(s))", s)
def qcount(pg, s):
    return pg.evaluate("(s)=>[...document.querySelectorAll('li[data-label]')].filter(li=>(li.querySelector('p')?.textContent||'').includes(s)).length", s)
def qrow(pg, s):
    i = qidx(pg, s)
    assert i >= 0, f"question containing {s!r} not found"
    return pg.locator("li[data-label]").nth(i)
def wait_answered(pg, s):
    pg.wait_for_function("(s)=>[...document.querySelectorAll('li[data-label]')].some(li=>(li.querySelector('p')?.textContent||'').includes(s) && li.textContent.includes('Your answer:'))", arg=s)
def typed_box(pg, s): return qrow(pg, s).locator("textarea[aria-label^='Type your own']")
def current_step(pg): return pg.get_attribute("nav[aria-label=Steps] button[aria-current=step]", "aria-current")

with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge")
    ctx = b.new_context(viewport={"width": 1280, "height": 900}, permissions=["clipboard-read", "clipboard-write"])
    pg = ctx.new_page(); errors = []
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)))
    pg.goto(BASE)
    check("home loads with title", "BriefReady" in pg.title())
    check("Analyse disabled when empty", pg.is_disabled("text=Analyse request"))
    check("four steps shown: Paste, Review, Clarify, Draft", [" ".join(t.split()).split(" ",1)[1] for t in pg.locator("nav[aria-label=Steps] button").all_inner_texts()] == ["Paste", "Review", "Clarify", "Draft"])
    check("steps 2 to 4 locked before analysis", all(pg.is_disabled(f"nav[aria-label=Steps] button:has-text('{n}')") for n in ("Review", "Clarify", "Draft")))

    seen = []
    for _ in range(4):
        pg.click("text=Try a sample request"); seen.append(pg.input_value("#request"))
    check("4 samples cycle and are distinct", len(set(seen)) == 4, seen)
    bakery = seen[1]

    # ---------- step 2: review shows problems only
    analyse(pg, bakery)
    check("moves to step 2 (Review) automatically", "Review" in pg.inner_text("nav[aria-label=Steps] button[aria-current=step]"))
    check("no AI-fallback notice when model works", pg.locator("text=rules-based review only").count() == 0)
    check("review lists unclear problems", pg.locator("section[aria-label=Unclear] li").count() >= 4)
    check("review lists missing problems", pg.locator("section[aria-label=Missing] li").count() >= 3)
    check("confirmed items are tucked away by default", pg.locator("details[aria-label='Already clear'] li").count() >= 1 and not pg.locator("details[aria-label='Already clear'] li").first.is_visible())
    check("questions are NOT on the review step", pg.locator("li[data-label]").count() == 0)
    check("summary: counts, clarity, scope risk", "unclear" in pg.inner_text("[aria-label=Summary]") and "% clear" in pg.inner_text("[aria-label='Brief status bar']") and "Scope-creep risk:" in pg.inner_text("[aria-label='Brief status bar']"))
    check("conflicts hidden by default", pg.locator("section[aria-label=Conflicts]").count() == 0)
    invariant(pg, bakery, "bakery")
    pg.locator("mark").first.click()
    check("clicking highlight activates a review row", pg.locator("ul li button.row-active").count() == 1)
    pg.locator("section[aria-label=Unclear] li button").nth(1).click()
    check("clicking a review row rings its highlight", pg.locator("mark.ring-2").count() >= 1)

    # ---------- step 3: clarify
    pg.click("text=Next: clarify")
    check("moves to step 3 (Clarify)", "Clarify" in pg.inner_text("nav[aria-label=Steps] button[aria-current=step]"))
    check("questions tagged Missing / Unclear with High first", pg.locator("li[data-label=missing]").count() >= 3 and pg.locator("li[data-label=unclear]").count() >= 2 and pg.locator("li[data-label]").first.inner_text().split("\n")[0].strip() == "High")
    before = pg.locator("text=% clear").first.inner_text() if pg.locator("text=% clear").count() else ""
    chip = pg.locator("[role=group] button:text-is('Clean and minimal')").first
    chip.click()
    check("chip pressed and question marked Answered", chip.get_attribute("aria-pressed") == "true" and pg.locator("li[data-label] >> text=Answered").count() >= 1)
    chip.click()
    check("tapping the chip again un-answers it", chip.get_attribute("aria-pressed") == "false")
    chip.click()
    check("every question has a type-your-own box", pg.locator("textarea[aria-label^='Type your own']").count() >= 3)
    pg.click("text=Copy questions"); pg.wait_for_selector("text=Copied")
    q = pg.evaluate("navigator.clipboard.readText()")
    check("copy questions: numbered, answered ones left out", q.startswith("Questions to confirm") and "1. [High]" in q and "What do you mean by \"modern\"" not in q, q[:200])
    pg.click("text=Copy as email"); pg.wait_for_selector("text=Copied")
    check("ask client: email text", pg.evaluate("navigator.clipboard.readText()").startswith("Subject: A few quick questions"))
    pg.click("text=Copy as chat message"); pg.wait_for_selector("text=Copied")
    check("ask client: chat text", pg.evaluate("navigator.clipboard.readText()").startswith("Hi! Quick questions"))

    # typed answers: AI shortens and finds extra info
    check("'Use my typed answers' is disabled until something is typed", pg.is_disabled("text=Use my typed answers"))
    typed_box(pg, "exact date").fill("Maybe around 20 January, and budget about Rs 15,000")
    check("button enabled after typing", not pg.is_disabled("text=Use my typed answers"))
    pg.click("text=Use my typed answers")
    wait_answered(pg, "exact date")
    row = qrow(pg, "exact date").inner_text()
    check("typed answer shown as shortened with the original kept", "Your answer:" in row and "you typed" in row and "Maybe around 20 January" in row, row[:300])
    go(pg, 4)
    check("brief: deadline holds the tidy short answer", pg.input_value("#f-deadline") == "20 January, and budget about Rs 15,000", pg.input_value("#f-deadline"))
    check("brief: note says what you typed", "You typed" in pg.inner_text("label[for=f-deadline] + textarea + p"))
    check("brief: the budget it also found is filled in", pg.input_value("#f-budget") == "Rs 15,000", pg.input_value("#f-budget"))
    check("brief: extra info is marked as not from the request", "Mentioned in your typed answer" in pg.inner_text("label[for=f-budget] + textarea + p"))
    check("design chip value is in the brief too", pg.input_value("#f-design") == "Clean and minimal")
    go(pg, 3)
    check("the budget question was marked answered by the extra info", qrow(pg, "amount or range").locator("text=Answered").count() == 1)
    qrow(pg, "exact date").locator("text=Clear answer").click()
    go(pg, 4)
    check("clearing a typed answer restores To be confirmed", pg.input_value("#f-deadline") == "To be confirmed", pg.input_value("#f-deadline"))
    go(pg, 3)
    # invented number guard (mock returns "99 pages" for this text)
    typed_box(pg, "Which pages").fill("INVENT 5 pages maybe")
    pg.click("text=Use my typed answers"); wait_answered(pg, "Which pages")
    go(pg, 4)
    check("AI may not invent numbers: the typed words are used instead", pg.input_value("#f-pages") == "INVENT 5 pages maybe", pg.input_value("#f-pages"))
    go(pg, 3)
    typed_box(pg, "Who will provide").fill("HTTP500 I will send the photos")
    pg.click("text=Use my typed answers"); pg.wait_for_selector("text=used exactly as typed")
    go(pg, 4)
    check("if the AI fails the typed words are used as they are", pg.input_value("#f-content") == "HTTP500 I will send the photos", pg.input_value("#f-content"))

    # ---------- step 4: draft, before and after
    ba = pg.locator("section[aria-label='Before and after']")
    check("draft opens with a Before and After card beside Draft brief", ba.count() == 1 and pg.locator("section[aria-label='Before and after']").is_visible())
    check("before = the client's original message", pg.inner_text("[aria-label=Before] p").strip() == bakery)
    after = pg.inner_text("[aria-label=After] p")
    check("after = clear final message built from the brief", after.startswith("Here is what we have for your website project:") and "- Features / functions: online ordering" in after and "Still to confirm:" in after, after[:200])
    check("after marks answers that came from you", "(your answer)" in after)
    check("after does not carry the vague wording", "modern" not in after and "ASAP" not in after)
    pg.fill("#f-pages", "Home, Menu, Contact")
    check("after updates live when the brief is edited", "- Pages / sections: Home, Menu, Contact" in pg.inner_text("[aria-label=After] p"))
    pg.click("section[aria-label='Before and after'] >> text=Copy final message"); pg.wait_for_selector("section[aria-label='Before and after'] >> text=Copied")
    check("copy final message", pg.evaluate("navigator.clipboard.readText()").replace("\r\n", "\n") == pg.eval_on_selector("[aria-label=After] p", "e=>e.textContent"))
    pg.fill("textarea[aria-label='Deliverables checklist']", "[ ] Edited line")
    pg.click("text=Copy brief"); pg.wait_for_selector("text=Copied")
    clip = pg.evaluate("navigator.clipboard.readText()")
    check("copy brief has edited value and header", "Pages / sections: Home, Menu, Contact" in clip and "PROJECT BRIEF" in clip, clip[:120])
    check("copy brief marks undecided as To be confirmed", "Deadline: To be confirmed" in clip)
    pg.click("text=Copy checklist"); pg.wait_for_selector("text=Copied")
    check("copy checklist has edit", "[ ] Edited line" in pg.evaluate("navigator.clipboard.readText()"))
    pg.click("text=Copy scope summary"); pg.wait_for_selector("text=Copied")
    scope = pg.evaluate("navigator.clipboard.readText()")
    check("scope summary: confirmed only + open list", scope.startswith("SCOPE SUMMARY") and "online ordering" in scope and "Not settled yet" in scope and "modern" not in scope, scope[:200])
    check("download and print are tucked into More options", not pg.locator("text=Download brief (.md)").is_visible())
    pg.click("summary:has-text('More options')")
    with pg.expect_download() as dl:
        pg.click("text=Download brief (.md)")
    d = dl.value; md = open(d.path(), encoding="utf-8").read()
    check("markdown download", d.suggested_filename == "project-brief.md" and "# Project brief (draft)" in md and "Home, Menu, Contact" in md, md[:120])
    pg.evaluate("window.__printed=0; window.print=()=>{window.__printed++}; 0")
    pg.click("text=Print / Save as PDF")
    check("print button calls print", pg.evaluate("window.__printed") == 1)
    pg.emulate_media(media="print")
    check("print layout keeps the brief and before/after, hides controls", pg.locator("#f-pages").is_visible() and pg.locator("[aria-label=After]").is_visible() and not pg.locator("text=Copy brief").is_visible() and not pg.locator("nav[aria-label=Steps]").is_visible())
    pg.emulate_media(media="screen")

    # ---------- merge the client's reply (in Clarify)
    analyse(pg, bakery); go(pg, 3)
    pg.fill("textarea[aria-label^='Type your own']:visible >> nth=0", "draft text")  # leave a draft that must survive nothing
    pg.click("summary:has-text('I got the client')")
    pg.fill("textarea[aria-label='Client reply']", "Thanks! Deadline is 20 January. Budget is Rs 25,000.")
    pg.click("text=Merge reply into brief"); pg.wait_for_selector("text=What changed")
    wc = pg.inner_text("[aria-label='What changed']")
    check("merge: change log lists deadline and budget", "20 January" in wc and "Rs 25,000" in wc)
    check("merge: reply highlighted in its own panel", pg.locator("[aria-label='Client reply highlighted'] mark").count() == 2)
    check("merge: answered questions removed", qcount(pg, "exact date") == 0 and qcount(pg, "amount or range") == 0 and pg.locator("li[data-label]").count() >= 3)
    go(pg, 4)
    check("merge: deadline field shows reply quote with source", pg.input_value("#f-deadline") == "20 January (client reply)", pg.input_value("#f-deadline"))
    check("merge: budget field shows reply quote", pg.input_value("#f-budget") == "Rs 25,000 (client reply)")
    check("merge: final message shows the merged values", "- Deadline: 20 January (client reply)" in pg.inner_text("[aria-label=After] p"))
    go(pg, 2)
    check("merge: items tagged Client reply (inside Already clear)", pg.locator("details[aria-label='Already clear'] >> text=Client reply").count() >= 2)
    invariant(pg, bakery, "after merge")
    go(pg, 3)
    pg.fill("textarea[aria-label='Client reply']", "no idea yet"); pg.click("text=Merge reply into brief")
    pg.wait_for_selector("text=No answers were found in the reply")
    go(pg, 4)
    check("merge again restarts from the original", pg.input_value("#f-deadline") == "To be confirmed", pg.input_value("#f-deadline"))

    # ---------- re-analyse and model edge cases
    analyse(pg, "Build a modern website quickly")
    check("re-analyse replaces results and resets the answers", pg.locator("section[aria-label=Unclear] li").count() >= 2 and pg.locator("mark.ring-2").count() == 0)
    go(pg, 3); check("new analysis has no leftover answers", pg.locator("li[data-label] >> text=Answered").count() == 0)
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
    check("long unbroken text does not overflow (review)", no_overflow(pg))
    go(pg, 4); check("long unbroken text does not overflow (draft with before/after)", no_overflow(pg))
    hing = "Bhai mujhe apne gym ke liye ek simple website chahiye, 5 pages ke saath, 20 January tak ready chahiye."
    analyse(pg, hing); invariant(pg, hing, "hinglish")
    pg.click("summary:has-text('Already clear')")
    check("Hinglish confirmed 5 pages", pg.locator("details[aria-label='Already clear'] li:has-text('5 pages')").count() == 1)
    emoji = "Need a 🚀 website with café menu – ready ASAP… “quotes”"
    analyse(pg, emoji); invariant(pg, emoji, "unicode")

    # conflicts only on request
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
    go(pg, 4)
    check("online store type: payments and products fields", pg.locator("#f-payments").count() == 1 and pg.locator("#f-products").count() == 1)

    # ---------- dark mode
    pg.click("button[aria-label='Dark mode']")
    check("dark mode on: dark background", pg.evaluate("document.documentElement.classList.contains('dark')") and pg.evaluate("getComputedStyle(document.body).backgroundColor") in ("rgb(18, 25, 33)", "rgb(9, 9, 11)", "rgb(10, 10, 10)"), pg.evaluate("getComputedStyle(document.body).backgroundColor"))
    check("dark mode: text is light", pg.evaluate("getComputedStyle(document.body).color") in ("rgb(238, 240, 242)", "rgb(244, 244, 245)", "rgb(250, 250, 250)"))
    pg.reload()
    check("dark mode survives reload", pg.evaluate("document.documentElement.classList.contains('dark')"))
    analyse(pg, bakery)
    pg.screenshot(path=os.path.join(TMP, "final_dark_step2.png"), full_page=True)
    go(pg, 3); pg.locator("[role=group] button:text-is('Clean and minimal')").first.click(); pg.screenshot(path=os.path.join(TMP, "final_dark_step3.png"), full_page=True)
    go(pg, 4); pg.screenshot(path=os.path.join(TMP, "final_dark_step4.png"), full_page=True)
    pg.click("button[aria-label='Dark mode']")
    check("light mode restored", not pg.evaluate("document.documentElement.classList.contains('dark')"))
    analyse(pg, bakery); pg.screenshot(path=os.path.join(TMP, "final_light_step2.png"), full_page=True)
    go(pg, 3)
    typed_box(pg, "exact date").fill("Maybe around 20 January, and budget about Rs 15,000")
    pg.click("text=Use my typed answers"); wait_answered(pg, "exact date")
    pg.screenshot(path=os.path.join(TMP, "final_light_step3.png"), full_page=True)
    go(pg, 4); pg.screenshot(path=os.path.join(TMP, "final_light_step4.png"), full_page=True)
    check("desktop: no console/page errors", not errors, errors)

    # ---------- Phase 1: shareable client clarification link (/clarify loop + XSS + version error)
    analyse(pg, bakery); go(pg, 3)
    pg.click("text=Create client link")
    pg.wait_for_selector("input[aria-label='Shareable client link']")
    link_url = pg.input_value("input[aria-label='Shareable client link']")
    check("clarify link: uses # fragment and /clarify path", "/clarify#" in link_url and "?" not in link_url.split("#")[0], link_url[:80])
    pg.click("text=Copy link"); pg.wait_for_selector("text=Copied")
    check("clarify link: copied to clipboard", pg.evaluate("navigator.clipboard.readText()") == link_url)

    cpg = ctx.new_page(); c_errs = []
    cpg.on("console", lambda x: c_errs.append(x.text) if x.type == "error" else None)
    cpg.on("pageerror", lambda x: c_errs.append("PAGEERROR " + str(x)))
    cpg.goto(link_url)
    cpg.wait_for_selector("ol[aria-label='Clarification questions'] li")
    cpg.locator("ol[aria-label='Clarification questions'] li").first.locator("textarea").fill("20 January")
    if cpg.locator("ol[aria-label='Clarification questions'] li").count() > 1:
        cpg.locator("ol[aria-label='Clarification questions'] li").nth(1).locator("textarea").fill("Rs 25,000")
    if cpg.locator("ol[aria-label='Clarification questions'] li").count() > 2:
        cpg.locator("ol[aria-label='Clarification questions'] li").nth(2).locator("button:has-text('Skip')").click()
    c_reply = cpg.input_value("textarea[aria-label='Generated reply text']")
    check("clarify page: numbered reply built + WhatsApp/Email links present", "1. " in c_reply and "20 January" in c_reply and cpg.locator("a:has-text('Share via WhatsApp')").get_attribute("href").startswith("https://wa.me/") and cpg.locator("a:has-text('Share via Email')").get_attribute("href").startswith("mailto:"))
    cpg.click("text=Copy reply"); cpg.wait_for_selector("text=Copied")
    copied_reply = cpg.evaluate("navigator.clipboard.readText()")
    cpg.goto(BASE + "/clarify#invalid-token")
    cpg.wait_for_selector("text=Cannot open clarification link")
    future_tok = "u1." + base64.urlsafe_b64encode(json.dumps({"v": 99, "projectType": "website", "questions": [{"id": "q1", "priority": "High", "question": "Q?"}]}).encode()).decode().rstrip("=")
    cpg.goto(BASE + "/clarify#" + future_tok)
    cpg.wait_for_selector("text=format v99")
    xss_tok = "u1." + base64.urlsafe_b64encode(json.dumps({"v": 1, "projectType": "website", "context": "<script>window.__cx=1</script>", "questions": [{"id": "qx", "priority": "High", "question": "<img src=x onerror=window.__cx=1> Style?"}]}).encode()).decode().rstrip("=")
    cpg.goto(BASE + "/clarify#" + xss_tok)
    cpg.wait_for_selector("ol[aria-label='Clarification questions'] li")
    check("clarify page: XSS script payload escaped and never executes", cpg.evaluate("window.__cx") is None)
    check("clarify page: zero console/page errors", not c_errs, c_errs)
    cpg.close()

    pg.click("summary:has-text('I got the client')")
    pg.fill("textarea[aria-label='Client reply']", copied_reply)
    pg.click("text=Merge reply into brief"); pg.wait_for_selector("text=What changed")
    wc_clarify = pg.inner_text("[aria-label='What changed']")
    check("clarify -> merge loop updates What changed log", "20 January" in wc_clarify)
    go(pg, 4)
    check("clarify -> merge updates brief deadline field", pg.input_value("#f-deadline") == "20 January (client reply)", pg.input_value("#f-deadline"))

    # ---------- Phase 2: brief revision history & scope-creep diff
    pg.click("button:has-text('Save snapshot')")
    pg.wait_for_selector("text=Snapshot saved")
    pg.click("header button:has-text('History')")
    pg.wait_for_selector("[role=dialog][aria-label='Draft history']")
    check("history opens on Revisions & diff with timeline >= 3 snapshots", pg.locator("section[aria-label='Snapshot timeline'] li").count() >= 3)
    pg.fill("input[aria-label='Snapshot note']", "Agreed after client call")
    pg.click("[role=dialog] button:has-text('Save snapshot')")
    check("manual snapshot with note appears in timeline", "Agreed after client call" in pg.inner_text("section[aria-label='Snapshot timeline']"))
    diff_box = pg.inner_text("section[aria-label='Scope-creep diff']")
    check("scope-creep diff shows Added after original request", "Added" in diff_box and "20 January" in diff_box and "Added after original request" in diff_box, diff_box[:250])
    pg.click("section[aria-label='Scope-creep diff'] button:has-text('Copy change summary')")
    pg.wait_for_selector("section[aria-label='Scope-creep diff'] button:has-text('Copied')")
    change_clip = pg.evaluate("navigator.clipboard.readText()")
    check("copy change summary outputs verified quote summary", "20 January" in change_clip and "added after original request" in change_clip, change_clip[:200])
    pg.click("[role=dialog] button:has-text('Close')")

    # ---------- Phase 3: UX polish, popover, undo/redo, sticky bar, walkthrough, 360px phone, 3-pane
    pg.set_viewport_size({"width": 1440, "height": 900})
    pg.goto(BASE)
    try:
        pg.wait_for_selector("text=How this works:", timeout=5000)
    except Exception:
        pass
    check("walkthrough banner appears on first run", pg.locator("text=How this works:").is_visible())
    pg.click("button:has-text('Got it')")
    pg.reload()
    check("walkthrough dismissal remembered across reload", pg.locator("text=How this works:").count() == 0)

    pg.fill("#request", bakery)
    pg.press("#request", "Control+Enter")
    pg.wait_for_selector("[aria-label=Summary]", timeout=20000)
    check("Ctrl+Enter analyses request + sticky status bar shown", pg.locator("[aria-label='Brief status bar']").is_visible() and "Saved in this browser" in pg.inner_text("[aria-label='Brief status bar']"))

    # Click-a-highlight keyboard popover (Enter -> Esc restores focus -> one-tap settle)
    vague_mark = pg.locator("section[aria-label='Original request'] mark.mark-unclear").first
    vague_mark.focus()
    pg.keyboard.press("Enter")
    pg.wait_for_selector("[role=dialog][aria-label='Clarify vague wording']")
    pg.keyboard.press("Escape")
    check("Esc closes highlight popover and restores focus to mark", pg.locator("[role=dialog][aria-label='Clarify vague wording']").count() == 0 and pg.evaluate("document.activeElement?.tagName === 'MARK'"))
    vague_mark.click()
    pg.wait_for_selector("[role=dialog][aria-label='Clarify vague wording']")
    pg.locator("[role=dialog][aria-label='Clarify vague wording'] button").nth(1).click()
    check("one-tap popover settles unclear highlight", pg.locator("[role=dialog][aria-label='Clarify vague wording']").count() == 0 and pg.locator("[aria-live=polite]:has-text('Settled')").count() >= 1)

    # Undo/Redo on Step 4
    go(pg, 4)
    orig_pages = pg.input_value("#f-pages")
    pg.fill("#f-pages", "Edited via test")
    pg.click("section[aria-label='Draft brief'] button:has-text('Undo')")
    check("Undo reverts brief field edit", pg.input_value("#f-pages") == orig_pages)
    pg.click("section[aria-label='Draft brief'] button:has-text('Redo')")
    check("Redo restores brief field edit", pg.input_value("#f-pages") == "Edited via test")

    # 3-pane wide workspace toggle
    pg.click("button:has-text('Side by side')")
    pg.wait_for_selector("section[aria-label='Three-pane workspace']")
    check("3-pane workspace shows Original, Review/Clarify, and Live Draft", pg.locator("text=1. Original request").is_visible() and pg.locator("text=2. Review & clarify").is_visible() and pg.locator("text=3. Live draft").is_visible())
    pg.click("button:has-text('One step at a time')")

    # Small phone 360x640 check (sticky bottom bar, 44px tap targets, full-width chips, zero overflow)
    sm_ctx = b.new_context(viewport={"width": 360, "height": 640}, is_mobile=True, has_touch=True)
    sm = sm_ctx.new_page(); sm_err = []
    sm.on("console", lambda x: sm_err.append(x.text) if x.type == "error" else None)
    sm.goto(BASE)
    if sm.locator("button:has-text('Got it')").count(): sm.click("button:has-text('Got it')")
    analyse(sm, bakery)
    check("360x640 sticky mobile nav bar visible with >=44px tap targets", sm.locator("[aria-label='Mobile navigation bar']").is_visible() and sm.locator("[aria-label='Mobile navigation bar'] button").first.bounding_box()["height"] >= 44)
    sm.click("[aria-label='Mobile navigation bar'] button:has-text('Next')")
    sm.wait_for_selector("li[data-label]")
    chip_box = sm.locator("li[data-label] [role=group] button").first.bounding_box()
    check("360x640 chips stacked full width >=44px tall and no overflow", chip_box["height"] >= 44 and chip_box["width"] >= 260 and no_overflow(sm), chip_box)
    sm.click("[aria-label='Mobile navigation bar'] button:has-text('Next')")
    check("360x640 draft step has no overflow and zero console errors", no_overflow(sm) and not sm_err, sm_err)
    sm_ctx.close()

    # ---------- phone
    mctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    m = mctx.new_page(); merr = []
    m.on("console", lambda x: merr.append(x.text) if x.type == "error" else None)
    m.goto(BASE)
    check("mobile step 1: no overflow", no_overflow(m))
    analyse(m, bakery)
    check("mobile step 2: summary and problems visible, no overflow", m.locator("[aria-label=Summary]").is_visible() and m.locator("section[aria-label=Missing] li").first.is_visible() and no_overflow(m))
    m.screenshot(path=os.path.join(TMP, "final_mobile_step2.png"), full_page=True)
    m.click("text=Next: clarify")
    check("mobile step 3: questions, typing box and ask-client visible, no overflow", m.locator("li[data-label]").first.is_visible() and m.locator("textarea[aria-label^='Type your own']").first.is_visible() and m.locator("text=Copy as email").is_visible() and no_overflow(m))
    m.screenshot(path=os.path.join(TMP, "final_mobile_step3.png"), full_page=True)
    m.click("text=Next: see the draft")
    check("mobile step 4: before/after and brief visible, no overflow", m.locator("[aria-label=After]").is_visible() and m.locator("#f-pages").is_visible() and no_overflow(m))
    m.screenshot(path=os.path.join(TMP, "final_mobile_step4.png"), full_page=True)
    analyse(m, "a" * 3000)
    for n_ in (3, 4):
        go(m, n_); check(f"mobile: long text no overflow (step {n_})", no_overflow(m))
    m.click("button[aria-label='Dark mode']")
    for n_ in (2, 3, 4):
        go(m, n_); check(f"mobile dark: no overflow (step {n_})", no_overflow(m))
    check("mobile: no console errors", not merr, merr)

    # ---------- multilingual: Marathi, Tamil, Bengali + detected language badge
    lang_cases = [
        ("Marathi", "मला माझ्या बेकरीसाठी छान आणि साधी 5 पाने असलेली वेबसाइट लवकर हवी आहे, बजेट स्वस्त ठेवा आणि UPI चालेल.", "लवकर", "mr"),
        ("Tamil", "என் கடைக்கு நவீன மற்றும் எளிமையான 5 பக்கங்கள் இணையதளம் சீக்கிரம் வேண்டும், மலிவான பட்ஜெட் மற்றும் UPI போதும்.", "சீக்கிரம்", "ta"),
        ("Bengali", "আমার দোকানের জন্য আধুনিক ও সহজ 5 পৃষ্ঠা ওয়েবসাইট তাড়াতাড়ি চাই, কম বাজেট আর UPI রাখবেন।", "তাড়াতাড়ি", "bn"),
    ]
    for lname, ltext, lquote, lcode in lang_cases:
        lfile = os.path.join(TMP, f"{lname.lower()}.txt")
        with open(lfile, "w", encoding="utf-8") as fh:
            fh.write(ltext)
        go(pg, 1)
        pg.set_input_files("input[type=file]", lfile)
        pg.wait_for_selector("[data-testid='detected-language']", timeout=5000)
        badge = pg.inner_text("[data-testid='detected-language']")
        check(f"{lname}: detected language badge shown", f"({lcode})" in badge, badge)
        analyse(pg, ltext)
        invariant(pg, ltext, lname.lower())
        mark_texts = pg.locator("mark").all_inner_texts()
        check(f"{lname}: script quote highlighted verbatim", any(lquote in m for m in mark_texts), mark_texts)
        go(pg, 3)
        q_texts = pg.locator("li[data-label] p.font-semibold").all_inner_texts()
        check(f"{lname}: English question quotes original script", any(lquote in q and ("What" in q or "Which" in q) for q in q_texts), q_texts[:3])

    # ---------- interactive language choice: Continue in Marathi vs Continue in English
    go(pg, 1)
    pg.click("button:has-text('New request')") if pg.locator("button:has-text('New request')").count() else None
    mr_prompt = "मला माझ्या बेकरीसाठी छान आणि साधी 5 पानांची वेबसाइट लवकर हवी आहे, बजेट स्वस्त ठेवा आणि UPI चालेल."
    pg.fill("#request", mr_prompt)
    pg.wait_for_selector("[aria-label='Language choice']", timeout=5000)
    check("language choice banner shown for non-English prompt", pg.locator("[aria-label='Language choice'] button:has-text('Continue in Marathi')").is_visible() and pg.locator("[aria-label='Language choice'] button:has-text('Continue in English')").is_visible())
    pg.click("[aria-label='Language choice'] button:has-text('Continue in Marathi')")
    check("Continue in Marathi toggles aria-pressed", pg.get_attribute("[aria-label='Language choice'] button:has-text('Continue in Marathi')", "aria-pressed") == "true")
    pg.click("text=Analyse request")
    pg.wait_for_selector("[aria-label=Summary]", timeout=15000)
    check("Marathi mode: Step 2 summary & stepper localized", "काय स्पष्ट करायचे आहे" in pg.inner_text("[aria-label=Summary]") and "तपासणी" in pg.inner_text("nav[aria-label=Steps]"))
    pg.click("nav[aria-label=Steps] button >> nth=2")
    pg.wait_for_timeout(150)
    check("Marathi mode: Step 3 questions & buttons localized", any("तुम्ही" in t for t in pg.locator("li[data-label] p.font-semibold").all_inner_texts()) and pg.locator("button:has-text('माझी उत्तरे वापरा')").is_visible())
    pg.click("button:has-text('क्लायंट लिंक तयार करा')")
    pg.wait_for_selector("input[aria-label='Shareable client link']", timeout=5000)
    mr_link = pg.input_value("input[aria-label='Shareable client link']")
    c_mr = ctx.new_page()
    c_mr.goto(mr_link, wait_until="networkidle")
    c_mr.click("button:has-text('₹25,000 - ₹60,000')")
    mr_reply = c_mr.input_value("textarea[aria-label='Generated reply text']")
    check("Marathi mode: /clarify client page localized", "तुमच्या प्रोजेक्टबद्दल" in c_mr.inner_text("header") and "तुमचे उत्तर" in c_mr.inner_text("[aria-label='Your reply to send back']") and "₹25,000 - ₹60,000" in mr_reply)
    c_mr.close()
    pg.click("summary:has-text('क्लायंटचे उत्तर आले आहे')")
    pg.fill("textarea[aria-label='Client reply']", mr_reply)
    with pg.expect_response(lambda r: "/api/merge" in r.url):
        pg.click("button:has-text('उत्तर ब्रीफमध्ये जोडा')")
    pg.wait_for_selector("[aria-label='What changed']", timeout=15000)
    check("Marathi mode: localized /clarify reply merges deterministically", "₹25,000 - ₹60,000" in pg.inner_text("[aria-label='What changed']"))
    pg.click("nav[aria-label=Steps] button >> nth=3")
    pg.wait_for_timeout(150)
    check("Marathi mode: Step 4 draft & final message localized", "तुमचा ड्राफ्ट ब्रीफ" in pg.inner_text("[aria-label='Draft brief']") and "आधी आणि नंतर" in pg.inner_text("[aria-label='Before and after']"))
    pg.click("button:has-text('नवीन विनंती')")
    pg.wait_for_timeout(150)
    check("New request resets UI back to English", "Analyse request" in pg.inner_text("main"))

    # ---------- Voice-to-text microphone recording (MediaRecorder -> /api/extract -> Language choice)
    vpg = ctx.new_page()
    v_errs = []
    vpg.on("console", lambda x: v_errs.append(x.text) if x.type == "error" else None)
    vpg.on("pageerror", lambda x: v_errs.append("PAGEERROR " + str(x)))
    vpg.add_init_script("""
      window.__micBlocked = false;
      window.__stoppedTracks = 0;
      const fakeStream = { getTracks: () => [{ stop: () => { window.__stoppedTracks++; } }] };
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: async () => {
            if (window.__micBlocked) throw new DOMException('Permission denied', 'NotAllowedError');
            return fakeStream;
          }
        }
      });
      window.MediaRecorder = class FakeMediaRecorder {
        constructor(_stream, opts) { this.mimeType = (opts && opts.mimeType) || 'audio/webm'; this.state = 'inactive'; }
        static isTypeSupported(t) { return t.includes('webm'); }
        start() { this.state = 'recording'; }
        stop() {
          this.state = 'inactive';
          if (this.ondataavailable) this.ondataavailable({ data: new Blob(['fake-audio-bytes'], { type: 'audio/webm' }) });
          if (this.onstop) this.onstop();
        }
      };
    """)
    vpg.goto(BASE, wait_until="networkidle")
    vpg.click("button[aria-label='Record voice note']")
    vpg.wait_for_selector("button[aria-label='Stop and transcribe voice note']")
    check("voice: voice animation renders SVG inside Stop button during recording", vpg.locator("button[aria-label='Stop and transcribe voice note'] [data-variant='voice'] svg").is_visible() and vpg.locator("#request").is_visible())
    vpg.click("button[aria-label='Cancel voice recording']")
    check("voice: Cancel stops mic cleanly without calling extract", vpg.locator("button[aria-label='Record voice note']").is_visible() and vpg.evaluate("window.__stoppedTracks >= 1"))
    vpg.click("button[aria-label='Record voice note']")
    vpg.wait_for_selector("button[aria-label='Stop and transcribe voice note']")
    with vpg.expect_response(lambda r: "/api/extract" in r.url):
        vpg.click("button[aria-label='Stop and transcribe voice note']")
    vpg.wait_for_selector("[data-testid='detected-language']", timeout=10000)
    check("voice: transcribed Marathi audio + language choice shown", "Marathi (mr)" in vpg.inner_text("[data-testid='detected-language']") and "मला माझ्या बेकरीसाठी" in vpg.input_value("#request") and vpg.locator("[aria-label='Language choice'] button:has-text('Continue in Marathi')").is_visible())
    vpg.evaluate("window.__micBlocked = true")
    vpg.click("button[aria-label='Record voice note']")
    vpg.wait_for_selector("[role=alert]")
    check("voice: denied mic permission shows clear error + no console errors", "Microphone access was blocked" in vpg.inner_text("[role=alert]") and not v_errs, v_errs)
    vpg.close()

    # ---------- API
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
    sa, da = post("/api/answers", {"projectType": "website", "answers": [{"id": "q1", "topic": "deadline", "question": "When?", "answer": "Maybe around 20 January"}]})
    check("answers API shortens and returns results", sa == 200 and da["results"][0]["short"] == "20 January", da)
    check("answers API rejects empty / too long / too many / bad type", post("/api/answers", {"projectType": "website", "answers": []})[0] == 400 and post("/api/answers", {"projectType": "website", "answers": [{"id": "q1", "question": "x", "answer": "y" * 501}]})[0] == 400 and post("/api/answers", {"projectType": "nope", "answers": [{"id": "q1", "question": "x", "answer": "y"}]})[0] == 400 and post("/api/answers", {"projectType": "website", "answers": [{"id": f"q{i}", "question": "x", "answer": "y"} for i in range(13)]})[0] == 400)
    b.close()

print("\n".join(log)); print("\n".join(fails)); print(f"\n{len(log)} passed, {len(fails)} failed")
sys.exit(1 if fails else 0)
