// What the browser tests share: phones, an invented chat with photos, and players who play a game to its end.
import { createRequire } from "module";
import { crc32, deflateRawSync } from "zlib";
const { chromium } = createRequire(import.meta.url)("playwright");
export const B = process.env.BASE || "http://127.0.0.1:8787", errs = [];
export const ok = (c, t) => { console.log(c ? "ok  " : "FAIL", t); if (!c) process.exitCode = 1; };
export const br = await chromium.launch();
export async function phone() {
  const c = await br.newContext({ viewport: { width: 390, height: 780 }, locale: "he-IL", isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const p = await c.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errs.push(e.message));
  // tests can cut the connection and see the last state
  await p.addInitScript(() => { const W = WebSocket; window.WebSocket = class extends W { constructor(u) { super(window.__off ? "ws://127.0.0.1:1/" : u); window.__w = this; window.__opened = (window.__opened || 0) + 1; this.addEventListener("message", (e) => { try { const m = JSON.parse(e.data); if (m.t === "state") window.__s = m; } catch {} }); } }; });
  return p;
}
export const state = (p) => p.evaluate(() => window.__s);
// how many things the host's phone keeps: the chat, and its photos
export const kept = (p) => p.evaluate(() => new Promise((z) => { const q = indexedDB.open("cg", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onsuccess = () => { const t = q.result.transaction("k").objectStore("k").count(); t.onsuccess = () => { q.result.close(); z(t.result); }; }; }));
export const until = async (f, what) => { for (let i = 0; i < 150; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 100)); } throw new Error("stuck: " + what); };

export const P = ["דנה", "יוסי", "רון", "מאיה"];
const W = "פיצה חתול מכונית שולחן מקרר אופניים חופשה מטבח גיטרה שכנים מעלית כביסה סדרה קפה מזגן ארנק".split(" ");
// the text of an export from Android, or from an iPhone (ios: the title of the chat). A photo every `every` messages
export function chatText(count, { names = P, every = 0, ios, seed = 5 } = {}) {
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, two = (n) => String(n).padStart(2, "0"), rows = ios ? [`[1.1.2024, 9:00:00] ${ios}: ‎ההודעות והשיחות מוצפנות מקצה לקצה.`] : [];
  let t = new Date(2024, 0, 3, 9).getTime(), photos = 0;
  for (let i = 0; i < count; i++) {
    t += [6e4, 6e4, 12e4, 18e4, 24e6][rnd(5)];
    const d = new Date(t), day = `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`, from = names[rnd(names.length)], at = `${day}, ${d.getHours()}:${two(d.getMinutes())}`;
    rows.push((ios ? `[${at}:00] ${from}: ` : `${at} - ${from}: `) + (every && i % every === 7 ? `IMG-${++photos}.jpg (הקובץ מצורף)${photos % 2 ? "\nהכיתוב " + W[rnd(16)] + " " + W[rnd(16)] : ""}` : i % 9 === 0 ? "חחחחח" : `${["למה", "איך", "נשבע", "פתאום"][rnd(4)]} ${W[rnd(16)]} ${W[rnd(16)]} על ${W[rnd(16)]} ${["?", "!!", "", "❤️"][rnd(4)]}`));
  }
  return { text: rows.join("\n"), photos };
}
export const txt = (text, name = "WhatsApp Chat with החברים.txt") => ({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
// the export with its photos, as the files the host chooses. The photos are drawn in p
export async function chatFiles(p, count, every, opts) {
  const { text, photos } = chatText(count, { every, ...opts });
  const jpgs = await p.evaluate((n) => Promise.all(Array.from({ length: n }, (_, i) => { const c = document.createElement("canvas"); c.width = 640; c.height = 480; const g = c.getContext("2d"), m = g.createImageData(640, 480); for (let j = 0; j < m.data.length; j++) m.data[j] = j % 4 === 3 ? 255 : Math.random() * 255; g.putImageData(m, 0, 0); g.fillStyle = `hsl(${i * 40} 60% 50%)`; g.fillRect(80, 80, 480, 320); return c.toDataURL("image/jpeg", 0.6).split(",")[1]; })), photos);
  return [txt(text), ...jpgs.map((d, i) => ({ name: `IMG-${i + 1}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from(d, "base64") }))];
}
// the same files in one zip, the way a phone shares them
export function zip(files, name = "WhatsApp Chat with החברים.zip") {
  const parts = [], dir = []; let at = 0;
  for (const f of files) {
    const n = Buffer.from(f.name), d = deflateRawSync(f.buffer), h = Buffer.alloc(26);
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(8, 4); h.writeUInt32LE(crc32(f.buffer), 10); h.writeUInt32LE(d.length, 14); h.writeUInt32LE(f.buffer.length, 18); h.writeUInt16LE(n.length, 22);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6); c.writeUInt32LE(at, 42);
    parts.push(Buffer.from("PK\x03\x04"), h, n, d); dir.push(c, n); at += 30 + n.length + d.length;
  }
  const size = dir.reduce((s, b) => s + b.length, 0), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(at, 16);
  return { name, mimeType: "application/zip", buffer: Buffer.concat([...parts, ...dir, end]) };
}
export async function join(p, code, who) {
  await p.goto(`${B}/r/${code}`);
  if (typeof who === "number") await p.locator(".chips button").nth(who).click(); else { await p.fill("#nm", who); await p.click("#nf button"); }
  await p.waitForFunction(() => window.__s);
}
// everyone in A (the host first) answers until the game ends. onReveal(state) once for each question, onStep(state) on every round
export async function play(A, { onReveal, onStep } = {}) {
  const h = A[0]; let last;
  for (let step = 0; step < 600; step++) {
    const s = await state(h);
    if (s.phase === "end") { await h.waitForSelector("#pod:not([hidden])"); return state(h); }
    await onStep?.(s);
    if (s.phase === "reveal") {
      if (last !== `${s.game}:${s.i}`) { last = `${s.game}:${s.i}`; await onReveal?.(s); }
      if (await h.locator("[data-a=next]").count()) await h.click("[data-a=next]").catch(() => {});
    } else for (const [j, p] of A.entries()) {
      if (await p.locator("#sa").count()) { await p.fill("#act", "אני בדרך " + j).catch(() => {}); await p.click("#sa", { timeout: 800 }).catch(() => {}); }
      const o = p.locator(".opts button:not([disabled]):not(.own)"), c = await o.count();
      if (c) await o.nth((step + j) % c).click({ timeout: 800 }).catch(() => {});
    }
    await h.waitForTimeout(60);
  }
  throw new Error("the game is stuck: " + (await h.innerText("#app")));
}
export async function finish() { ok(!errs.length, "no page errors " + errs.join("; ")); await br.close(); }
