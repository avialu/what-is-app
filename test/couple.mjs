// A couple's game from an iPhone export on two phones, then the same room as a group, then two people with no chat at all.
// Needs Playwright (Chromium). Run against: npm run dev
import { B, P, chatText, finish, join, ok, phone, play, state, txt } from "./browser.mjs";
const same = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), `${t}: ${a}`);
const h = await phone(), g = await phone();
await h.goto(B); await h.click("#new"); await h.setInputFiles("#f", txt(chatText(1500, { names: ["דנה", "אבי"], ios: "דנה" }).text, "duo.txt")); await h.waitForSelector("#cats button");
const on = () => h.locator("#cats [data-k][aria-pressed=true]").evaluateAll((l) => l.map((b) => b.dataset.k));
const count = (s) => h.locator(s).count();
ok((await h.getAttribute("#mode [data-v=couple]", "aria-pressed")) === "true", "a chat of two opens as a couple");
ok((await count("#ppl input[type=checkbox]:checked")) === 2, "both people are there");
same(await on(), ["most", "word", "next"], "only what comes from the chat is on");
await h.click("#mode [data-v=two]"); same(await count("#cats [data-k]"), 7, "categories for two");
await h.click("#cats [data-all=true]"); same((await on()).length, 6, "categories that are on with the general ones");
await h.click("#mode [data-v=couple]"); await h.click("#n button[data-v='10']"); await h.click("#go"); await h.waitForSelector(".join .chips"); const code = h.url().split("/").pop();
await h.locator(".chips button").nth(0).click(); await h.waitForSelector(".lobby"); await join(g, code, 1);
for (const p of [h, g]) ok(/^\d+ שאלות$/.test(await p.innerText(".catline")), "the lobby doesn't tell which kinds of questions are coming");
// two people see who chose what, not how many
let clean = true, faces = true;
const onReveal = async () => { const r = await h.evaluate(() => ({ em: document.querySelectorAll(".res em").length, b: [...document.querySelectorAll(".res b")].map((x) => x.innerText).join(""), f: document.querySelectorAll(".res .by .face").length })); clean &&= !r.em && !/\d/.test(r.b); faces &&= r.f > 0; };
for (const n of [1, 2]) {
  await h.click("[data-a=next]"); const s = await play([h, g], { onReveal }); ok(s.past.length === n, `couple's game ${n} ends`);
  if (n === 1) { await h.click("#go"); await h.waitForSelector(".lobby"); }
}
ok(clean && faces, "two people: faces on the answers, no counts");

await h.click("#edit"); await h.setInputFiles("#f", txt(chatText(1500).text)); await h.waitForFunction(() => document.querySelectorAll("#cats [data-k]").length === 14);
ok(await h.locator("#mode").isHidden(), "four people open as a group");
ok((await count("#cats [data-k]:not([disabled])")) >= 10, "most categories are there without photos");
await h.click("#cats [data-all=true]"); const all = await on(); ok(["act", "vote", "fake"].every((k) => all.includes(k)), "the general ones can be turned on");
await h.click("#go"); await h.waitForSelector(".lobby"); const C = [h, g];
for (const n of [2, 3]) { const p = await phone(); await p.goto(`${B}/r/${code}`); await p.click(`.chips button[data-m='${P[n]}']`); await p.waitForSelector(".lobby"); C.push(p); }
await h.click("[data-a=next]"); let counts = true;
const s = await play(C, { onReveal: async () => { counts &&= (await count(".res em")) > 0 || (await count(".res.pics")) > 0; } });
ok(s.phase === "end" && counts, "the group's game ends, with counts on the answers");
await h.click("#wipe"); await h.waitForTimeout(500); await h.click("#wipe"); await h.waitForSelector(".home");

await h.click("#new"); await h.click("#nochat"); ok(await h.locator("#mode").isHidden(), "no chat: no kind of game before there are names");
for (const [i, n] of ["רון", "מאיה"].entries()) { const x = h.locator("#ppl input[type=text]").nth(i); await x.fill(n); await x.blur(); await h.waitForTimeout(100); }
same(await on(), ["vote", "me", "same"], "no chat, two people"); ok(!(await count("#cats [data-all=false]")), "no categories from a chat"); ok(await h.locator("#mode").isVisible(), "two names are a game for two");
await h.click("#go"); await h.waitForSelector(".join .chips"); ok(true, "a room without a chat opens");
await finish();
