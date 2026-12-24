// Run against: npm run dev. Two people in a room whose questions need a crowd: they get spare questions, and the game keeps its length.
import WebSocket from "ws";
const B = process.env.BASE || "http://127.0.0.1:8787", wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (c, t) => { console.log(c ? "ok  " : "FAIL", t); if (!c) process.exitCode = 1; };
const body = JSON.stringify({ title: "t", members: ["דנה", "יוסי", "רון", "מאיה"], questions: [{ k: "imp", q: "i", w: ["א", "ב"] }, { k: "vote", q: "v" }, { k: "imp", q: "i", w: ["א", "ב"] }], spare: [{ k: "same", q: "s1", o: ["א", "ב"] }, { k: "same", q: "s2", o: ["א", "ב"] }], secs: 8 });
const { code, hostKey } = await (await fetch(B + "/api/room", { method: "POST", body })).json();
const P = await Promise.all(["דנה", "יוסי"].map((name, i) => new Promise((res) => { const o = { ws: new WebSocket(`${B.replace("http", "ws")}/api/room/${code}/ws`) }; o.ws.on("open", () => o.ws.send(JSON.stringify({ t: "join", name, hostKey: i ? "" : hostKey }))); o.ws.on("message", (d) => { const m = JSON.parse(d); if (m.t === "state") { o.s = m; res(o); } }); })));
const seen = [];
for (let i = 0; i < 3; i++) {
  P[0].ws.send(JSON.stringify({ t: "next", i: P[0].s.i })); await wait(200); seen.push(P[0].s.q.q);
  for (const p of P) p.ws.send(JSON.stringify({ t: "answer", i: p.s.i, a: 0 })); await wait(200);
}
ok(seen.join() === "s1,v,s2" && P[0].s.n === 3, "played: " + seen.join()); ok(P[0].s.players.every((p) => p.score === 1500), "both scored by agreeing");
process.exit();
