# A couple's game from an iPhone export, on two phones, start to end; then the same room again as a group. Run against: npm run dev
import os,random,datetime
from playwright.sync_api import sync_playwright
B=os.environ.get("BASE","http://127.0.0.1:8787");O="/tmp/ui";os.makedirs(O,exist_ok=True);random.seed(3);errs=[]
W="פיצה חתול מכונית שולחן מקרר אופניים חופשה מטבח גיטרה שכנים מעלית כביסה סדרה קפה מזגן ארנק".split()
def export(names,path,title):
  t=datetime.datetime(2025,1,1,9);L=[f"[1.1.2025, 9:00:00] {title}: ‎ההודעות והשיחות מוצפנות מקצה לקצה."]
  for i in range(1500):
    t+=datetime.timedelta(minutes=random.choice([1,1,2,3,400]));L.append(f"[{t.day}.{t.month}.{t.year}, {t:%H:%M:%S}] {random.choice(names)}: "+random.choice(["למה","איך","נשבע","פתאום"])+f" {random.choice(W)} {random.choice(W)} על {random.choice(W)} "+random.choice(["?","!!","חחחח","❤️"]))
  open(path,"w").write("\n".join(L))
export(["דנה","אבי"],O+"/duo.txt","דנה");export(["דנה","אבי","רון","מאיה"],O+"/group.txt","חברים")
with sync_playwright() as p:
  br=p.chromium.launch()
  def pg():
    q=br.new_context(viewport={"width":390,"height":780},locale="he-IL",is_mobile=True,has_touch=True).new_page();q.route("**/fonts.*/**",lambda r:r.abort());q.on("pageerror",lambda e:errs.append(str(e)));return q
  def play(A,tag):
    h=A[0];seen=set()
    for step in range(200):
      h.wait_for_timeout(200)
      if h.locator(".end").count():return seen
      if h.locator(".res").count():
        k=h.inner_text(".top b")
        if k not in seen:seen.add(k);h.screenshot(path=f"{O}/{tag}_{len(seen)}.png",full_page=True)
        if tag.startswith("duo"):assert h.locator(".res em").count()==0 and not any(c.isdigit() for c in "".join(h.locator(".res b").all_inner_texts())) and h.locator(".res .by .face").count()>=1,"two people: faces, no counts"
        else:assert h.locator(".res em").count()>0 or h.locator(".res.pics").count()>0
        h.click("[data-a=next]");h.wait_for_timeout(150);continue
      for j,q in enumerate(A):
        if q.locator("#sa").count():q.fill("#act",["כשיש אוכל","בדרך","רגע","מה"][j]);q.click("#sa");q.wait_for_timeout(200)
        o=q.locator(".opts button:not([disabled]):not(.own)")
        if o.count():o.nth((step*(j+1))%o.count()).click();q.wait_for_timeout(120)
    raise SystemExit("game stuck: "+h.inner_text("#app"))
  h=pg();h.goto(B);h.click("#new");h.set_input_files("#f",O+"/duo.txt");h.wait_for_selector("#cats button")
  assert h.get_attribute("#mode [data-v=couple]","aria-pressed")=="true","a two-person chat opens as a couple"
  assert h.locator("#ppl input[type=checkbox]:checked").count()==2,"both people are there"
  h.wait_for_timeout(800);h.screenshot(path=O+"/setup_duo.png",full_page=True)
  on=lambda q:[b.get_attribute("data-k") for b in q.locator("#cats [data-k][aria-pressed=true]").all()]
  assert on(h)==["most","word","next"],("only what comes from the chat is on",on(h))
  h.click("#mode [data-v=two]");assert h.locator("#cats [data-k]").count()==7,h.locator("#cats [data-k]").count()
  h.click("#cats [data-all=true]");assert len(on(h))==6,on(h)
  h.click("#mode [data-v=couple]");h.click("#go");h.wait_for_selector(".join");code=h.url.split("/")[-1]
  h.click(".chips button >> nth=0");h.wait_for_selector(".lobby")
  g=pg();g.goto(f"{B}/r/{code}");g.click(".chips button >> nth=1");g.wait_for_selector(".lobby");h.wait_for_timeout(300);h.screenshot(path=O+"/lobby_duo.png");assert h.inner_text(".catline")=="20 שאלות" and g.inner_text(".catline")=="20 שאלות","the lobby does not tell what kinds of questions are coming";print(h.inner_text("h2"),"|",h.inner_text(".catline"))
  h.click("[data-a=next]");print("couple:",play([h,g],"duo"));h.wait_for_selector("#pod:not([hidden])");h.screenshot(path=O+"/end_duo.png",full_page=True)
  h.click("#go");h.wait_for_selector(".lobby",timeout=20000);h.click("[data-a=next]");play([h,g],"duo2");print("second couple game ok")
  h.click("#edit");h.set_input_files("#f",O+"/group.txt");h.wait_for_timeout(700);assert h.locator("#mode").is_hidden() and h.locator("#cats [data-k]").count()==14,"four people open as a group";h.screenshot(path=O+"/setup_group.png",full_page=True)
  assert h.locator("#cats [data-k]:not([disabled])").count()>=10;h.locator("#cats [data-all=true]").click();assert {"act","vote","fake"}<=set(on(h)),on(h);h.click("#go");h.wait_for_selector(".lobby",timeout=20000)
  C=[h,g]
  for n in ("רון","מאיה"):
    q=pg();q.goto(f"{B}/r/{code}");q.locator(f".chips button[data-m='{n}']").click();q.wait_for_selector(".lobby");C.append(q)
  print(h.inner_text("h2"),"|",h.inner_text(".catline"));h.click("[data-a=next]");print("group:",play(C,"grp"));h.click("#wipe");h.wait_for_timeout(500);h.click("#wipe");h.wait_for_selector(".home")
  # no chat at all, for two
  h.click("#new");h.click("#nochat");assert h.locator("#mode").is_hidden()
  for n,x in enumerate(["רון","מאיה"]):h.locator("#ppl input[type=text]").nth(n).fill(x);h.locator("#ppl input[type=text]").nth(n).blur();h.wait_for_timeout(150)
  assert on(h)==["vote","me","same"] and h.locator("#cats [data-all=false]").count()==0,on(h)
  assert h.locator("#mode").is_visible(),"two names without a file are a game for two";h.click("#go");h.wait_for_selector(".join");print("no chat ok");assert not errs,errs
