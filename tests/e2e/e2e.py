import json, sys, re, urllib.request
from playwright.sync_api import sync_playwright
BASE="http://localhost:3111"
SAMPLES=["Build a modern website quickly","Hi, need a modern website for my bakery, simple, with online ordering. Want it ASAP. Budget is flexible.","Hinglish"]
fails=[]; log=[]
def check(name,cond,extra=""):
    (log if cond else fails).append(("PASS " if cond else "FAIL ")+name+(" :: "+str(extra) if (extra and not cond) else ""))

def post(body, raw=False):
    data = body if raw else json.dumps(body).encode()
    req=urllib.request.Request(BASE+"/api/analyse",data=data,headers={"content-type":"application/json"})
    try:
        r=urllib.request.urlopen(req); return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")

def analyse(pg, text):
    pg.fill("#request", text)
    with pg.expect_response(lambda r: "/api/analyse" in r.url):
        pg.click("text=Analyse request")
    pg.wait_for_selector("button:text-is('Analyse request')")
    pg.wait_for_selector("text=Clarity:", timeout=20000)
    pg.wait_for_timeout(150)

def invariant(pg, text, label):
    # highlighted panel must show exactly the original text (no lost/duplicated characters)
    shown = pg.eval_on_selector("section:has(h2:text('Original request')) p.whitespace-pre-wrap","e=>e.textContent")
    check(f"{label}: original text preserved exactly in highlight panel", shown==text.strip(), (shown[:80],text[:80]))

with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={"width":1280,"height":900}, permissions=["clipboard-read","clipboard-write"])
    pg=ctx.new_page()
    errors=[]
    pg.on("console", lambda m: errors.append(m.text) if m.type=="error" else None)
    pg.on("pageerror", lambda e: errors.append("PAGEERROR "+str(e)))
    pg.goto(BASE)
    check("home loads with title", "BriefReady" in pg.title())
    check("Analyse disabled when empty", pg.is_disabled("text=Analyse request"))

    # sample cycling
    seen=[]
    for _ in range(4):
        pg.click("text=Try a sample request"); seen.append(pg.input_value("#request"))
    check("4 samples cycle and are distinct", len(set(seen))==4, seen)

    # main flow with model (mock Gemini)
    bakery=seen[1]
    analyse(pg,bakery)
    check("no AI-fallback notice when model works", pg.locator("text=rules-based review only").count()==0)
    check("confirmed item shown", pg.locator("section[aria-label=Confirmed] li").count()>=1)
    check("unclear items shown (modern, simple, ASAP, flexible)", pg.locator("section[aria-label=Unclear] li").count()>=4, pg.locator("section[aria-label=Unclear] li").count())
    check("missing items shown", pg.locator("section[aria-label=Missing] li").count()>=3)
    invariant(pg,bakery,"bakery")
    check("clarity badge visible", pg.locator("text=Clarity:").count()==1)
    check("questions listed with High first", pg.locator("ol li span").first.inner_text()=="High")
    # click highlight -> review item activated
    pg.locator("mark").first.click()
    check("clicking highlight activates review item", pg.locator("ul li button.border-black").count()==1)
    # click review item -> mark ring
    pg.locator("section[aria-label=Unclear] li button").nth(1).click()
    check("clicking review item rings highlight", pg.locator("mark.ring-2").count()>=1)
    # edit + copy
    pg.fill("#f-pages","Home, Menu, Contact")
    pg.fill("textarea[aria-label='Deliverables checklist']","[ ] Edited line")
    pg.fill("textarea[aria-label='Question 1']","Edited question one?")
    pg.click("text=Copy brief"); pg.wait_for_selector("text=Copied")
    clip=pg.evaluate("navigator.clipboard.readText()")
    check("copy brief has edited value and header", "Pages / sections: Home, Menu, Contact" in clip and "PROJECT BRIEF" in clip, clip[:120])
    check("copy brief marks undecided as To be confirmed", "Deadline: To be confirmed" in clip)
    pg.click("text=Copy checklist"); pg.wait_for_selector("text=Copied")
    check("copy checklist has edit", "[ ] Edited line" in pg.evaluate("navigator.clipboard.readText()"))
    pg.click("text=Copy questions"); pg.wait_for_selector("text=Copied")
    q=pg.evaluate("navigator.clipboard.readText()")
    check("copy questions numbered + edited", q.startswith("Questions to confirm") and "1. [High] Edited question one?" in q, q[:100])

    # re-analyse another request replaces results and resets active
    analyse(pg,"Build a modern website quickly")
    check("re-analyse replaces results", pg.locator("section[aria-label=Confirmed] li").count()<=1)
    check("active reset after re-analyse", pg.locator("mark.ring-2").count()==0)
    invariant(pg,"Build a modern website quickly","vague")

    # model edge cases
    analyse(pg,"Need a site. FAKEQUOTE here")
    check("fake AI quote is dropped and reported", pg.locator("text=removed because their quote was not found").count()==1)
    check("fake quote not shown as item", pg.locator("text=exactly ten pages").count()==0)
    analyse(pg,"Need a site. BADJSON please")
    check("bad JSON -> fallback notice", pg.locator("text=did not respond correctly").count()==1)
    analyse(pg,"Need a site. HTTP500 please")
    check("API 500 -> fallback notice", pg.locator("text=did not respond correctly").count()==1)
    ov="Need a modern website OVERLAP for me"
    analyse(pg,ov); invariant(pg,ov,"overlap")
    check("overlap renders marks", pg.locator("mark").count()>=2)

    # XSS
    xss="<script>window.__x=1</script><img src=x onerror=window.__x=1> need a site"
    analyse(pg,xss)
    check("XSS not executed", pg.evaluate("window.__x")is None)
    invariant(pg,xss,"xss")
    # unicode / long unbroken string
    long="a"*3000
    analyse(pg,long)
    overflow=pg.evaluate("document.documentElement.scrollWidth > window.innerWidth")
    check("long unbroken text does not overflow page (desktop)", not overflow)
    hing="Bhai mujhe apne gym ke liye ek simple website chahiye, 5 pages ke saath, 20 January tak ready chahiye."
    analyse(pg,hing); invariant(pg,hing,"hinglish")
    check("Hinglish confirmed 5 pages", pg.locator("section[aria-label=Confirmed] li:has-text('5 pages')").count()==1)
    emoji="Need a 🚀 website with café menu – ready ASAP… “quotes”"
    analyse(pg,emoji); invariant(pg,emoji,"unicode")
    # double-click protection
    analyse(pg,bakery)


    # ---------- new features ----------
    analyse(pg,"Need a simple website with 8 pages ASAP")
    check("conflict flag shown for 'simple' + 8 pages", pg.locator("section[aria-label=Conflicts]").count()==1 and "simple" in pg.inner_text("section[aria-label=Conflicts]"))
    check("risk chip and reason visible", pg.locator("text=Scope risk:").count()==1 and pg.locator("[aria-label='Scope risk reason']").inner_text()!="")
    n=pg.locator("section[aria-label=Conflicts] >> text=Dismiss").count()
    for _ in range(n): pg.locator("section[aria-label=Conflicts] >> text=Dismiss").first.click()
    check("conflicts can be dismissed", n>=1 and pg.locator("section[aria-label=Conflicts]").count()==0)

    analyse(pg,bakery)
    before=pg.inner_text("text=Clarity:")
    check("clickable answer chips exist", pg.locator("[role=group] button[aria-pressed]").count()>3)
    chip=pg.locator("[role=group] button:text-is('Clean and minimal')").first
    chip.click()
    check("chip marked pressed", chip.get_attribute("aria-pressed")=="true")
    check("chip fills the design field with a note", pg.input_value("#f-design")=="Clean and minimal" and pg.locator("text=Selected answer (not from the original request)").count()==1)
    check("clarity score goes up after answering", pg.inner_text("text=Clarity:")!=before)
    chip.click()
    check("un-selecting restores To be confirmed", pg.input_value("#f-design")=="To be confirmed" and chip.get_attribute("aria-pressed")=="false")

    pg.fill("#f-pages","Home, Menu, Contact")
    pg.fill("textarea[aria-label='Client reply']","Thanks! Deadline is 20 January. Budget is Rs 25,000.")
    pg.click("text=Merge reply into brief")
    pg.wait_for_selector("text=What changed")
    check("merge: change log lists deadline and budget", "20 January" in pg.inner_text("[aria-label='What changed']") and "Rs 25,000" in pg.inner_text("[aria-label='What changed']"))
    check("merge: deadline field shows reply quote with source", pg.input_value("#f-deadline")=="20 January (client reply)", pg.input_value("#f-deadline"))
    check("merge: budget field shows reply quote", pg.input_value("#f-budget")=="Rs 25,000 (client reply)")
    check("merge: user's edit to another field survives", pg.input_value("#f-pages")=="Home, Menu, Contact")
    check("merge: reply highlighted in its own panel", pg.locator("section[aria-label='Client reply'] mark").count()==2)
    check("merge: answered questions removed", pg.locator("textarea[aria-label^='Question']:has-text('exact date')").count()==0 and pg.locator("textarea[aria-label^='Question']:has-text('amount or range')").count()==0)
    check("merge: items tagged Client reply", pg.locator("text=Client reply").count()>=2)
    invariant(pg,bakery,"after merge")
    pg.fill("textarea[aria-label='Client reply']","no idea yet"); pg.click("text=Merge reply into brief")
    pg.wait_for_selector("text=No answers were found in the reply")
    check("merge again restarts from the original (old answers gone)", pg.input_value("#f-deadline")=="To be confirmed", pg.input_value("#f-deadline"))
    check("re-merge keeps edit", pg.input_value("#f-pages")=="Home, Menu, Contact")

    pg.click("text=Copy as email"); pg.wait_for_selector("text=Copied")
    check("export: email text", pg.evaluate("navigator.clipboard.readText()").startswith("Subject: A few quick questions"))
    pg.click("text=Copy as chat message"); pg.wait_for_selector("text=Copied")
    check("export: chat text", pg.evaluate("navigator.clipboard.readText()").startswith("Hi! Quick questions"))
    pg.click("text=Copy scope summary"); pg.wait_for_selector("text=Copied")
    scope=pg.evaluate("navigator.clipboard.readText()")
    check("export: scope summary has confirmed only + open list", scope.startswith("SCOPE SUMMARY") and "online ordering" in scope and "Not settled yet" in scope and "modern" not in scope, scope[:200])
    with pg.expect_download() as dl:
        pg.click("text=Download brief (.md)")
    d=dl.value; path=d.path()
    md=open(path,encoding="utf-8").read()
    check("export: markdown download", d.suggested_filename=="project-brief.md" and "# Project brief (draft)" in md and "Home, Menu, Contact" in md, md[:120])
    pg.evaluate("window.__printed=0; window.print=()=>{window.__printed++}; 0")
    pg.click("text=Print / Save as PDF")
    check("export: print button calls print", pg.evaluate("window.__printed")==1)
    pg.emulate_media(media="print")
    check("print layout hides controls but keeps the brief", (not pg.locator("#request").is_visible()) and pg.locator("#f-pages").is_visible() and not pg.locator("text=Analyse request").is_visible())
    pg.emulate_media(media="screen")

    analyse(pg,"Online store for 50 products, pay by UPI, ready by 20 January")
    check("online store type detected with payments field", pg.locator("#f-payments").count()==1 and pg.locator("#f-products").count()==1)

    # screenshots
    analyse(pg,bakery); pg.locator("mark").first.click()
    pg.screenshot(path="/tmp/final_desktop.png",full_page=True)

    # mobile
    m=b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True).new_page()
    merr=[]; m.on("console", lambda x: merr.append(x.text) if x.type=="error" else None)
    m.goto(BASE); analyse(m,bakery)
    check("mobile: review tab shown by default", m.locator("section:has(h2:text('Review'))").is_visible() and not m.locator("section:has(h2:text('Original request'))").is_visible())
    m.click("button:text-is('Request')"); check("mobile: request tab shows text", m.locator("mark").count()>0 and m.locator("mark").first.is_visible())
    m.click("button:text-is('Brief')"); check("mobile: brief tab shows fields", m.locator("#f-pages").is_visible())
    check("mobile: no horizontal overflow", not m.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    m.fill("#request","a"*3000); m.click("text=Analyse request"); m.wait_for_selector("text=Clarity:")
    check("mobile: long text no overflow", not m.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    m.click("button:text-is('Review')")
    check("mobile: merge + export sections present", m.locator("text=Merge reply into brief").count()==1 and m.locator("text=Copy as email").count()==1)
    check("mobile: no horizontal overflow with new sections", not m.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    m.screenshot(path="/tmp/final_mobile.png",full_page=True)
    check("mobile: no console errors", not merr, merr)
    check("desktop: no console/page errors", not errors, errors)

    # API validation
    check("API rejects too-short text", post({"text":"hi"})[0]==400)
    check("API rejects >4000 chars", post({"text":"x"*4001})[0]==400)
    check("API rejects bad JSON body", post(b"{not json", raw=True)[0]==400)
    check("API accepts valid + returns shape", (lambda r: r[0]==200 and {"items","questions","score","projectType"}<=set(r[1]))(post({"text":bakery,"projectType":"website"})))
    check("API ignores invalid projectType", post({"text":bakery,"projectType":"hack"})[0]==200)
    s,d=post({"text":"Need a logo for my brand","projectType":"design"})
    check("explicit project type respected", d.get("projectType")=="design", d.get("projectType"))
    b.close()

print("\n".join(log)); print("\n".join(fails)); print(f"\n{len(log)} passed, {len(fails)} failed")
sys.exit(1 if fails else 0)
