// A long chat: its questions are built in a Web Worker, so the setup screen answers every tap. Also when the worker can't start.
// Needs Playwright (Chromium). Run against: npm run dev
import { B, chatFiles, finish, join, kept, ok, phone, play, state, until } from "./browser.mjs";
const h = await phone();
await h.goto(B);
const files = await chatFiles(h, 30000, 1500);
const settled = (p) => p.waitForFunction(() => document.querySelector("#cats button") && !document.querySelector("#few").textContent.includes("מעדכן"));
const kinds = (p) => p.locator("#cats [data-k]:not([disabled])").evaluateAll((l) => l.map((b) => b.dataset.k).join());

await h.click("#new"); await h.setInputFiles("#f", files); await settled(h);
ok(h.workers().length === 1, "a worker builds the questions");
ok((await h.workers()[0].evaluate(() => fetch("/").then(() => "open", () => "closed"))) === "closed", "the worker, which sees the whole chat, has no network");
ok(/photo/.test(await kinds(h)) && /pic/.test(await kinds(h)), "photo questions work through the worker");
// a slow phone: how long is the screen stuck after a tap?
const cd = await h.context().newCDPSession(h); await cd.send("Emulation.setCPUThrottlingRate", { rate: 4 });
const stuck = await h.evaluate(async () => {
  let worst = 0, last = performance.now(), on = true;
  const tick = () => { const t = performance.now(); worst = Math.max(worst, t - last); last = t; if (on) setTimeout(tick, 5); }; tick();
  document.querySelector("#ppl input[type=checkbox]").click(); await new Promise((r) => setTimeout(r, 60)); document.querySelector("#ppl input[type=checkbox]").click();
  await new Promise((r) => setTimeout(r, 300)); while (document.querySelector("#few").textContent.includes("מעדכן")) await new Promise((r) => setTimeout(r, 20));
  await new Promise((r) => setTimeout(r, 100)); on = false; return Math.round(worst);
});
await cd.send("Emulation.setCPUThrottlingRate", { rate: 1 });
ok(stuck < 400, `on a phone four times slower the screen is never stuck for long (${stuck} ms)`);

// the last change counts, also when the room is opened right after it
let rooms = 0; h.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith("/api/room")) rooms++; });
await h.click("#n button[data-v='10']"); await h.click("#cats [data-all=false]"); await h.click("#cats [data-k=photo]"); await h.click("#cats [data-k=quote]");
await h.evaluate(() => { document.querySelectorAll("#ppl input[type=checkbox]")[3].click(); document.querySelector("#go").click(); document.querySelector("#go").click(); });
await h.waitForSelector(".join .chips", { timeout: 60000 }); const code = h.url().split("/").pop();
ok((await h.locator(".chips button").count()) === 3, "a name taken off just before opening is out of the room");
ok(rooms === 1, "a double tap opens one room");
await h.locator(".chips button").nth(0).click(); await h.waitForSelector(".lobby");
const g = await phone(); await join(g, code, 1); await until(async () => (await state(h)).players.length === 2, "two players");
await h.click("[data-a=next]"); let photos = 0;
await play([h, g], { onReveal: async (s) => { if (s.q.img != null) { photos++; await h.waitForFunction(() => [...document.querySelectorAll(".photo img")].every((i) => i.naturalWidth > 0)); } } });
ok(photos > 0, `${photos} photos shown in the game`);
await until(async () => (await kept(h)) > 5, "photos kept"); await until(() => !h.workers().length, "worker closed"); ok(true, "the worker is closed once the game is on");
await h.reload(); await h.waitForSelector("#go"); await h.click("#go"); await h.waitForSelector(".lobby", { timeout: 60000 });
ok((await state(h)).game === 1, "another game right after a reload"); await h.click("#wipe"); await h.waitForTimeout(500); await h.click("#wipe"); await h.waitForSelector(".home");

// changes while the room is waiting for its questions
const w = await phone(); await w.goto(B); await w.click("#new"); await w.setInputFiles("#f", files); await settled(w);
await w.evaluate(() => { const c = document.querySelectorAll("#ppl input[type=checkbox]"); c[3].click(); document.querySelector("#go").click(); c[2].click(); document.querySelector("#back").click(); });
ok((await w.locator(".setup").count()) && (await w.innerText("#toast")).includes("עוד רגע"), "back while the room is opening: says to wait a moment");
await w.waitForSelector(".join .chips", { timeout: 60000 }); ok((await w.locator(".chips button").count()) === 2, "a name taken off during the wait is out of the room too");

// no worker: the page does it alone
const x = await phone(); await x.route("**/questions-*.js", (r) => r.abort());
await x.goto(B); await x.click("#new"); await x.setInputFiles("#f", files); await settled(x);
ok(/quote/.test(await kinds(x)) && /photo/.test(await kinds(x)), "when the worker can't load, the questions are still there");
await finish();
