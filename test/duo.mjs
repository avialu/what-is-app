// Two-person chats: both export formats are read in full, and the game is made of questions that work for two.
import { readFileSync } from "fs";
const { parseChat, senders, buildPools, mix } = new Function(readFileSync("src/chat.js", "utf8") + ";return {parseChat,senders,buildPools,mix}")();
const ok = (c, t) => { console.log(c ? "ok  " : "FAIL", t); if (!c) process.exitCode = 1; };
const r = (a) => a[(Math.random() * a.length) | 0], p = (n) => String(n).padStart(2, "0");
const W = "פיצה חתול מכונית שולחן מקרר אופניים חופשה מטבח גיטרה שכנים מעלית כביסה סדרה קפה מזגן ארנק כדורגל מסעדה שוקולד מטרייה ספרייה רמזור".split(" ");
const enc = "ההודעות והשיחות מוצפנות מקצה לקצה. רק המשתתפים בצ׳אט יכולים לקרוא אותן.";
export function chat(ios, n = 1500) {
  let d = new Date(2025, 0, 1, 9);
  const line = (f, t) => { const D = `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`, T = `${p(d.getHours())}:${p(d.getMinutes())}`; return ios ? `[${D}, ${T}:${p(d.getSeconds())}] ${f}: ${t}` : `${D}, ${T} - ${f}: ${t}`; };
  const out = [ios ? line("דנה", "‎" + enc) : `1.1.2025, 9:00 - ${enc}`];
  for (let i = 0; i < n; i++) {
    d = new Date(+d + (i % 8 ? 6e4 : r([3, 5, 11]) * 36e5));
    out.push(line(Math.random() < 0.55 ? "דנה" : "אבי", i === 40 ? "אוהבת אותך" : i % 50 === 9 && ios ? "‎שיחה קולית שלא נענתה" : `${r(["למה", "איך", "נשבע", "פתאום"])} ${r(W)} ${r(W)} על ${r(W)} ${r(["?", "!!", "חחחח", "❤️"])}`));
  }
  return out.join("\n");
}
for (const ios of [false, true]) {
  const m = parseChat(chat(ios)), s = senders(m), names = s.map((x) => x.id), os = ios ? "iPhone" : "Android";
  ok(names.length === 2 && s.every((x) => x.n > 500), `${os}: both people are read: ${s.map((x) => x.id + " " + x.n)}`);
  ok(!m.some((x) => /מוצפנות|שלא נענתה/.test(x.text)), `${os}: no system lines`);
  for (const mode of ["couple", "two"]) {
    const P = buildPools(m, names, { mode });
    ok(["quote", "fake", "pair", "photo", "act", "cap", "imp"].every((k) => !P[k].length), `${mode}: nothing that needs a crowd`);
    const all = Object.keys(P).filter((k) => P[k].length);
    for (const n of [10, 20, 40]) {
      const l = mix(P, all, n, 2), coin = l.filter((q) => q.k !== "vote" && q.o?.length === 2).length;
      ok(l.length === n && coin <= Math.ceil(n / 5), `${mode} ${n}: full, ${coin} two-way questions, ${l.filter((q) => q.k === "me").length} "who knows me"`);
      ok(l.every((q) => !q.o || (new Set(q.o).size === q.o.length && (q.a == null || (q.a >= 0 && q.a < q.o.length)))), "answers valid and different");
    }
    const txt = JSON.stringify([P.vote, P.me, P.same]);
    ok(/גונב את השמיכה/.test(txt) === (mode === "couple") && !txt.includes("מהקבוצה") && !(mode === "couple" && txt.includes("לאקס")), `${mode}: the right questions`);
    ok(!/מי כתב את זה|מי שלח את התמונה|את המילה הזאת/.test(JSON.stringify(P)), `${mode}: nothing that asks who wrote it`);
    ok(mix(P, ["next"], 10, 2).length === 10 && mix(P, ["me"], 10, 2).length === 10, "choosing one category still fills the game");
  }
}
// the mix follows the size of the group
{
  const big = Object.fromEntries(["quote", "most", "vote", "me", "fake", "act", "word", "next", "cap", "imp"].map((k) => [k, Array.from({ length: 40 }, (_, i) => ({ k, u: [k + i] }))]));
  const part = (m, ks) => { let c = 0; for (let i = 0; i < 50; i++) c += mix(big, Object.keys(big), 20, m).filter((q) => ks.includes(q.k)).length; return c / 1000; };
  const turns = [4, 8, 30].map((m) => part(m, ["me", "fake", "act"]));
  ok(turns[0] > turns[1] && turns[1] > turns[2], "one-person rounds for 4, 8, 30 people: " + turns.map((x) => Math.round(x * 100) + "%").join(", "));
  const l = mix(big, Object.keys(big), 40, 30); ok(l.every((q, i) => !i || q.k !== l[i - 1].k), "never the same category twice in a row");
}
// an iPhone group: the group's own name is still not a person
const g = parseChat(`[15.12.2026, 11:40:01] חברים: ‎${enc}\n[15.12.2026, 11:40:05] דנה: מה קורה\n[15.12.2026, 11:40:09] יוסי: הכול טוב\n[15.12.2026, 11:41:19] חברים: ‎דנה שינתה את תמונת הקבוצה\n[15.12.2026, 11:41:20] חברים: דנה הוסיפה את רון`);
ok(senders(g).map((x) => x.id).sort().join() === "דנה,יוסי", "iPhone group name is left out");
