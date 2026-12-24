// Run against: npm run build && npx wrangler dev --var END_MS:4000 (fresh state). Checks the hourly room limit and deletion after the game.
import WebSocket from "ws";
const B = process.env.BASE || "http://127.0.0.1:8787", wait = (ms) => new Promise((r) => setTimeout(r, ms));
const body = JSON.stringify({ title: "t", members: ["דנה", "יוסי", "רון"], questions: [{ k: "vote", q: "q" }], secs: 8 });
const make = () => fetch(B + "/api/room", { method: "POST", body });
const ok = (c, t) => { console.log(c ? "ok  " : "FAIL", t); if (!c) process.exitCode = 1; };
const rooms = [];
for (let i = 0; i < 10; i++) { const r = await make(); if (r.ok) rooms.push(await r.json()); }
ok(rooms.length === 10, "10 rooms open");
ok((await make()).status === 429, "the 11th is refused");
ok((await fetch(B + "/api/room/ABCDEF/create?code=ABCDEF", { method: "POST", body })).status === 404, "no way around the limit");
const status = (c) => fetch(`${B}/api/room/${c}/info`).then((r) => r.status);
const join = (c, name, hostKey) => new Promise((res) => {
  const o = { ws: new WebSocket(`${B.replace("http", "ws")}/api/room/${c}/ws`) };
  o.ws.on("open", () => o.ws.send(JSON.stringify({ t: "join", name, hostKey })));
  o.ws.on("message", (d) => { const m = JSON.parse(d); if (m.t === "state") { o.s = m; res(o); } });
  o.ws.on("close", (code, why) => (o.closed = code + " " + why));
});
const { code, hostKey } = rooms[0];
const h = await join(code, "דנה", hostKey);
h.ws.send(JSON.stringify({ t: "next", i: -1 })); await wait(400);
ok(h.s.phase === "ask", "game started");
const late = await join(code, "יוסי"); ok(late.s.phase === "ask", "joining mid-game still works");
h.ws.send(JSON.stringify({ t: "finish" })); await wait(400);
ok(h.s.phase === "end" && (await status(code)) === 200, "room still there right after the end");
await wait(2500); const l2 = await join(code, "רון"); ok(l2.s.phase === "end", "late visitor sees results");
await wait(2500);
ok((await status(code)) === 404, "room deleted on time, with people connected and despite the late visitor");
ok(h.closed === "4004 expired", "screens told: " + h.closed);
ok((await status(rooms[1].code)) === 200, "a room that has not ended is kept");
process.exit();
