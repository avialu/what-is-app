// A zip with a sender who is only a number, the host's own question and pictures. Then people who come and go: joining in the middle of a game and between games, every photo loads and none comes back in the next game,
// a phone that was away when the room was deleted, and a photo on a slow connection.
// Needs Playwright (Chromium). Run against: npm run dev
import { B, chatFiles, finish, join, kept, ok, phone, play, state, until, zip } from "./browser.mjs";
const h = await phone();
await h.goto(B);
await h.click("#new"); await h.setInputFiles("#f", zip(await chatFiles(h, 2500, 60, { names: ["דנה", "יוסי", "רון", "+972 50-123-4567"] }))); await h.waitForSelector("#cats button");
ok(/2,500 הודעות, \d+ תמונות/.test(await h.innerText("#fl")), "a zip is read: " + (await h.innerText("#fl")));
const names = h.locator("#ppl input[type=text]"), blank = (await names.evaluateAll((l) => l.map((x) => x.value))).indexOf("");
await names.nth(blank).fill("מאיה"); await names.nth(blank).blur(); ok(blank >= 0 && (await h.locator("#ppl input[type=checkbox]:checked").count()) === 4, "a sender who is only a number gets a name");
await h.click("#c3 summary"); await h.fill("#cv", "מי הכי יבכה בחתונה?"); await h.locator("#cv").blur();
const [, pic] = await chatFiles(h, 8, 60); await h.setInputFiles("#gbg", pic);
await h.click("#n button[data-v='10']"); await h.click("#cats [data-all=false]"); for (const k of ["photo", "quote", "word"]) await h.click(`#cats [data-k=${k}]`);
await h.click("#go"); await h.waitForSelector(".join .chips"); const code = h.url().split("/").pop();
await h.locator(".chips button").nth(0).click(); await h.waitForSelector(".lobby");
const [g, g2, late, guest] = await Promise.all([phone(), phone(), phone(), phone()]);
await Promise.all([join(g, code, 1), join(g2, code, 2)]);
await g.setInputFiles("#mf", pic); await until(async () => (await h.locator(".lobby img").count()) > 0, "a player's picture"); ok(true, "a player's picture shows in the lobby");
let own = 0;
const A = [h, g, g2], wins = {}, imgs = []; let game = 0;
const onReveal = async (s) => {
  if (s.q.q.includes("יבכה בחתונה")) own++;
  if (s.q.img == null) return;
  imgs.push(s.q.img); await h.waitForFunction(() => [...document.querySelectorAll(".photo img")].every((i) => i.naturalWidth > 0));
};
async function round(onStep) {
  await h.click("[data-a=next]"); const s = await play(A, { onReveal, onStep }); game++;
  const top = Math.max(...s.players.map((p) => p.score)), w = s.players.filter((p) => p.score === top).map((p) => p.name);
  for (const n of w) wins[n] = (wins[n] || 0) + 1;
  ok(s.past.length === game && s.past.at(-1).join() === w.join() && s.players.every((p) => p.wins === (wins[p.name] || 0)), `game ${game}: the winner is counted (${w.join(" + ")})`);
}
const next = async () => { await h.click("#go"); await Promise.all(A.map((p) => p.waitForSelector(".lobby"))); };
await round(async (s) => {
  if (s.i < 3 || s.phase !== "ask" || A.includes(late)) return;
  await join(late, code, 3); A.push(late);
  ok((await state(late)).phase === "ask" && (await late.locator(".top").count()) === 1, "joined in the middle of a game, straight into the question");
});
await next(); let s = await state(h);
ok(s.players.length === 4 && s.players.every((p) => p.on && !p.score), "game 2: all four are in, scores are zero");
await round();
await join(guest, code, "גיא"); ok(await guest.locator(".end").count(), "joining between games shows the results"); A.push(guest);
await next(); ok((await state(h)).players.length === 5, "game 3: the newcomer is in"); await round();
ok(own === 1, "the host's own question was asked once, though its category is off");
ok(imgs.length > 2 && new Set(imgs).size === imgs.length, `${imgs.length} photos shown, all loaded, none from a previous game`);

for (const p of [g, guest]) await p.evaluate(() => { window.__off = 1; window.__w.close(); });
await h.click("#wipe"); await h.waitForTimeout(500); await h.click("#wipe"); await h.waitForSelector(".home");
await until(async () => (await kept(h)) === 0, "chat dropped");
await g.evaluate(() => { window.__off = 0; });
await g.waitForFunction(() => document.querySelector("#net").hidden, null, { timeout: 20000 });
ok(await g.locator(".end").count(), "a phone that was away when the room was deleted keeps the results and stops trying");

// ---- one photo at 60 KB a second, and its first two requests fail ----
{
  const names = ["דנה", "יוסי", "רון"], r = await (await fetch(`${B}/api/room`, { method: "POST", body: JSON.stringify({ title: "t", members: names, secs: 20, questions: [{ k: "vote", q: "v" }, { k: "photo", q: "מי שלח?", o: names, a: 0, img: 0 }] }) })).json();
  const jpg = (await chatFiles(h, 8, 60))[1].buffer;
  await fetch(`${B}/api/room/${r.code}/img/0`, { method: "PUT", headers: { "x-host": r.hostKey }, body: jpg });
  const q = await phone(); let fails = 0; await q.goto(B);
  await q.evaluate(([c, k]) => localStorage.setItem("cg:" + c, JSON.stringify({ hostKey: k })), [r.code, r.hostKey]);
  await q.route("**/img/**", (x) => (fails++ < 2 ? x.abort() : x.continue()));
  const cd = await q.context().newCDPSession(q); await cd.send("Network.enable"); await cd.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: 60 * 1024, uploadThroughput: 60 * 1024 });
  await join(q, r.code, 0); await q.click("[data-a=next]"); await q.locator(".opts button").nth(0).click(); await q.waitForSelector(".res"); await q.click("[data-a=next]");
  await q.waitForSelector("#ph", { state: "attached" }); const t = Date.now();
  await q.waitForFunction(() => { const i = document.querySelector("#ph"); return i && i.naturalWidth > 0 && !i.classList.contains("wait"); });
  ok(fails > 2 && Date.now() - t < 15000, `a slow connection: the photo (${Math.round(jpg.length / 1024)} KB) is there after ${((Date.now() - t) / 1000).toFixed(1)} of 20 seconds`);
}
await finish();
