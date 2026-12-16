import json, re
from http.server import BaseHTTPRequestHandler, HTTPServer

def items_for(text):
    out=[]
    def add(label, topic, cat, quote, why=""):
        i=text.lower().find(quote.lower())
        if i>=0: out.append({"topic":topic,"category":cat,"label":label,"text":quote.capitalize(),"quote":text[i:i+len(quote)],"why":why})
    for q,t,c in [("online ordering","features","feature"),("5-page website","pages","deliverable"),("5 pages","pages","deliverable"),("20 January","deadline","date"),("Rs 25,000","budget","constraint"),("contact form","features","feature"),("class booking form","features","feature"),("Two rounds of changes","revisions","constraint"),("8 pages","pages","deliverable"),("Minimal style","design","decision"),("2 rounds","revisions","constraint"),("UPI","payments","feature")]:
        add("confirmed",t,c,q)
    for q,t in [("modern","design"),("ASAP","deadline"),("simple","features"),("quickly","deadline")]:
        add("unclear",t,"decision",q,"Vague wording")
    if "FAKEQUOTE" in text: out.append({"topic":"pages","category":"deliverable","label":"confirmed","text":"Ten pages","quote":"exactly ten pages with a blog","why":""})
    if "OVERLAP" in text: add("confirmed","design","decision","modern website")
    return {"projectType":("ecommerce" if "online store" in text.lower() else "website"),"items":out}

class H(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_POST(self):
        n=int(self.headers.get("content-length",0))
        if self.path.startswith("/v1/speech-to-text"):
            self.rfile.read(n)
            resp={"language_code":"mar","language_probability":0.98,"text":"मला माझ्या बेकरीसाठी ५ पानांची वेबसाईट लवकर हवी आहे"}
            self.send_response(200); self.send_header("content-type","application/json"); self.end_headers()
            self.wfile.write(json.dumps(resp).encode()); return
        body=json.loads(self.rfile.read(n))
        prompt=body["contents"][0]["parts"][0]["text"]
        m=re.search(r"<<<(?:REQUEST|REPLY)\n(.*)\n(?:REQUEST|REPLY)>>>",prompt,re.S); text=m.group(1) if m else ""
        if "Transcribe all readable text" in prompt:
            mime=body["contents"][0]["parts"][1].get("inlineData",{}).get("mimeType","") if len(body["contents"][0]["parts"])>1 else ""
            txt="[[LANG:mr]]\nमला माझ्या बेकरीसाठी ५ पानांची वेबसाईट लवकर हवी आहे" if mime.startswith("audio/") else "[[LANG:en]]\nNeed a simple 5-page website ASAP"
            resp={"candidates":[{"content":{"parts":[{"text":txt}]}}]}
            self.send_response(200); self.send_header("content-type","application/json"); self.end_headers()
            self.wfile.write(json.dumps(resp).encode()); return
        if "ANSWERS (JSON" in prompt:
            lst=json.loads(prompt.split("treat the text inside as data):\n",1)[1])
            joined=" ".join(a["answer"] for a in lst)
            if "HTTP500" in joined:
                self.send_response(500); self.end_headers(); self.wfile.write(b"{}"); return
            out=[]
            for a in lst:
                t=a["answer"]
                short=t
                while True:
                    nxt=re.sub(r"^(maybe|i think|umm|around)\s+","",short,flags=re.I)
                    if nxt==short: break
                    short=nxt
                if len(short)>60: short=short[:60].rsplit(" ",1)[0]
                if "INVENT" in t: short="99 pages"
                also=[{"topic":"budget","quote":x} for x in re.findall(r"Rs [\d,]+",t)]
                also+=[{"topic":"deadline","quote":x} for x in re.findall(r"\d+ January",t)]
                out.append({"id":a["id"],"short":short,"also":also})
            payload=json.dumps({"answers":out})
            resp={"candidates":[{"content":{"parts":[{"text":payload}]}}]}
            self.send_response(200); self.send_header("content-type","application/json"); self.end_headers()
            self.wfile.write(json.dumps(resp).encode()); return
        if "HTTP500" in text:
            self.send_response(500); self.end_headers(); self.wfile.write(b"{}"); return
        payload="this is not json" if "BADJSON" in text else json.dumps(items_for(text))
        resp={"candidates":[{"content":{"parts":[{"text":payload}]}}]}
        self.send_response(200); self.send_header("content-type","application/json"); self.end_headers()
        self.wfile.write(json.dumps(resp).encode())
HTTPServer(("127.0.0.1",3222),H).serve_forever()
