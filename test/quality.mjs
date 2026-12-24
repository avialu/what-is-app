// Does the picker find the good material? A made-up chat of mostly dull messages with a few funny ones.
import { readFileSync } from "fs";
const { buildPools, mix, hash } = new Function(readFileSync("src/chat.js", "utf8") + ";return {buildPools,mix,hash}")();
const P = ["דנה", "יוסי", "רון", "מאיה", "עומר"], pk = (a) => a[(Math.random() * a.length) | 0];
const ok = (c, t) => { console.log(c ? "ok  " : "FAIL", t); if (!c) process.exitCode = 1; };
const S = ["השכנה", "הבוס", "אמא", "החתול", "הספר", "הרופא", "המורה", "הנהג", "הדוד", "המלצר"], V = ["נעל אותי בחוץ עם פיג׳מה", "אכל לי את הפיצה מהצלחת", "חושב שאני מרגל של עירייה", "שלח לי חשבון על נשימות", "ביקש ממני הנחה על החיוך", "צילם אותי ישן בתור לקופה"];
const funny = S.flatMap((s) => V.map((v) => `${s} ${v}`));
const dull = ["מישהו יודע אם הסופר פתוח היום", "אני מגיע עוד מעט עם האוטו", "נפגשים ב 20:30 ליד הבית של רון", "מזל טוב יקירה שלי המון אושר ובריאות", "בוקר טוב לכולם ושבת שלום", "להעביר לי בביט 40 שקל על המתנה", "איפה אתם חונים בדרך כלל שם", "מי מגיע מחר לאימון בערב", "כן בסדר גמור נדבר על זה אחר כך", "אני אבדוק ואחזור אליכם עם תשובה", "הכתובת היא הרצל שתים עשרה קומה שלוש"];
let t = Date.UTC(2024, 0, 1), msgs = [], n = 0, f = [...funny];
const add = (from, text, gap = 30, o = {}) => msgs.push({ from, text, kind: "text", at: (t += gap * 1000), hour: 12, ...o });
const other = (p) => pk(P.filter((x) => x !== p));
const files = new Map(), hot = new Set();
for (let i = 0; i < 4000; i++) {
  const p = pk(P);
  if (i % 70 === 0 && f.length) { add(p, f.splice((Math.random() * f.length) | 0, 1)[0], 900); const a = other(p); add(a, "חחחחחח"); add(pk(P.filter((x) => x !== p && x !== a)), "😂😂"); }
  else if (i % 97 === 0) { const name = `p${i}.jpg`; files.set(name, { size: 9e4 }); add(p, i % 3 ? "" : `הכיתוב של ${i}`, 900, { kind: "photo", file: name }); if (i % 2) { hot.add(name); add(other(p), "חחחחח מה זה"); } }
  else if (i === 2001) { add(p, "סבא שלי נפטר הבוקר, הלוויה מחר", 9000); add(other(p), "אני לא מאמינה, הוא תמיד הצחיק את כולם"); }
  else add(p, `${pk(dull)} ${Math.random() < 0.5 ? "" : (i * 7) % 89}`.trim(), pk([40, 90, 400, 5000]));
}
const F = new Set(funny), rate = (l) => l.filter((x) => F.has(x)).length / l.length;
const build = (skip) => buildPools(msgs, P, { files, skip });
const a = build(), cats = ["quote", "fake", "next", "photo", "cap", "pic", "vote", "most"];
console.log("funny share in the chat:", (funny.length / msgs.length).toFixed(2));
const top = a.quote.slice(0, 15).map((q) => q.b[0]);
ok(rate(top) > 0.9, "top 15 quotes are the funny ones: " + rate(top).toFixed(2));
ok(new Set(a.quote.slice(0, 15).map((q) => q.o[q.a])).size >= 4, "and they come from at least 4 people");
{ // the chat shown with the answers
  const every = Object.values(a).flat(), c = every.filter((q) => q.c), raw = new Map(msgs.map((m) => [m.from + m.text, 1]));
  ok(c.length && c.every((q) => q.c.l.length <= 12 && q.c.l.every((x) => x.s || /^(📷|🚫)/.test(x.t) || raw.has(x.n + x.t))), `${c.length} answers show real messages`);
  ok(a.most.every((q) => !q.c || q.c.l.some((x) => x.m && x.n === q.o[q.a])) && a.most.every((q) => !q.st || q.st.l[0][0] === q.o[q.a]), "who is the most: the winner's own message, and first in the numbers");
  const link = [...msgs, ...Array.from({ length: 5 }, (_, i) => ({ from: "רון", text: `תראו את זה עכשיו חברים https://x.co/${i}!!!!!!!!`, kind: "text", hour: 12, at: t + (i + 1) * 1e6 }))];
  ok(!JSON.stringify(buildPools(link, P, { files })).includes("x.co") && JSON.stringify(buildPools(link, P, { files, clean: false })).includes("x.co"), "links are hidden, unless the host allows them");
  let twice = 0; for (let i = 0; i < 20; i++) { const s = new Set(); for (const q of mix(build(), Object.keys(a).filter((k) => a[k].length), 40, 5)) { if ((q.u || []).some((u) => s.has(u))) twice++; for (const v of q.v || []) s.add(v); } }
  ok(!twice, "a message seen in an answer is not asked about later");
  const per = [10, 20, 40].map((n) => { let k = 0; for (let i = 0; i < 30; i++) k += mix(build(), Object.keys(a).filter((x) => a[x].length), n, 5).filter((q) => q.c).length; return `${n}: ${(k / 30).toFixed(1)}`; });
  console.log("answers with a piece of the chat, per game of", per.join(", "));
}
const best = a.photo.slice(0, 8).filter((q) => [...files].some(([k, v]) => v === q.ph1 && hot.has(k))).length;
ok(best >= 7, `photos people laughed at come first: ${best}/8`);
ok(a.cap.length && a.cap[0].ph1 === a.photo[0].ph1, "captions also get the best photos");
const share = (k, f) => rate(a[k].slice(0, 6).flatMap(f));
const fk = share("fake", (q) => q.r);
ok(fk > 0.85, `funny share in the first "real or fake" ${fk.toFixed(2)}`);
{
  const G = ["cap", "fake", "vote", "me", "same", "act", "imp"], every = Object.keys(a).filter((k) => a[k].length);
  for (const n of [10, 20, 40]) { const l = mix(a, every, n, 5), g = l.map((q, i) => (G.includes(q.k) ? i + 1 : 0)).filter(Boolean); ok(l.length === n && g.length >= 1 && g.length <= Math.ceil(n / 4), `${n} questions, not from the chat: ${g.length} (places ${g})`); }
  { const l = mix(a, every.filter((k) => !G.includes(k)), 40, 5); ok(l.length === 40 && l.every((q) => q.a != null), "general categories off: a full game, and every question has one right answer"); }
  ok(a.pic.length >= 5 && a.pic.every((q) => { const m = msgs.find((x) => x.file && files.get(x.file) === q.ph[q.a]); return m.text === q.b[0]; }), `${a.pic.length} "which photo": the text was sent with the photo itself`);
  ok(a.pair.every((q) => msgs.some((m, i) => i && m.text === q.b[1] && msgs[i - 1].text === q.b[0] && `${msgs[i - 1].from}, ואז ${m.from}` === q.o[q.a])), "who wrote to whom: one right after the other, in that order");
  const c = buildPools(msgs, P, { files, customVotes: ["שאלה שלי 1", "שאלה שלי 2"] }), l = mix(c, every, 40, 5);
  ok(l.filter((q) => q.own).length === 2, "the host's own questions are in, beyond that limit");
}
// three games in a row
const skip = new Set(), seen = new Set(); let rep = 0, inside = 0;
for (let g = 1; g <= 3; g++) {
  const l = mix(build(skip), cats, 20), here = l.flatMap((q) => q.u || []);
  inside += here.length - new Set(here).size;
  for (const k of here) { if (seen.has(k)) rep++; seen.add(k); skip.add(hash(k)); }
  ok(l.length === 20, `game ${g} is full, all answers valid: ` + l.every((q) => !q.o || q.a == null || (q.a >= 0 && q.a < q.o.length)));
  if (l.some((q) => q.o && q.a != null && !(q.a >= 0 && q.a < q.o.length))) process.exitCode = 1;
}
ok(!inside, "no message or photo twice in one game"); ok(!rep, "nothing repeats across three games");
const all = new Set(Object.values(build()).flat().flatMap((q) => q.u || []).map(hash));
ok(mix(build(all), ["vote", "me"], 20).length === 20, "when everything was played, old questions come back instead of an empty game");
const big = Array.from({ length: 40 }, () => msgs).flat().map((m, i) => ({ ...m, at: m.at + i })); const t0 = Date.now(); buildPools(big, P, { files }); console.log(big.length, "messages in", Date.now() - t0, "ms");
