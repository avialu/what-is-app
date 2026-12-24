// The host's whole path in real browsers, with an invented chat and photos: file -> room -> game -> another game -> reload -> delete,
// and the ways out of each screen. Needs Playwright (Chromium). Run against: npm run dev
import { createRequire } from "module";
const { chromium } = createRequire(import.meta.url)("playwright");
const B = process.env.BASE || "http://127.0.0.1:8787", errs = [];
const ok = (c, t) => { console.log(c ? "ok  " : "FAIL", t); if (!c) process.exitCode = 1; };
const br = await chromium.launch();
async function phone() {
  const c = await br.newContext({ viewport: { width: 390, height: 780 }, locale: "he-IL", isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const p = await c.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errs.push(e.message));
  // tests can cut the connection and see the last state
  await p.addInitScript(() => { const W = WebSocket; window.WebSocket = class extends W { constructor(u) { super(window.__off ? "ws://127.0.0.1:1/" : u); window.__w = this; window.__opened = (window.__opened || 0) + 1; this.addEventListener("message", (e) => { try { const m = JSON.parse(e.data); if (m.t === "state") window.__s = m; } catch {} }); } }; });
  return p;
}
const state = (p) => p.evaluate(() => window.__s);
const kept = (p) => p.evaluate(() => new Promise((z) => { const q = indexedDB.open("cg", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onsuccess = () => { const t = q.result.transaction("k").objectStore("k").count(); t.onsuccess = () => { q.result.close(); z(t.result); }; }; }));
const until = async (f, what) => { for (let i = 0; i < 150; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 100)); } throw new Error("stuck: " + what); };

const h = await phone();
await h.goto(B);
// an invented chat with photos
const P = ["דנה", "יוסי", "רון", "מאיה"], W = "פיצה חתול מכונית שולחן מקרר אופניים חופשה מטבח גיטרה שכנים מעלית כביסה סדרה קפה מזגן ארנק".split(" ");
let seed = 5; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
let t = new Date(2024, 0, 3, 9).getTime(), photos = 0;
const rows = [];
for (let i = 0; i < 2500; i++) {
  t += [6e4, 6e4, 12e4, 18e4, 24e6][rnd(5)];
  const d = new Date(t), at = `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}, ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`, from = P[rnd(4)];
  rows.push(`${at} - ${from}: ` + (i % 80 === 7 ? `IMG-${++photos}.jpg (הקובץ מצורף)${photos % 2 ? "\nהכיתוב " + W[rnd(16)] + " " + W[rnd(16)] : ""}` : i % 9 === 0 ? "חחחחח" : `${["למה", "איך", "נשבע", "פתאום"][rnd(4)]} ${W[rnd(16)]} ${W[rnd(16)]} על ${W[rnd(16)]} ${["?", "!!", "", "❤️"][rnd(4)]}`));
}
const jpgs = await h.evaluate((n) => Promise.all(Array.from({ length: n }, (_, i) => { const c = document.createElement("canvas"); c.width = 640; c.height = 480; const g = c.getContext("2d"), m = g.createImageData(640, 480); for (let j = 0; j < m.data.length; j++) m.data[j] = j % 4 === 3 ? 255 : Math.random() * 255; g.putImageData(m, 0, 0); g.fillStyle = `hsl(${i * 40} 60% 50%)`; g.fillRect(80, 80, 480, 320); return c.toDataURL("image/jpeg", 0.6).split(",")[1]; })), photos);
const files = [{ name: "WhatsApp Chat with החברים.txt", mimeType: "text/plain", buffer: Buffer.from(rows.join("\n")) }, ...jpgs.map((d, i) => ({ name: `IMG-${i + 1}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from(d, "base64") }))];

// ---- setup ----
await h.click("#new"); await h.click("#back"); ok(await h.locator(".home").count(), "setup: back to the home screen");
await h.click("#new"); await h.setInputFiles("#f", files); await h.waitForSelector("#cats button");
ok(/\d+ תמונות/.test(await h.innerText("#fl")), "the chat and its photos are read: " + (await h.innerText("#fl")));
await h.click("#n button[data-v='10']"); await h.click("#cats [data-all=true]");
await h.click("#c3 summary"); await h.click("#peek"); await h.waitForSelector(".pk");
const n = await h.locator(".pk").count(), q0 = await h.locator(".pk").nth(0).innerText();
await h.locator(".pk button").nth(0).click();
ok((await h.locator(".pk").count()) === n && (await h.locator(".pk").nth(0).innerText()) !== q0, "a question is swapped in the preview");
await h.click("#go"); await h.waitForSelector(".join .chips"); const code = h.url().split("/").pop();
const g = await phone(), g2 = await phone();
await g.goto(`${B}/r/${code}`); await g.waitForSelector(".join .chips"); await g.click("#home");
ok((await g.locator(".home").count()) && !g.url().includes("/r/"), "join screen: back to the home screen");
await h.locator(".chips button").nth(0).click(); await h.waitForSelector(".lobby");
for (const [p, i] of [[g, 1], [g2, 2]]) { await p.goto(`${B}/r/${code}`); await p.locator(".chips button").nth(i).click(); await p.waitForSelector(".lobby"); }
await until(async () => (await state(h)).players.length === 3, "three players");
await g2.click("#home"); await g2.waitForSelector(".home");
await until(async () => (await state(h)).players.length === 2, "player left"); ok(true, "a player who leaves the lobby is out of the list");
await g2.goto(`${B}/r/${code}`); await g2.locator(".chips button").nth(2).click(); await g2.waitForSelector(".lobby");
await h.click("#wipe"); await h.waitForTimeout(300);
ok((await h.locator(".lobby").count()) && (await fetch(`${B}/api/room/${code}/info`)).ok, "one tap on delete only asks");

// ---- games ----
const A = [h, g, g2], asked = [];
async function play() {
  for (let step = 0; step < 400; step++) {
    const s = await state(h);
    if (s.phase === "end") break;
    if (s.phase === "reveal") {
      const id = `${s.game}:${s.i}`;
      if (asked.at(-1)?.id !== id) asked.push({ id, text: JSON.stringify([s.q.q, s.q.b, s.q.img, s.q.k === "imp" ? s.result.fact : s.q.k === "act" ? id : s.q.k === "fake" ? s.opts : 0]) });
      if (await h.locator("[data-a=next]").count()) await h.click("[data-a=next]").catch(() => {});
    } else for (const [j, p] of A.entries()) {
      if (await p.locator("#sa").count()) { await p.fill("#act", "אני בדרך " + j).catch(() => {}); await p.click("#sa", { timeout: 800 }).catch(() => {}); }
      const o = p.locator(".opts button:not([disabled]):not(.own)"), c = await o.count();
      if (c) await o.nth((step + j) % c).click({ timeout: 800 }).catch(() => {});
    }
    await h.waitForTimeout(60);
  }
  await h.waitForSelector("#pod:not([hidden])");
  return state(h);
}
await h.click("[data-a=next]"); let s = await play();
ok(s.past.length === 1 && s.players.some((p) => p.score > 0), "game 1 ends with scores");
await h.click("#go"); await Promise.all(A.map((p) => p.waitForSelector(".lobby")));
s = await state(h); ok(s.game === 1 && s.players.length === 3 && s.players.every((p) => !p.score && p.on), "game 2: everyone is still in, scores are zero");
await h.click("[data-a=next]"); s = await play();
ok(s.past.length === 2, "game 2 ends"); ok(new Set(asked.map((x) => x.text)).size === asked.length, `${asked.length} questions, none repeated`);
await until(async () => (await kept(h)) > 5, "photos kept");
await h.reload(); await h.waitForSelector("#edit"); await h.click("#edit"); await h.waitForSelector("#cats button");
ok((await h.innerText("#fl")).includes("הודעות"), "after a reload the host still has the chat"); await h.click("#back"); ok(await h.locator(".end").count(), "back to the results");
await g2.click("#home"); ok((await g2.locator(".home").count()) && (await g2.innerText("#toast")).includes(code), "results: home, and told how to come back");
await g2.fill("#code", code); await g2.click("#jf button"); await g2.waitForSelector(".end"); ok(true, "the code brings them back to the results");

// ---- delete ----
await h.click("#wipe"); await h.click("#wipe"); await h.waitForTimeout(500);
ok((await fetch(`${B}/api/room/${code}/info`)).ok, "an accidental double tap doesn't delete");
await h.click("#wipe"); await h.waitForSelector(".home"); await g.waitForSelector(".home");
ok((await fetch(`${B}/api/room/${code}/info`)).status === 404, "a second tap deletes the room"); await until(async () => (await kept(h)) === 0, "chat dropped"); ok(true, "and the chat on the host's phone");
await h.click("#new"); const opened = await h.evaluate(() => window.__opened);
await h.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); dispatchEvent(new Event("online")); }); await h.waitForTimeout(800);
ok((await h.locator(".setup").count()) && (await h.evaluate(() => window.__opened)) === opened, "back from another app after a deletion: still on the setup screen");
// ---- the host drops while a player is typing ----
{
  const r = await (await fetch(`${B}/api/room`, { method: "POST", body: JSON.stringify({ title: "t", members: P, questions: [{ k: "imp", q: "מי המתחזה?", w: ["פיצה", "סושי"] }] }) })).json();
  await h.goto(B); await h.evaluate(([c, k]) => localStorage.setItem("cg:" + c, JSON.stringify({ hostKey: k })), [r.code, r.hostKey]);
  for (const [i, p] of A.entries()) { await p.goto(`${B}/r/${r.code}`); await p.locator(".chips button").nth(i).click(); await p.waitForSelector(".lobby"); }
  await until(async () => (await state(h)).players.length === 3, "three again"); await h.click("[data-a=next]");
  await g.waitForSelector("#act");
  ok(await g.evaluate(() => /^H[12]$/.test(document.activeElement.tagName)), "a new screen starts at its heading");
  await g.click("#act"); await g.keyboard.type("עגול"); await g.evaluate(() => (window.__box = document.querySelector("#act")));
  await h.evaluate(() => { window.__off = 1; window.__w.close(); }); await g.waitForSelector("[data-a=skip]");
  ok(await g.evaluate(() => document.activeElement === window.__box && window.__box.value === "עגול"), "whoever is typing keeps the text and the keyboard, and can now move the game on");
}
// ---- no connection ----
await g.route("**/info", (r) => r.abort()); await g.goto(`${B}/r/ABCDEF`); await g.waitForFunction(() => document.querySelector("#in")?.textContent.includes("אין חיבור"));
ok(true, "no connection: says so"); await g.click("#home"); await g.waitForTimeout(2500); ok(await g.locator(".home").count(), "and there is a way out");
ok(!errs.length, "no page errors " + errs.join("; "));
await br.close();
