import glob,os,sys,time,base64
def ff(n,w):
  return "".join("@font-face{font-family:%s;font-weight:%d;src:url(https://fonts.gstatic.com/%s)}"%(n,w,0) for _ in [0])
def F(n,w):
  p=f"node_modules/@fontsource/{n.lower()}/files/{n.lower()}-"
  return "".join(f"@font-face{{font-family:{n};font-weight:{w};src:url(https://fonts.gstatic.com/{n.lower()}-{x}-{w}-normal.woff2);unicode-range:{u}}}" for x,u in(("hebrew","U+0590-05FF"),("latin","U+0000-00FF")))
CSS=F("Karantina",700)+F("Rubik",400)+F("Rubik",500)+F("Rubik",600)
from playwright.sync_api import sync_playwright
B=os.environ.get("BASE","http://127.0.0.1:8787");errs=[];seen={};shot=set()
with sync_playwright() as p:
  br=p.chromium.launch()
  def pg():
    c=br.new_context(viewport={"width":390,"height":780},device_scale_factor=1.5,locale="he-IL",is_mobile=True,has_touch=True);q=c.new_page();q.route("**/fonts.googleapis.com/**",lambda r:r.fulfill(content_type="text/css",body=CSS));q.route("**/fonts.gstatic.com/**",lambda r:r.fulfill(headers={"access-control-allow-origin":"*"},content_type="font/woff2",body=open("node_modules/@fontsource/"+r.request.url.split("/")[-1].split("-")[0]+"/files/"+r.request.url.split("/")[-1],"rb").read()));q.on("pageerror",lambda e:errs.append(str(e)));q.on("console",lambda m:m.type=="error" and "font" not in m.text and "ERR_" not in m.text and errs.append(m.text));return q
  h=pg();h.goto(B);h.wait_for_timeout(500);h.screenshot(path="/tmp/ui/0home.png")
  h.click("#new");h.set_input_files("#f",glob.glob("/tmp/ui/*.zip")[0]);h.wait_for_selector("#cats button");h.wait_for_timeout(600)
  print(h.inner_text("#fl"));i=h.locator("#ppl input[type=text]");k=[x for x in range(i.count()) if not i.nth(x).input_value()];i.nth(k[0]).fill("אבי");i.nth(k[0]).blur();h.wait_for_timeout(300)
  h.locator("#c3 summary").click();h.fill("#cv","מי הכי יבכה בחתונה?");h.locator("#cv").blur()
  h.set_input_files("#gbg","/tmp/ui/bg.jpg");h.wait_for_timeout(300);h.click("#cats [data-all=true]")
  h.click("#n button[data-v='%s']"%os.environ.get('NQ','20')+"");h.click("#peek");h.wait_for_timeout(2500);open("/tmp/ui/peek.txt","w").write(h.inner_text("#peekbox"));h.screenshot(path="/tmp/ui/1setup.png",full_page=True)
  h.click("#go");h.wait_for_selector(".join",timeout=60000);code=h.url.split("/")[-1]
  h.click(".chips button >> nth=0");h.wait_for_selector(".lobby")
  g=[]
  for n in range(3):
    q=pg();q.goto(f"{B}/r/{code}");q.wait_for_selector(".join");q.locator(".chips button").nth(n+1).click();q.wait_for_selector(".lobby");g.append(q)
  g[1].set_input_files("#mf","/tmp/ui/f2.jpg");h.wait_for_timeout(1200);h.screenshot(path="/tmp/ui/2lobby.png");h.click("[data-a=next]");A=[h]+g
  for step in range(200):
    h.wait_for_timeout(250);s=h.evaluate("document.querySelector('.end')?'end':document.querySelector('.res')?'reveal':document.querySelector('.opts')||document.querySelector('.boss')?'play':'?'")
    if s=="end":break
    if s=="reveal":h.click("[data-a=next]");continue
    top=h.inner_text(".top b")
    for q in A:
      if q.locator("#sa").count():
        if top not in shot:shot.add(top);q.screenshot(path=f"/tmp/ui/3w{len(shot)}.png")
        q.fill("#act",["כשאמרו שיש אוכל","אני בדרך","לא אני","רגע"][A.index(q)]);q.click("#sa");q.wait_for_timeout(250)
      elif not q.locator(".count").count() and q.locator(".opts button").count():q.screenshot(path="/tmp/ui/3me.png");q.locator(".opts button").first.click();q.wait_for_timeout(250)
    if step==6:g[0].reload();g[0].wait_for_selector(".top")
    if step==9:g[1].context.set_offline(True);g[1].wait_for_timeout(500);g[1].context.set_offline(False)
    if top not in seen:seen[top]=1;h.wait_for_timeout(700);h.screenshot(path=f"/tmp/ui/4_{len(seen)}ask.png")
    for j,q in enumerate(A):
      o=q.locator(".opts button:not([disabled]):not(.own)")
      if o.count():o.nth((step+j)%o.count()).click()
    h.wait_for_selector(".res,.end",timeout=35000)
    if seen[top]==1:seen[top]=2;h.wait_for_timeout(400);h.screenshot(path=f"/tmp/ui/5_{len(seen)}rev.png",full_page=True)
  h.wait_for_selector("#pod:not([hidden])");h.wait_for_timeout(500);h.screenshot(path="/tmp/ui/6end.png",full_page=True);print("steps",step,list(seen),"state",s)
  g[0].wait_for_timeout(300);h.click("#wipe");h.wait_for_timeout(500);h.click("#wipe");g[0].wait_for_selector(".home");print("wiped",h.request.get(f"{B}/api/room/{code}/info").status,"errs",errs)
