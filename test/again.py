# Three games in one room in real browsers: people join in the middle, the host's page is reloaded, wins are counted,
# and a phone that was away when the room was deleted is told so. Needs /tmp/ui from gen.py and npm run dev.
import glob,os,json
from playwright.sync_api import sync_playwright
B=os.environ.get("BASE","http://127.0.0.1:8787");errs=[];bad=[]
def ok(c,t):
  print("ok  " if c else "FAIL",t)
  if not c:bad.append(t)
with sync_playwright() as p:
  br=p.chromium.launch()
  def pg():
    c=br.new_context(viewport={"width":390,"height":780},device_scale_factor=1.5,locale="he-IL",is_mobile=True,has_touch=True,bypass_csp=True);q=c.new_page()
    q.route("**/fonts.g*/**",lambda r:r.abort());q.on("pageerror",lambda e:errs.append(str(e)))
    q.add_init_script("const W=WebSocket;window.WebSocket=class extends W{constructor(u){super(window.__off?'ws://127.0.0.1:1/':u);window.__w=this;this.addEventListener('message',e=>{try{const m=JSON.parse(e.data);if(m.t=='state')window.__s=m}catch{}})}}")
    return q
  st=lambda q:q.evaluate("window.__s")
  def join(i,code):
    q=pg();q.goto(f"{B}/r/{code}");q.wait_for_selector(".join");(q.locator(".chips button").nth(i).click() if type(i) is int else (q.fill("#nm",i),q.click("#nf button")));q.wait_for_function("window.__s");return q
  h=pg();h.goto(B);h.click("#new");h.set_input_files("#f",glob.glob("/tmp/ui/*.zip")[0]);h.wait_for_selector("#cats button")
  h.click("#n button[data-v='10']");h.click("#secs button[data-v='12']");h.locator("#c3 summary").click();h.click("#peek");h.wait_for_timeout(1500)
  n=h.locator(".pk").count();k=next(i for i in range(n) if h.locator(".pk p").count() and h.locator(".pk").nth(i).locator("p").count());t=h.locator(".pk").nth(k).inner_text();h.locator(".pk").nth(k).locator("button").click();h.wait_for_timeout(500)
  ok(h.locator(".pk").count()==n and h.locator(".pk").nth(k).inner_text()!=t,"a question is swapped for another in the preview")
  h.click("#go");h.wait_for_selector(".join",timeout=60000);code=h.url.split("/")[-1];h.click(".chips button >> nth=0");h.wait_for_selector(".lobby")
  A=[h,join(1,code),join(2,code)];seen=[];imgs=[]
  def play(late=None,at=3,stop=99):
    joined=False;score=0
    for step in range(400):
      s=st(h)
      if s["phase"]=="end":break
      if late is not None and not joined and s["i"]>=at and s["phase"] in("ask","all"):
        q=join(late,code);A.append(q);joined=True;ok(st(q)["phase"] in("ask","all") and q.locator(".top").count()==1,f"joined in the middle, question {s['i']+1}, straight into the game")
      for q in A:
        if q.locator("#sa").count():q.fill("#act","אני בדרך "+str(A.index(q)));q.click("#sa")
        o=q.locator(".opts button:not([disabled]):not(.own)")
        if o.count():
          try:o.nth((step+A.index(q))%o.count()).click(timeout=800)
          except Exception:pass
      s=st(h)
      if s["phase"]=="reveal":
        if not seen or seen[-1]!=(s["game"],s["i"]):
          seen.append((s["game"],s["i"]));s["q"]["k"]!="act" and texts.append(json.dumps([s["q"].get("q"),s["q"].get("b"),s["q"].get("img"),s["opts"] if s["q"]["k"] =="fake" else s["result"]["fact"] if s["q"]["k"]=="imp" else 0],ensure_ascii=False))
          if s["q"].get("img") is not None:h.wait_for_function("[...document.querySelectorAll('.photo img')].every(i=>i.naturalWidth>0)",timeout=8000);imgs.append(s["q"]["img"])
        if s["i"]>=stop:h.click("[data-a=finish]");h.wait_for_timeout(500);h.click("[data-a=finish]")
        else:h.click("[data-a=next]")
      h.wait_for_timeout(120)
    h.wait_for_selector("#pod:not([hidden])");return st(h)
  texts=[];wins={}
  def count(s,g):
    top=max(x["score"] for x in s["players"]);w=[x["name"] for x in s["players"] if x["score"]==top]
    for x in w:wins[x]=wins.get(x,0)+1
    ok(s["past"][-1]==w and len(s["past"])==g and all(x["wins"]==wins.get(x["name"],0) for x in s["players"]),f"game {g}: winner {' + '.join(w)} ({top}), wins so far {wins}")
  h.click("[data-a=next]");s=play(late=3);ok(next(x for x in s["players"] if x["id"]==st(A[3])["me"])["score"]>0,"the one who joined late scored");count(s,1)
  h.click("#go");h.wait_for_selector(".lobby",timeout=60000)
  for q in A:q.wait_for_selector(".lobby",timeout=5000)
  s=st(h);ok(s["game"]==1 and len(s["players"])==4 and all(x["score"]==0 and x["on"] for x in s["players"]),"game 2: everyone is still in, scores are zero")
  A[1].screenshot(path="/tmp/ui/7lobby2.png");h.click("[data-a=next]");s=play(late=4);count(s,2)
  h.wait_for_timeout(400);h.screenshot(path="/tmp/ui/8end2.png",full_page=True);A[1].screenshot(path="/tmp/ui/8guest2.png",full_page=True)
  dbn="new Promise(z=>{const q=indexedDB.open('cg');q.onsuccess=()=>{const t=q.result.transaction('k').objectStore('k').count();t.onsuccess=()=>z(t.result)}})"
  for _ in range(60):
    if h.evaluate(dbn)>=40:break
    h.wait_for_timeout(250)
  print("kept on the phone:",h.evaluate(dbn)-1,"photos")
  h.reload();h.wait_for_selector("#go");ok(h.locator(".note").count()==0,"host's page reloaded: photos are still there")
  h.click("#edit");h.wait_for_selector("#cats button");ok("3," in h.inner_text("#fl"),"the chat is still there after a reload");h.wait_for_timeout(300);h.screenshot(path="/tmp/ui/9edit.png")
  h.click("#back");h.wait_for_selector(".end");h.click("#edit")
  h.click("[data-all=false]");ok(h.locator("#cats [aria-pressed=true]").count()==0 and "לא נבחרו" in h.inner_text("#few"),"nothing chosen: says so")
  for k in("photo","cap","pic"):h.click(f"#cats [data-k={k}]")
  late=join("גיא",code);A.append(late);ok(late.locator(".end").count()==1,"joining between games shows the results")
  h.click("#go");h.wait_for_selector(".lobby",timeout=60000)
  for q in A:q.wait_for_selector(".lobby",timeout=5000)
  ok(len(st(h)["players"])==6,"game 3: the newcomer is in");h.click("[data-a=next]");s=play();count(s,3)
  ok(len(set(texts))==len(texts),f"{len(texts)} questions over three games, none repeated "+str([t for t in set(texts) if texts.count(t)>1]));ok(len(set(imgs))==len(imgs),f"{len(imgs)} photos shown, all loaded, none from a previous game")
  h.wait_for_timeout(400);h.screenshot(path="/tmp/ui/10end3.png",full_page=True)
  g=A[1];g.evaluate("window.__off=1;window.__w.close()");g.wait_for_timeout(400);late.evaluate("window.__off=1;window.__w.close()")
  h.click("#wipe");h.wait_for_timeout(500);h.click("#wipe");h.wait_for_selector(".home");ok(h.evaluate("new Promise(z=>{const q=indexedDB.open('cg');q.onsuccess=()=>{const t=q.result.transaction('k').objectStore('k').count();t.onsuccess=()=>z(t.result)}})")==0,"room deleted: the chat is gone from the host's phone")
  g.evaluate("window.__off=0");g.wait_for_timeout(7000);ok(g.evaluate("document.querySelector('#net').hidden") and g.locator(".end").count()==1,"a phone that was away stops reconnecting and keeps the results")
  ok(not errs,"no page errors "+str(errs))
raise SystemExit(1 if bad else 0)
