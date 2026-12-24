// Every screen, as host and as player, at phone and desktop size, with invented data: looks for sideways scrolling,
// small touch targets, page errors and accessibility problems (axe-core), and saves screenshots.
// Needs Playwright (Chromium) on the machine. Run against: npm run dev
//   node test/screens.mjs              all sizes; pictures go to /tmp/screens
//   SIZES=320 OUT=/tmp/x node test/screens.mjs
import { createRequire } from "module";
import { mkdirSync, readFileSync } from "fs";
import WebSocket from "ws";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const B = process.env.BASE || "http://127.0.0.1:8787", OUT = process.env.OUT || "/tmp/screens";
const SIZES = (process.env.SIZES || "320,390,1280").split(",").map(Number);
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const bad = new Map(); // problem -> screens it appears on
const note = (what, where) => bad.set(what, (bad.get(what) || new Set()).add(where));

const M = ["דנה", "יוסי כהן", "אלכסנדרה־מרגלית", "מאיה"];
const long = "החלטתי להתחיל דיאטה אחרי הפיצה הזאת, אבל השכנה הביאה עוגה ואז הכול נגמר. תגידו זה נורמלי שהחתול שלי פותח את הדלת?";
const chat = { l: [{ s: "3 בינואר 2024" }, { n: M[0], h: "9:05", t: long, m: 1 }, { n: M[1], h: "9:06", t: "חחחחח" }, { n: M[1], h: "9:06", t: "לא מאמין" }, { n: M[2], h: "9:07", t: "🤣🤣" }] };
const st = { u: "הודעות", t: 5120, l: [[M[0], 2300], [M[2], 1800], [M[1], 1000], [M[3], 20]] };
const QS = [
  { k: "quote", q: "מי כתב את זה?", b: [long], o: M, a: 0, f: "ינואר 2024 · 2 צחקו מזה", c: chat },
  { k: "pair", q: "מי כתב, ומי כתב מיד אחריו?", b: ["איפה המפתחות?", "בתוך המקרר, שוב"], o: [`${M[0]}, ואז ${M[1]}`, `${M[1]}, ואז ${M[0]}`, `${M[2]}, ואז ${M[0]}`, `${M[3]}, ואז ${M[2]}`], a: 0, st },
  { k: "most", q: "מי שלח הכי הרבה הודעות ברצף בלי שאף אחד ענה?", o: M, a: 0, st, c: chat },
  { k: "word", q: "מה המילה החסרה בהודעה של דנה?", b: ["הזמנתי בטעות ארבעים _____ נייר טואלט"], o: ["גלילי", "חבילות", "ארגזי", "שקיות"], a: 0, f: "הפעם היחידה שמישהו כתב ״גלילי״ בצ׳אט" },
  { k: "photo", q: "מי שלח את התמונה?", img: 0, o: M, a: 1, f: "3 בינואר 2024", c: chat },
  { k: "pic", q: "עם איזו תמונה נשלח הכיתוב של דנה?", b: ["קניתי אננס רק בשביל התמונה"], o: ["1", "2", "3", "4"], oi: [0, 1, 2, 3], a: 2 },
  { k: "next", q: "מה נכתב מיד אחר כך?", b: ["דנה: איפה המפתחות?"], o: ["בתוך המקרר, שוב", long, "אני בדרך עוד 5 דקות נשבע", "חחחחח"], a: 0 },
  { k: "me", q: "מה קונים קודם אחרי זכייה בלוטו?", o: ["דירה", "טיסה לקצה העולם", "כלום, חוסכים", "משהו מיותר לגמרי"] },
  { k: "cap", q: "כתבו כיתוב לתמונה", img: 1 },
  { k: "fake", q: "איזו הודעה של אלכסנדרה־מרגלית מזויפת?", m: M[2], r: ["אני בדרך", "מי מביא את הגיטרה?", long] },
  { k: "vote", q: "מי יבטל ברגע האחרון?" },
  { k: "act", q: "את מי מחקים כאן?" },
  { k: "same", q: "ים או הר?", o: ["ים", "הר", "הספה"] },
  { k: "imp", q: "מי המתחזה?", w: ["פיצה", "המבורגר"] },
];

const br = await chromium.launch();
async function phone(w) {
  const c = await br.newContext({ viewport: { width: w, height: w < 700 ? (w < 360 ? 568 : 780) : 900 }, locale: "he-IL", isMobile: w < 700, hasTouch: w < 700, bypassCSP: true });
  const p = await c.newPage();
  p.on("pageerror", (e) => note("page error: " + e.message, String(w)));
  p.on("console", (m) => m.type() === "error" && !/ERR_/.test(m.text()) && note("console: " + m.text(), String(w)));
  return p;
}
async function look(p, name, w) {
  await wait(120);
  await p.waitForFunction(() => !document.body.dataset.moving && document.querySelectorAll(".pool").length < 2, null, { timeout: 6000 }).catch(() => note("still moving after 6 seconds", name)); // things have moved into place
  const at = `${name}@${w}`;
  await p.screenshot({ path: `${OUT}/${w}_${name}.png`, fullPage: true });
  const r = await p.evaluate(() => {
    const vw = document.documentElement.clientWidth, seen = (e) => { const b = e.getBoundingClientRect(); return b.width && b.height && getComputedStyle(e).visibility !== "hidden"; };
    const tag = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : "");
    return {
      wide: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > vw + 1,
      out: [...document.querySelectorAll("#app *")].filter((e) => seen(e) && !(e.matches("input[type=file]"))).filter((e) => { const b = e.getBoundingClientRect(); return b.left < -1 || b.right > vw + 1; }).map(tag),
      small: [...document.querySelectorAll("button,a,summary,input:not([type=file]),textarea")].filter(seen).filter((e) => { const b = (e.type === "checkbox" && e.closest("label") || e).getBoundingClientRect(); return b.height < 43.5 || b.width < 43.5; }).map(tag),
    };
  });
  if (r.wide) note("sideways scrolling", at);
  for (const x of new Set(r.out)) note("outside the screen: " + x, at);
  for (const x of new Set(r.small)) note("touch target under 44px: " + x, at);
  if (!(await p.evaluate(() => !!window.axe))) await p.evaluate(AXE);
  const v = await p.evaluate(() => axe.run(document, { resultTypes: ["violations"] }).then((x) => x.violations.map((y) => [y.impact, y.id, y.nodes.map((n) => n.target.join(" ") + (n.any[0]?.data?.contrastRatio ? ` ${n.any[0].data.contrastRatio} (${n.any[0].data.fgColor} on ${n.any[0].data.bgColor})` : ""))])));
  for (const [impact, id, nodes] of v) for (const n of nodes.slice(0, 4)) note(`axe ${impact} ${id}: ${n.replace(/:nth-child\(\d+\)/g, "")}`, at);
}

async function setup(w) {
  const p = await phone(w);
  await p.goto(B); await p.waitForSelector("#new"); await p.waitForTimeout(400);
  await look(p, "home", w);
  await p.click("#new"); await look(p, "setup-empty", w);
  const S = ["אני לא מאמין ששוב שכחת את המפתחות", "מי מביא את הגיטרה לים?", "אכלתי שלוש מנות פלאפל ואני לא מתחרט!!", "הזמנתי בטעות ארבעים גלילי נייר", "הבוס ראה אותי ישן בישיבה", "חחחחח", "סליחה נרדמתי באמצע השיחה"], A = ["קטסטרופה", "אבטיח", "מסטיק", "טרמפ", "חתונה", "קרוקס", "גלידה", "יאללה"];
  const rows = ["3.1.2024, 9:00 - ההודעות והשיחות מוצפנות מקצה לקצה."];
  for (let i = 0; i < 700; i++) rows.push(`${1 + (i % 28)}.${1 + Math.floor(i / 60)}.2024, ${8 + (Math.floor(i / 60) % 12)}:${String(i % 60).padStart(2, "0")} - ${i % 9 ? M[(i * 7 + (i >> 2)) % 4] : "+972 50-123-4567"}: ${S[(i * 5) % 7]} ${A[(i * 3) % 8]} ${A[(i >> 3) % 8]}`);
  await p.setInputFiles("#f", { name: "WhatsApp Chat with החברים מהשכונה.txt", mimeType: "text/plain", buffer: Buffer.from(rows.join("\n")) });
  await p.waitForSelector("#cats button"); await p.waitForTimeout(500);
  await p.click("#c3 summary"); await p.click("#peek"); await p.waitForTimeout(200);
  await look(p, "setup-chat", w);
  await p.context().close();
}

async function game(w) {
  const make = await fetch(B + "/api/room", { method: "POST", body: JSON.stringify({ title: "החברים מהשכונה", members: M, questions: QS, secs: 60 }) });
  if (!make.ok) throw new Error("room " + make.status + " (10 rooms an hour: start wrangler with a fresh --persist-to)");
  const { code, hostKey } = await make.json();
  const h = await phone(w), g = await phone(w);
  await h.goto(B); await h.waitForSelector("#new");
  const pics = await h.evaluate(() => Promise.all([["#c0563b", 800, 600], ["#3b7fc0", 600, 900], ["#4ba36a", 800, 800], ["#a34b98", 900, 500]].map(([c, x, y]) => new Promise((z) => { const e = document.createElement("canvas"); e.width = x; e.height = y; const k = e.getContext("2d"); k.fillStyle = c; k.fillRect(0, 0, x, y); k.fillStyle = "#fff"; k.beginPath(); k.arc(x / 2, y / 2, y / 4, 0, 7); k.fill(); z(e.toDataURL("image/jpeg").split(",")[1]); }))));
  for (const [i, d] of pics.entries()) await fetch(`${B}/api/room/${code}/img/${i}`, { method: "PUT", headers: { "x-host": hostKey }, body: Buffer.from(d, "base64") });
  await h.evaluate(([c, k]) => localStorage.setItem("cg:" + c, JSON.stringify({ hostKey: k })), [code, hostKey]);
  for (const [p, i] of [[h, 0], [g, 2]]) { await p.goto(`${B}/r/${code}`); await p.waitForSelector(".join"); if (p === g) await look(g, "join", w); await p.locator(".chips button").nth(i).click(); await p.waitForSelector(".lobby"); }
  const bot = { ws: new WebSocket(`${B.replace("http", "ws")}/api/room/${code}/ws`) };
  bot.ws.on("open", () => bot.ws.send(JSON.stringify({ t: "join", name: M[1] })));
  bot.ws.on("message", (d) => { const m = JSON.parse(d); if (m.t === "state") bot.s = m; });
  while (!bot.s || bot.s.players.length < 3) await wait(50);
  await look(h, "lobby-host", w); await look(g, "lobby-player", w);
  await h.click("[data-a=next]");
  const say = (o) => bot.ws.send(JSON.stringify(o));
  const until = async (f, what) => { for (let i = 0; i < 200; i++) { if (f(bot.s)) return bot.s; await wait(50); } throw new Error(`stuck: ${what} ${bot.s.phase} ${bot.s.i}`); };
  for (let i = 0; i < QS.length; i++) {
    let s = await until((x) => x.i === i || x.phase === "end", "question " + i);
    if (s.phase === "end") break;
    const k = s.q.k;
    await wait(150);
    if (s.phase === "write" || s.phase === "all") {
      await look(h, `${k}-1write-host`, w); await look(g, `${k}-1write-player`, w);
      for (const p of [h, g]) {
        if (await p.locator("#sa").count()) { await p.fill("#act", p === h ? "כשאמרו שיש אוכל" : "אני בדרך"); await p.click("#sa"); if (p === h && s.phase === "all") { await h.waitForSelector(".bub.me"); await look(h, `${k}-1sent`, w); } }
        else if (s.phase === "write" && (await p.locator(".opts button").count())) await p.locator(".opts button").first().click();
      }
      if (s.phase === "all") say({ t: "text", i, text: "חם" }); else if (s.actor === s.me) say(k === "me" ? { t: "act", a: 1 } : { t: "act", text: "מישהו ראה את הנעל שלי?" });
      s = await until((x) => x.phase === "ask", "ask " + k);
      await wait(150);
    }
    await look(h, `${k}-2ask-host`, w);
    for (const p of [h, g]) { const o = p.locator(".opts button:not([disabled]):not(.own)"); if (await o.count()) await o.first().click(); }
    await look(g, `${k}-3chosen`, w);
    if (s.actor !== s.me) say({ t: "answer", i, a: bot.s.own === 0 ? 1 : 0 });
    await until((x) => x.phase === "reveal", "reveal " + k);
    await wait(150);
    await look(h, `${k}-4reveal-host`, w); await look(g, `${k}-4reveal-player`, w);
    await h.click("[data-a=next]");
  }
  for (const p of [h, g]) await p.waitForSelector("#pod:not([hidden])");
  await look(h, "end-host", w); await look(g, "end-player", w);
  say({ t: "leave" }); bot.ws.close();
  await h.context().close(); await g.context().close();
}
try { await Promise.all(SIZES.flatMap((w) => [setup(w), game(w)])); } finally { await br.close(); }
for (const [what, where] of [...bad].sort()) console.log("-", what, `[${where.size}: ${[...where].slice(0, 3).join(", ")}${where.size > 3 ? "…" : ""}]`);
console.log(bad.size ? `${bad.size} problems` : "ok   every screen, no problems", "| pictures in", OUT);
process.exit(bad.size ? 1 : 0);
