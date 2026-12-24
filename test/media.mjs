// What we take from an export, and how files are counted.
import { readFileSync } from "fs";
const { parseChat, buildPools, readExport } = new Function(readFileSync("src/chat.js", "utf8") + ";return {parseChat,buildPools,readExport}")();
const ok = (c, t) => { console.log(c ? "ok  " : "FAIL", t); if (!c) process.exitCode = 1; };
const ios = (who, x) => `[15.12.2026, 11:41:09] ${who}: ‎${x}`, droid = (who, x) => `15.12.2026, 11:42 - ${who}: ${x}`;
const kind = (l) => parseChat(l)[0]?.kind;
for (const [x, k] of [["image omitted", "photo"], ["video omitted", "video"], ["video note omitted", "video"], ["audio omitted", "voice"], ["sticker omitted", "media"], ["GIF omitted", "media"], ["document omitted", "media"],
  ["התמונה הושמטה", "photo"], ["הסרטון הושמט", "video"], ["השמע הושמט", "voice"], ["הסטיקר הושמט", "media"], ["המסמך הושמט", "media"],
  ["<מצורף: 1-PHOTO-1.jpg>", "photo"], ["<מצורף: 1-VIDEO-1.mp4>", "video"], ["<מצורף: 1-GIF-1.mp4>", "media"], ["<מצורף: 1-AUDIO-1.opus>", "voice"], ["<מצורף: 1-STICKER-1.webp>", "media"], ["<מצורף: a.pdf>", "media"]])
  ok(kind(ios("דנה", x)) === k, `iPhone ${x} = ${k}`);
for (const [x, k] of [["<Media omitted>", "unknown"], ["<המדיה לא נכללה>", "unknown"], ["VID-20261215-WA0001.mp4 (הקובץ מצורף)", "video"], ["PTT-20261215-WA0001.opus (file attached)", "voice"], ["STK-20261215-WA0001.webp (file attached)", "media"]])
  ok(kind(droid("דנה", x)) === k, `Android ${x} = ${k}`);

const rep = (f, who, x, n) => Array.from({ length: n }, () => f(who, x));
const P = ["דנה", "יוסי", "רון"];
const most = (lines, p = P, mode = "group") => buildPools(parseChat(lines.join("\n")), p, { mode }).most;
const PH = "מי שולח הכי הרבה תמונות וסרטונים?", VO = "מי מכור להקלטות קוליות?";
const ans = (l, q) => { const x = l.find((y) => y.q === q); return x && x.o[x.a]; };
let l = most([...rep(ios, "דנה", "image omitted", 6), ...rep(ios, "דנה", "video omitted", 6), ...rep(ios, "יוסי", "sticker omitted", 50), ...rep(ios, "רון", "audio omitted", 30)]);
ok(ans(l, PH) === "דנה", "stickers and voice notes don't count as photos");
ok(ans(l, VO) === "רון", "voice notes count without media too");
l = most([...rep(droid, "דנה", "<Media omitted>", 40), ...rep(droid, "יוסי", "<Media omitted>", 5), ...rep(droid, "רון", "היי", 5)]);
ok(!ans(l, PH) && !ans(l, VO), "Android without media: no question about photos or voice notes");
const part = (n) => most([...rep(droid, "דנה", "IMG-1.jpg (file attached)", 20), ...rep(droid, "יוסי", "IMG-2.jpg (file attached)", 5), ...rep(droid, "יוסי", "<Media omitted>", n)]);
ok(!ans(part(15), PH), "Android, part of the files missing: not asked when the missing ones could change the answer");
ok(ans(part(10), PH) === "דנה" && !part(10).find((x) => x.q === PH).f, "asked when they can't, without the partial numbers");
const duo = (x) => most([...rep(droid, "דנה", "IMG-1.jpg (file attached)", 20), ...rep(droid, "יוסי", x, 20)], ["דנה", "יוסי"], "two").filter((y) => y.q.startsWith("כמה תמונות"));
ok(duo("היי").length && !duo("<Media omitted>").length, "two people: how many photos only when all are known");
ok(!buildPools(parseChat(rep(ios, "דנה", "image omitted", 5).join("\n")), P).photo.length, "photos that were left out don't make photo questions");

const file = (name, s) => { const b = new Blob([s]); return { name, size: b.size, slice: (...a) => b.slice(...a), text: () => b.text() }; };
const r = await readExport([file("_chat.txt", droid("דנה", "היי")), ...["a.JPG", "b.png", "c.mp4", "d.opus", "e.webp", "f.pdf"].map((n) => file(n, "xx"))]);
ok([...r.files.keys()].join() === "a.jpg,b.png", "only photos are kept from the files");
