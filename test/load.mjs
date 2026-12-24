// 30 bots, 24 questions, constant random drops; optional server restart in the middle (RESTART=1 waits for outages)
import WebSocket from "ws";
const B=process.env.BASE||"http://127.0.0.1:8787",N=+(process.env.N||30);
const members=["דנה","יוסי","רון","מאיה","עומר","נועה"];const K=["quote","vote","act","next","me","fake","cap","imp"];
const questions=Array.from({length:24},(_,i)=>{const k=K[i%8];return k=="vote"||k=="act"?{k,q:"q"+i}:k=="cap"?{k,q:"c",img:0}:k=="imp"?{k,q:"i",w:["פיצה","סושי"]}:k=="fake"?{k,q:"f",m:"דנה",r:["a1","a2","a3"]}:{k,q:"q"+i,b:["x"],c:{l:[{n:"דנה",h:"1:00",t:"x",m:1}]},st:{u:"u",l:[["דנה",3]]},o:members.slice(0,4),a:i%4}});
const r=await(await fetch(B+"/api/room",{method:"POST",body:JSON.stringify({title:"t",members,questions,secs:8})})).json();
console.log("room",r.code);
const kinds=new Set();let drops=0,conns=0,errs=[],maxGap=0;const P=[];let ended=0,finalScores=[];
function bot(n){const b={n,token:null,i:-1,last:Date.now(),score:0};P.push(b);const open=()=>{const ws=b.ws=new WebSocket(B.replace("http","ws")+`/api/room/${r.code}/ws`);conns++;
 ws.on("error",()=>{});ws.on("open",()=>{b.ans=-1;b.w=-1;ws.send(JSON.stringify({t:"join",name:"bot"+n,token:b.token,hostKey:n==0?r.hostKey:undefined}))});
 ws.on("message",d=>{const m=JSON.parse(d);if(m.t=="needjoin")errs.push("needjoin "+n+" "+(m.msg||""));if(m.t=="you"){if(b.token&&b.token!=m.token)errs.push("token changed");b.token=m.token}
  if(m.t!="state")return;const s=m;const mine=s.players.find(p=>p.id==s.me);if(mine.score<b.score)errs.push("score went down");b.score=mine.score;if(s.i<b.i)errs.push("went back");b.i=s.i;b.s=s;
  if(s.phase=="ask"&&s.actor!=s.me&&s.mine==null&&b.ans!=s.i){b.ans=s.i;setTimeout(()=>b.ws.readyState==1&&Math.random()<.99&&b.ws.send(JSON.stringify({t:"answer",i:s.i,a:(x=>x===s.own?(x+1)%s.opts.length:x)(Math.floor(Math.random()*s.opts.length))})),Math.random()*1200)}
  if(s.phase=="write"&&s.actor==s.me&&b.w!=s.i){b.w=s.i;if(!s.target&&s.q.k!="me")errs.push("no target");setTimeout(()=>b.ws.readyState==1&&b.ws.send(JSON.stringify({t:"act",text:"שלום "+s.i,a:1})),300)}
  if(s.phase=="all"&&!s.sent&&b.w!=s.i){b.w=s.i;setTimeout(()=>b.ws.readyState==1&&b.ws.send(JSON.stringify({t:"text",i:s.i,text:"רמז"+n})),Math.random()*1000)}
  if(s.imp&&s.phase!="reveal"||s.q&&(s.q.w||s.q.r||s.q.a!=null))errs.push("LEAK secret");if(s.q&&(s.q.c||s.q.st)||s.phase!="end"&&s.phase!="lobby"&&s.players.some(p=>p.id!=s.me&&(p.score!=null||p.last)))errs.push("LEAK scores or chat");kinds.add(s.phase+":"+(s.q?.k||""));
  if(s.target&&s.actor!=s.me)errs.push("LEAK target");if(s.phase=="ask"&&s.result)errs.push("LEAK result");
  if(s.phase=="end"&&!b.end){b.end=1;ended++;finalScores.push(b.score)}});
 ws.on("close",c=>{if(c==4004)return;if(!b.end)setTimeout(open,200+Math.random()*600)})};open()}
for(let n=0;n<N;n++)bot(n);
const t0=Date.now();
setInterval(()=>{const b=P[Math.floor(Math.random()*N)];if(b.ws?.readyState==1&&!b.end){drops++;b.ws.terminate()}},250);
setInterval(()=>{const h=P[0];if(h.ws?.readyState==1&&h.s&&(h.s.phase=="lobby"?Date.now()-t0>2500:h.s.phase=="reveal"))h.ws.send(JSON.stringify({t:"next",i:h.s.i}))},400);
setInterval(()=>{if(ended==N||Date.now()-t0>(+process.env.T||240000)){const z=P[0].s;console.log(z.phase,z.i,z.deadline-Date.now(),z.hostId,z.hostOn,z.me);console.log([...kinds].join(" "));console.log({ended,N,drops,conns,secs:(Date.now()-t0)/1000,errs:[...new Set(errs)],players:P[0].s.players.length,top:Math.max(...finalScores)});process.exit(ended==N&&!errs.length?0:1)}},300);
