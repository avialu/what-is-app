# One photo question on a slow phone connection: when does the picture load, and when is it clear?
import io,json,os,urllib.request,time
from PIL import Image
from playwright.sync_api import sync_playwright
B=os.environ.get("BASE","http://127.0.0.1:8787")
op=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def call(m,p,d,h={}): return op.open(urllib.request.Request(B+p,data=d,method=m,headers=h)).read()
M=["דנה","יוסי","רון"]
r=json.loads(call("POST","/api/room",json.dumps({"title":"t","members":M,"secs":20,"questions":[{"k":"vote","q":"v"},{"k":"photo","q":"מי שלח?","o":M,"a":0,"img":0}]}).encode()))
im=Image.effect_noise((900,700),70).convert("RGB");b=io.BytesIO();im.save(b,"JPEG",quality=60);print("KB",len(b.getvalue())//1024)
call("PUT",f"/api/room/{r['code']}/img/0",b.getvalue(),{"x-host":r["hostKey"]})
with sync_playwright() as p:
  br=p.chromium.launch();c=br.new_context(viewport={"width":390,"height":780});q=c.new_page()
  q.goto(B);q.evaluate("([c,h])=>localStorage.setItem('cg:'+c,JSON.stringify({hostKey:h}))",[r["code"],r["hostKey"]])
  cd=c.new_cdp_session(q);cd.send("Network.enable");cd.send("Network.emulateNetworkConditions",{"offline":False,"latency":300,"downloadThroughput":60*1024,"uploadThroughput":60*1024})
  fails=[0]
  def flaky(rt):
    if os.environ.get("FLAKY") and fails[0]<2: fails[0]+=1;rt.abort()
    else: rt.continue_()
  q.route("**/img/**",flaky)
  q.goto(f"{B}/r/{r['code']}");q.click(".chips button >> nth=0");q.click("[data-a=next]");q.click(".opts button >> nth=0");q.wait_for_selector(".res");q.wait_for_timeout(2500)
  q.click("[data-a=next]");q.wait_for_selector("#ph",state="attached");t=time.time();ld=cl=None
  while time.time()-t<19 and not(ld and cl):
    s=q.evaluate("(()=>{const i=document.querySelector('#ph');if(!i)return null;const x=document.querySelector('#px');return [i.complete&&i.naturalWidth>0,(!x||x.hidden)&&!i.classList.contains('wait')&&!/blur\\([1-9]/.test(i.style.filter)&&i.naturalWidth>0]})()")
    if not s:break
    if s[0] and not ld:ld=round(time.time()-t,1)
    if s[1] and not cl:cl=round(time.time()-t,1)
    q.wait_for_timeout(100)
  print("loaded after",ld,"s; clear after",cl,"s of 20")
