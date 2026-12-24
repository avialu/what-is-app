const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $("#app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const mem = {};
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem("cg:" + k)) || mem[k] || null; } catch { return mem[k] || null; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem("cg:" + k, JSON.stringify(v)); } catch {} },
};
const CATS = [
  // from the chat: the history holds the one right answer
  ["quote", "מי אמר את זה", "ציטוט אמיתי מהצ׳אט"],
  ["pair", "מי אמר למי", "שתי הודעות ברצף. מי כתב כל אחת?"],
  ["most", "מי הכי", "מי חופר, מי הורג שיחות"],
  ["word", "מה המילה", "משלימים מילה חסרה"],
  ["photo", "תמונות", "מי שלח את התמונה?"],
  ["pic", "מה התמונה", "עם איזו תמונה נשלח הכיתוב?"],
  ["next", "מה נכתב אחר כך", "בוחרים את ההמשך האמיתי"],
  // not from the chat: GENERAL in chat.js
  ["cap", "כתבו כיתוב", "הכיתוב המצחיק ביותר מנצח"],
  ["fake", "אמיתי או מזויף", "ממציאים הודעה, תופסים את הזיוף"],
  ["vote", "על הקבוצה", "מי עצלן, מי יודע הכול"],
  ["me", "מי מכיר אותי", "אחד עונה בסוד, כולם מנחשים"],
  ["same", "אותו ראש", "כולם בוחרים בסוד. בחרתם אותו דבר? נקודות"],
  ["act", "את מי אני מחקה", "אחד מחקה, כולם מנחשים"],
  ["imp", "המתחזה", "לאחד יש מילה אחרת. 3 שחקנים ומעלה"],
];
const catsOf = (general) => CATS.map((c) => c[0]).filter((k) => GENERAL.has(k) === general);
// a game for two: other names for some categories, and no categories that need a crowd
const DUO = { most: ["most", "המספרים שלנו", "כמה הודעות, כמה לבבות, כמה התנצלויות"], vote: ["vote", "מי מאיתנו", "בוחרים בסוד ורואים אם אתם מסכימים"], me: ["me", "כמה מכירים אותי", "אחד עונה בסוד, השני מנחש"], same: ["same", "אותו ראש", "שניכם בוחרים בסוד. אותו דבר? נקודות"] };
const CROWD = new Set(["quote", "pair", "photo", "act", "fake", "cap", "imp"]);
const isDuo = (m) => m === "couple" || m === "two";
const cats = (m) => (isDuo(m) ? CATS.filter((c) => !CROWD.has(c[0])).map((c) => DUO[c[0]] || c) : CATS);
const cat = (k, m) => cats(m).find((c) => c[0] === k) || CATS.find((c) => c[0] === k) || [k, ""]; // a room opened before a category was removed
const toast = (t) => { const e = $("#toast"); e.textContent = t; e.className = "on"; clearTimeout(toast.t); toast.t = setTimeout(() => (e.className = ""), 3200); };
// A new screen starts at its heading, so a screen reader reads what changed.
function arrive(e = $("h1:not([aria-hidden]),h2", app)) { if (!e) return; e.tabIndex = -1; e.focus({ preventScroll: true }); }
// A step that can't be undone needs a second tap within a few seconds. True on the second one. An accidental double tap doesn't count.
function sure(b, ask) {
  if (b.dataset.sure) return Date.now() - b.dataset.sure > 400;
  const label = b.textContent;
  b.dataset.sure = Date.now(); b.textContent = ask;
  setTimeout(() => { delete b.dataset.sure; b.textContent = label; }, 4000);
  return false;
}

// face: round profile picture, or the first letter when there is none
const FC = ["#ff9aa8", "#ffd98a", "#86ecc4", "#9ad4ff", "#f5aef2", "#beb6ff"];
const tint = (n) => FC[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % FC.length];
const face = (s, name, cls = "") => { const id = s.faces?.[name]; return id ? `<img class="face ${cls}" src="${img(s, id)}" alt="">` : `<i class="face ${cls}" style="background:${tint(name)}" aria-hidden="true">${esc([...String(name)][0] || "")}</i>`; };
const bg = (u) => { const e = $("#bg"); if (e.dataset.u !== (u || "")) { e.dataset.u = u || ""; e.style.backgroundImage = u ? `url("${u}")` : ""; } };
const asFile = (f) => ({ name: f.name, blob: async () => f });
// a picture that failed to load is tried again a few times
document.addEventListener("load", (e) => { if (e.target.id === "ph") e.target.classList.remove("wait"); }, true); // a photo appears whole, never half loaded
document.addEventListener("error", (e) => { const t = e.target; if (t.tagName !== "IMG" || !t.src.includes("/img/")) return; const n = +(t.dataset.n || 0); if (n > 5) return; t.dataset.n = n + 1; setTimeout(() => { if (t.isConnected) t.src = t.src.replace(/&r=\d+$/, "") + "&r=" + (n + 1); }, 400 * (n + 1)); }, true);

// ---------- home ----------
function home() {
  bg(); R.edit = false; H.again = null; field(CORAL);
  app.innerHTML = `<section class="home"><div class="blobs" aria-hidden="true"><div>${EYES}</div><div>${EYES}</div><div>${EYES}</div></div>
    <h1 dir="ltr">What is app?</h1>
    <p class="lead">צ׳אט הוואטסאפ שלכם הופך למשחק, לקבוצה או לשניים. אחד פותח, כולם משחקים מהטלפון.</p>
    <button class="big" id="new">פותחים משחק</button>
    <form id="jf" class="joinrow"><input id="code" maxlength="6" autocomplete="off" autocapitalize="characters" dir="ltr" placeholder="קוד חדר" aria-label="קוד חדר"><button>כניסה</button></form>
  </section>`;
  $("#new").onclick = () => setup();
  $("#jf").onsubmit = (e) => { e.preventDefault(); const c = $("#code").value.trim().toUpperCase(); if (c.length === 6) go(c); else toast("בקוד יש 6 תווים"); };
  arrives(app);
}

// ---------- host setup ----------
const H = { mode: "group", pair: "couple", chat: null, people: [], cats: new Set(), n: 20, secs: 20, clean: true, banned: "", votes: "", bg: null, pools: null, list: null, again: null, room: null, busy: false, prog: "", lost: false };
// fingerprints of what was already played on this phone, so the next games bring new material
const played = { all: new Set(store.get("played") || []), add(q) { for (const k of [...(q.u || []), ...(q.v || [])]) this.all.add(hash(k)); this.all = new Set([...this.all].slice(-3000)); store.set("played", [...this.all]); } };
// The chat is kept on this phone only, while its room is alive, so a reloaded page can still open another game.
// Its best photos are kept too, already shrunk, a few games ahead.
const keep = {
  db: () => new Promise((z, x) => { const q = indexedDB.open("cg", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onsuccess = () => z(q.result); q.onerror = x; }),
  async do(mode, f) { try { const d = await this.db(); return await new Promise((z, x) => { const t = d.transaction("k", mode), q = f(t.objectStore("k")); t.oncomplete = () => { d.close(); z(q.result); }; t.onerror = t.onabort = x; }); } catch { return null; } },
  save() { const { mode, pair, chat, people, cats, n, secs, clean, banned, votes, room } = H; return this.do("readwrite", (k) => k.put({ mode, pair, room, at: Date.now(), msgs: [...chat.msgs], events: chat.msgs.events || [], title: chat.title, people, cats: [...cats], n, secs, clean, banned, votes, pics: chat.files.size > 0 }, "chat")); },
  drop() { return this.do("readwrite", (k) => k.clear()); },
  async photos() {
    const room = H.room, have = new Set(await this.do("readonly", (k) => k.getAllKeys()) || []);
    const { pics } = await gather();
    let n = 0;
    for (const f of pics.slice(0, 90)) {
      if (H.room !== room || have.size > 200) break;
      const key = "p:" + f.name.toLowerCase();
      if (have.has(key)) continue;
      try { const b = await shrink(f, 800); if (H.room === room) await this.do("readwrite", (k) => k.put({ name: f.name, size: f.size, b }, key)); n++; } catch {}
      await new Promise((r) => setTimeout(r, 30)); // the lobby and the game stay smooth
    }
    if (!H.room) this.drop();
    H.kept = room;
  },
  async load(room) {
    if (H.chat && H.room === room) return;
    const v = await this.do("readonly", (k) => k.get("chat"));
    if (!v) return;
    if (Date.now() - v.at > 13 * 36e5) return this.drop();
    if (v.room !== room || (H.chat && H.room === room)) return;
    const { msgs, events, title, pics, at, cats, ...o } = v;
    const ph = (await this.do("readonly", (k) => k.getAll(IDBKeyRange.bound("p:", "p:\uffff")))) || [];
    msgs.events = events;
    Object.assign(H, o, { cats: new Set(cats), chat: { msgs, title, files: new Map(ph.map((p) => [p.name.toLowerCase(), { name: p.name, size: p.size, blob: async () => p.b }])) }, lost: pics && !ph.length, list: null });
  },
};
function setup(again) {
  H.again = again || null; H.list = null; H.prog = "";
  if (!again) bg(H.bg?.url);
  field(LILAC);
  app.innerHTML = `<section class="setup">
    <h2>${again ? "משחק נוסף" : "משחק חדש"}</h2>${again ? `<p class="lead">כל השחקנים נשארים בחדר. השאלות מתחלפות והניקוד מתאפס.</p>` : ""}<button class="link back" id="back">${again ? "חזרה לתוצאות" : "חזרה למסך הראשי"}</button>
    <div class="card" id="c1"><h3>1. הצ׳אט</h3>
      <p>בוואטסאפ: פותחים את הקבוצה או את הצ׳אט הפרטי, ⋮ או השם למעלה, <b>ייצוא צ׳אט</b>, ושומרים את הקובץ. כדי לשחק עם תמונות, בוחרים <b>כולל מדיה</b>.</p>
      <label class="file"><input type="file" id="f" multiple><span id="fl">בחירת הקובץ</span></label>
      <p class="note">הצ׳אט נקרא בטלפון הזה. לשרת עולות רק השאלות שנבחרו למשחק וההודעות שמוצגות בתשובות, והן נמחקות שעה אחרי סוף המשחק, או אחרי 12 שעות בלי פעילות. הצ׳אט ותמונות למשחקים הבאים נשמרים רק בטלפון הזה, עד שהחדר נמחק.</p>
      <button class="link" id="nochat">לשחק בלי צ׳אט</button></div>
    <div class="card" id="c0" hidden><h3 id="h0"></h3><div class="seg modes" id="mode">${[["couple", "זוג"], ["two", "חברים או משפחה"]].map(([v, t]) => `<button data-v="${v}">${t}</button>`).join("")}</div><p class="note" id="mnote"></p>
      <div class="cover"><img id="gbi" alt="" ${H.bg ? `src="${H.bg.url}"` : "hidden"}><label class="file"><input type="file" id="gbg" accept="image/*"><span id="gbl"></span></label></div>
      <p class="note">התמונה תהיה הרקע של המשחק ותופיע בהזמנה. וואטסאפ לא מייצא אותה עם הצ׳אט, אז בוחרים אותה כאן.</p></div>
    <div class="card" id="c2" hidden><h3 id="h2"></h3><p>מסמנים מי יופיע בשאלות ומתקנים שמות. שני מספרים של אותו אדם? כותבים להם אותו שם.</p><div id="ppl"></div><button class="link" id="addp">+ עוד שם</button></div>
    <div class="card" id="c3" hidden><h3>3. מה משחקים?</h3><div id="cats"></div>
      <div class="rowset"><span>כמה שאלות</span><div class="seg" id="n">${[10, 20, 30, 40].map((x) => `<button data-v="${x}">${x}</button>`).join("")}</div></div><p class="note" id="few" role="status"></p>
      <div class="rowset"><span>שניות לשאלה</span><div class="seg" id="secs">${[12, 20, 30].map((x) => `<button data-v="${x}">${x}</button>`).join("")}</div></div>
      <details><summary>התאמות</summary>
        <label class="check"><input type="checkbox" id="cln" ${H.clean ? "checked" : ""}><span>להסתיר קישורים, מספרי טלפון וסיסמאות</span></label>
        <label>מילים או נושאים שלא יופיעו, מופרדים בפסיק<input id="ban" placeholder="לדוגמה: אקס, עבודה"></label>
        <label><span id="cvl"></span>, אחת בכל שורה<textarea id="cv" rows="3" placeholder="מי הכי יבכה בחתונה?"></textarea></label>
        <button class="link" id="peek">לראות את השאלות מראש (ספוילר למי שמשחק)</button></details>
      <div id="peekbox"></div></div>
    <footer class="boss" id="start" hidden><div id="prog" role="status"></div><button class="big" id="go">${again ? "פותחים משחק נוסף" : "פותחים חדר"}</button></footer></section>`;
  $("#f").onchange = async (e) => {
    const l = [...e.target.files];
    if (!l.length) return;
    $("#fl").textContent = "קורא את הצ׳אט…";
    try {
      const r = await readExport(l);
      const known = new Map(H.people.filter((p) => p.id).map((p) => [p.id, p])), first = !H.chat?.msgs.length;
      H.chat = r; H.lost = false;
      const s = senders(r.msgs);
      H.people = s.slice(0, 60).map((x) => ({ id: x.id, n: x.n, name: /^[+\d\s()-]+$/.test(x.id) ? "" : x.id.slice(0, 30), on: x.n >= 5 && !/^[+\d\s()-]+$/.test(x.id) }));
      if (H.people.filter((p) => p.on).length < 2) H.people.forEach((p) => (p.on = !!p.name));
      H.people = H.people.map((p) => known.get(p.id) ? { ...p, name: known.get(p.id).name, on: known.get(p.id).on } : p); // the same chat again: names already fixed stay
      const ph = r.msgs.filter((m) => m.kind === "photo" && m.file && r.files.has(m.file.toLowerCase())).length;
      $("#fl").textContent = `${fmt(r.msgs.length)} הודעות${ph ? `, ${fmt(ph)} תמונות` : ", בלי תמונות"}`;
      play((t) => roll(t, $("#fl"), 0, 0.9));
      if (first || !H.cats.size) H.cats = new Set(catsOf(false));
      open2();
    } catch (err) {
      $("#fl").textContent = "בחירת הקובץ";
      toast(err.message === "notxt" ? "לא מצאתי בקובץ צ׳אט. צריך את קובץ ה־zip או ה־txt מהייצוא" : err.message === "notchat" ? "הקובץ נפתח, אבל הוא לא נראה כמו ייצוא מוואטסאפ" : "לא הצלחתי לקרוא את הקובץ. נסו לייצא שוב");
    }
  };
  $("#nochat").onclick = () => { H.lost = false; H.chat = { msgs: [], files: new Map(), title: "" }; H.people = Array.from({ length: 4 }, () => ({ id: null, n: 0, name: "", on: true })); H.cats = new Set(catsOf(true)); open2(); };
  $("#addp").onclick = () => { H.people.push({ id: null, n: 0, name: "", on: true }); people(); $$("#ppl input[type=text]").pop().focus(); };
  seg("n"); seg("secs");
  $("#mode").onclick = (e) => { const b = e.target.closest("button"); if (b) { H.pair = b.dataset.v; dirty(); } };
  $("#gbg").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { const b = await shrink(asFile(f), 900); H.bg = { b, url: URL.createObjectURL(b) }; bg(H.bg.url); $("#gbi").src = H.bg.url; $("#gbi").hidden = false; modeText(); } catch { toast("לא הצלחתי לקרוא את התמונה"); } };
  $("#cln").onchange = (e) => { H.clean = e.target.checked; dirty(); };
  $("#ban").onchange = (e) => { H.banned = e.target.value; dirty(); };
  $("#cv").onchange = (e) => { H.votes = e.target.value; dirty(); };
  $("#peek").onclick = peek;
  $("#go").onclick = create;
  $("#back").onclick = () => { if (H.busy) return toast("החדר כבר נפתח, עוד רגע"); if (!again) return home(); R.edit = false; H.again = null; R.key = ""; draw(); };
  arrive(); arrives(app);
  $("#ban").value = H.banned; $("#cv").value = H.votes;
  if (H.chat) { $("#fl").textContent = H.chat.msgs.length ? `${fmt(H.chat.msgs.length)} הודעות. בחירת קובץ אחר` : "בחירת הקובץ"; open2(); }
}
// The file decides: a chat between two is a game for two, anything else is a group. Without a file, the number of names decides.
// What a file can't tell is whether the two are a couple, so only that is asked.
function autoMode() {
  const ev = H.chat.msgs.events || [];
  const duo = H.chat.msgs.length
    ? new Set(H.people.map((p) => p.name || p.id).filter(Boolean)).size === 2 && !ev.some((e) => ["make", "name", "add", "kick"].includes(e.k))
    : memberNames().length === 2;
  H.mode = duo ? H.pair : "group";
}
function modeText() {
  const duo = isDuo(H.mode), n = memberNames().length, file = H.chat.msgs.length;
  const from = file ? "השאלות מהצ׳אט. " : "בלי צ׳אט, השאלות כלליות. ";
  $("#mode").hidden = !duo;
  $$("#mode button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === H.mode));
  $("#h0").textContent = duo ? (file ? "זיהינו צ׳אט של שניים" : "משחק לשניים") : file ? `זיהינו קבוצה. ${n} אנשים במשחק` : "מי משחק?";
  $("#mnote").textContent = H.mode === "couple" ? `${from}כולל שאלות זוגיות.` : duo ? `${from}בלי שאלות רומנטיות.` : !file && n < 2 ? "שני שמות: משחק לשניים. שלושה ומעלה: משחק קבוצתי." : from + (sizeOf(n) === "l" ? "בקבוצה גדולה יש פחות סבבים של אדם אחד." : "");
  $("#h2").textContent = duo ? "2. מי השניים?" : "2. מי בקבוצה?";
  $("#cvl").textContent = `שאלות שלכם ל״${cat("vote", H.mode)[1]}״`;
  $("#gbl").textContent = H.bg ? "החלפת התמונה" : duo ? "בחירת תמונה שלכם" : "בחירת תמונת הקבוצה";
}
function open2() { $("#c0").hidden = $("#c2").hidden = $("#c3").hidden = $("#start").hidden = false; people(); dirty(); $("#c0").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }
function seg(k) { const d = () => $$(`#${k} button`).forEach((b) => b.setAttribute("aria-pressed", +b.dataset.v === H[k])); $(`#${k}`).onclick = (e) => { const b = e.target.closest("button"); if (b) { H[k] = +b.dataset.v; d(); if (k === "n") chosen(); } }; d(); }
function people() {
  $("#ppl").innerHTML = H.people.map((p, i) => `<div class="person"><label><input type="checkbox" data-i="${i}" ${p.on ? "checked" : ""} aria-label="${esc(p.name || p.id || "שם חדש")} במשחק"></label><input type="text" data-i="${i}" maxlength="30" value="${esc(p.name)}" placeholder="${p.id ? `\u2066${esc(p.id)}\u2069` : "שם"}" aria-label="${p.id ? `השם של ${esc(p.id)}` : "שם"}"><small>${p.n ? fmt(p.n) : ""}</small></div>`).join("");
  $("#ppl").onchange = (e) => { const p = H.people[e.target.dataset.i]; if (e.target.type === "checkbox") p.on = e.target.checked; else { p.name = e.target.value.trim(); if (p.name) p.on = true; people(); } dirty(); };
}
const memberNames = () => [...new Set(H.people.filter((p) => p.on && p.name).map((p) => p.name))].slice(0, 40);
// The questions of a long chat take seconds to build on a phone, so a Web Worker (questions.js) does it. Short chats, and phones where
// the worker doesn't start, are done right here.
const LONG_CHAT = 4000;
const helper = {
  w: null, ok: true, chat: null, n: 0, jobs: new Map(),
  fail() { this.ok = false; this.w?.terminate(); this.w = this.chat = null; for (const j of this.jobs.values()) j(null); this.jobs.clear(); },
  // between games the phone gets the memory back
  rest() { if (!this.jobs.size) { this.w?.terminate(); this.w = this.chat = null; } },
  // null when it couldn't
  build(chat, opts) {
    return new Promise((done) => {
      try {
        if (!this.w) {
          this.w = new Worker(QUESTIONS_URL);
          this.w.onerror = () => this.fail();
          this.w.onmessage = ({ data }) => { const j = this.jobs.get(data.id); this.jobs.delete(data.id); j?.(data.failed ? null : data); };
        }
        const id = ++this.n;
        this.jobs.set(id, done);
        // the chat is sent once. Of the files only names and sizes: the pictures stay here
        this.w.postMessage({ id, opts, ...(this.chat === chat ? {} : { chat: { msgs: [...chat.msgs], files: new Map([...chat.files].map(([k, f]) => [k, { name: f.name, size: f.size }])) } }) });
        this.chat = chat;
      } catch { this.fail(); done(null); }
    });
  },
};
// the questions for what is chosen now: at once for a short chat, a promise for a long one
function gather() {
  const { chat } = H, opts = {
    names: new Map(H.people.filter((p) => p.id).map((p) => [p.id, p.name || p.id])), members: memberNames(), mode: H.mode, skip: new Set(played.all), clean: H.clean,
    banned: H.banned.split(/[,\n]/).map((s) => s.trim()).filter((s) => s.length > 1), customVotes: H.votes.split("\n").map((s) => s.trim()).filter(Boolean),
  };
  const here = () => makePools(chat.msgs, chat.files, opts);
  if (chat.msgs.length < LONG_CHAT || !helper.ok) return here();
  return helper.build(chat, opts).then((r) => {
    if (!r) return here();
    const file = (f) => chat.files.get(f.name.toLowerCase());
    for (const l of Object.values(r.pools)) for (const q of l) { if (q.ph1) q.ph1 = file(q.ph1); if (q.ph) q.ph = q.ph.map(file); }
    return Object.defineProperty(r.pools, "pics", { value: r.pics.map(file) });
  });
}
let later = 0, work = null; // waiting for the tapping to stop, and the build that is running
function rebuild() {
  H.list = null;
  const r = gather();
  if (!(r instanceof Promise)) { work = null; H.pools = r; return; }
  const mine = (work = r.then((pools) => { if (work === mine) { work = null; H.pools = pools; H.list = null; } })); // a newer build makes this one stale
}
// until the questions match what is chosen
async function settle() { while (later || work) { if (later) refresh(); await work; } }
function dirty() {
  autoMode();
  modeText();
  clearTimeout(later);
  if (H.chat.msgs.length < LONG_CHAT) return refresh();
  later = setTimeout(refresh, 200);
  $("#few").textContent = "מעדכן את השאלות…";
}
function refresh() {
  clearTimeout(later); later = 0;
  if (!$("#cats")) return; // left the setup screen in the meantime
  rebuild();
  const job = work;
  if (job) job.then(() => { if (!work && !later && $("#cats")) offer(); }); else offer();
}
// the categories, and how many questions there are
function offer() {
  const tile = ([k, t, d]) => {
    const c = H.pools[k].length;
    const why = c ? d : k === "photo" || k === "cap" ? "צריך ייצוא כולל מדיה" : k === "pic" ? "צריך ייצוא כולל מדיה, עם תמונות שנשלחו עם כיתוב" : k === "act" ? "צריך לפחות 3 שמות" : "אין מספיק חומר בצ׳אט";
    return `<button data-k="${k}" ${c ? "" : "disabled"}>${icon(k)}<b>${t}</b><small>${why}</small></button>`;
  };
  const part = (general, t, d) => `<div class="part"><div><h4>${icon(general ? "dice" : "quote")} ${t}</h4><p class="note">${d}</p></div><button class="btn alt" data-all="${general}"></button></div><div class="cats">${cats(H.mode).filter((c) => GENERAL.has(c[0]) === general).map(tile).join("")}</div>`;
  $("#cats").innerHTML = (H.chat.msgs.length ? part(false, "מבוסס צ׳אט", "התשובה נמצאת בהיסטוריה של הצ׳אט") : "") + part(true, "בלי קשר לצ׳אט", H.chat.msgs.length ? "ממציאים, מצביעים ומנחשים. עד רבע מהשאלות" : "ממציאים, מצביעים ומנחשים");
  $("#cats").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.all) { const l = ready(b.dataset.all === "true"), on = !l.every((k) => H.cats.has(k)); for (const k of l) on ? H.cats.add(k) : H.cats.delete(k); }
    else H.cats.has(b.dataset.k) ? H.cats.delete(b.dataset.k) : H.cats.add(b.dataset.k);
    chosen();
  };
  chosen();
}
const ready = (general) => cats(H.mode).map((c) => c[0]).filter((k) => GENERAL.has(k) === general && H.pools[k].length); // categories that have questions
// after any change of what is played: marks the categories, and tells when there isn't enough for the length that was asked
function chosen() {
  H.list = null; $("#peekbox").innerHTML = "";
  $$("#cats [data-k]").forEach((b) => b.setAttribute("aria-pressed", !b.disabled && H.cats.has(b.dataset.k)));
  $$("#cats [data-all]").forEach((b) => { const l = ready(b.dataset.all === "true"); b.hidden = !l.length; b.textContent = l.every((k) => H.cats.has(k)) ? "לכבות הכול" : "להדליק הכול"; });
  if (later || work) return; // the count comes with the new questions
  const n = choose().length, more = ready(true).some((k) => !H.cats.has(k));
  $("#few").textContent = n >= H.n ? "" : !n ? "לא נבחרו משחקונים" : `יש חומר ל־${n} שאלות, אז המשחק יהיה קצר יותר.${more ? " אפשר להדליק גם משחקונים בלי קשר לצ׳אט" : ""}`;
}
// what the game is made of: the chosen categories, and the host's own questions even when their category is off
function picked() {
  const p = {};
  for (const [k] of cats(H.mode)) { const l = H.cats.has(k) ? H.pools[k] : H.pools[k].filter((q) => q.own); if (l.length) p[k] = l; }
  return p;
}
function choose() { if (!H.list) { const p = picked(); H.list = mix(p, Object.keys(p), H.n, memberNames().length); } return H.list; }
// a few extra questions without pictures: the server uses them in place of ones that don't fit whoever is really in the room
function spares() {
  const used = new Set(H.list.flatMap((q) => [...(q.u || []), ...(q.v || [])])), asked = new Set(H.list.flatMap((q) => q.u || [])), p = {};
  const from = picked(), ks = Object.keys(from).filter((k) => !["photo", "pic", "cap", "imp", "act"].includes(k));
  for (const k of ks) p[k] = from[k].filter((q) => !H.list.includes(q) && !H.out?.has(q) && !(q.u || []).some((x) => used.has(x)) && !(q.v || []).some((x) => asked.has(x)));
  return mix(p, ks, 12, memberNames().length).map(({ u, v, old, own, ...o }) => o);
}
async function peek() {
  await settle();
  const box = $("#peekbox");
  if (!box) return;
  const l = choose();
  const item = (q, i) => `<div class="pk" data-i="${i}"><div><small>${cat(q.k, H.mode)[1]}</small><b>${esc(q.q)}</b>${(q.b || q.r || []).map((t) => `<p>${esc(t)}</p>`).join("")}<span class="pks"></span></div><button aria-label="החלפת השאלה">↻</button></div>`;
  const pics = async (q, i) => { for (const f of q.ph || (q.ph1 ? [q.ph1] : [])) try { const b = await shrink(f, 160); const im = new Image(); im.src = URL.createObjectURL(b); $(`.pk[data-i="${i}"] .pks`, box)?.append(im); } catch {} };
  box.innerHTML = `<p class="note">לחיצה על ↻ מחליפה שאלה באחרת מאותה קטגוריה.</p>` + l.map(item).join("");
  box.onclick = (e) => {
    if (e.target.tagName !== "BUTTON") return;
    const d = e.target.closest(".pk"), i = +d.dataset.i, q = l[i], at = H.list.indexOf(q);
    (H.out ||= new Set()).add(q);
    const taken = new Set(H.list.flatMap((x) => [...(x.u || []), ...(x.v || [])])), asked = new Set(H.list.flatMap((x) => x.u || []));
    const free = (picked()[q.k] || []).filter((x) => !H.list.includes(x) && !H.out.has(x) && !(x.u || []).some((k) => taken.has(k)) && !(x.v || []).some((k) => asked.has(k)));
    const x = free.find((y) => !y.old) || free[0];
    played.add(q);
    if (!x) { H.list = H.list.filter((y) => y !== q); d.remove(); return toast("אין עוד שאלות בקטגוריה הזו, אז השאלה הוסרה"); }
    H.list = H.list.map((y, j) => (j === at ? x : y)); l[i] = x;
    d.outerHTML = item(x, i); pics(x, i);
  };
  for (const [i, q] of l.entries()) if (l[i] === q) await pics(q, i);
}
async function create() {
  const wrong = () => { const n = memberNames().length; return n < 2 ? "צריך לפחות שני שמות" : isDuo(H.mode) && n !== 2 ? "במשחק לשניים מסמנים בדיוק שני שמות" : ""; };
  if (wrong()) return toast(wrong());
  if (H.busy) return;
  const again = H.again, prog = (t) => { H.prog = t; if ($("#prog")) $("#prog").textContent = t; };
  const free = () => { H.busy = false; prog(""); if ($("#go")) $("#go").disabled = false; };
  H.busy = true;
  if ($("#go")) $("#go").disabled = true;
  if (later || work) prog("מכין שאלות…");
  try {
    await settle();
    const members = memberNames(), list = choose(), spare = spares(); // changes from here on are for the next game
    if (wrong() || !list.length) { free(); return toast(wrong() || "בחרו לפחות קטגוריה אחת"); }
    const images = [], out = [];
    let k = 0;
    const add = async (f, max) => { const b = await shrink(f, max); if (!b || b.size > 390000) throw 0; images.push(b); return images.length - 1; };
    for (const q of list) {
      prog(`מכין שאלות ${++k}/${list.length}`);
      const { ph, ph1, u, v, old, own, ...o } = q;
      try { // a broken photo drops its question, not the game
        if (images.length > 150 && (ph || ph1)) continue;
        if (ph1) o.img = await add(ph1, 800);
        if (ph) { o.oi = []; for (const f of ph) o.oi.push(await add(f, 480)); }
        out.push(o);
      } catch {}
    }
    const game = again ? again.game + 1 : 0;
    const body = JSON.stringify({ mode: H.mode, title: isDuo(H.mode) ? members.join(/^[א-ת]/.test(members[1]) ? " ו" : " ו־") : H.chat.title, members, questions: out, spare, secs: H.secs, game });
    const r = again ? null : await fetch("/api/room", { method: "POST", body });
    const j = again ? { code: again.code, hostKey: store.get(again.code)?.hostKey } : await r.json();
    if (r?.status === 429) { free(); return toast("נפתחו כבר 10 חדרים בשעה האחרונה מהרשת הזו. נסו שוב מאוחר יותר"); }
    if (r && !r.ok) throw new Error(j.error);
    let done = 0;
    const todo = images.map((b, i) => [i, b]);
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let x; (x = todo.shift());) {
        for (let t = 0; ; t++) {
          try { const u = await fetch(`/api/room/${j.code}/img/${x[0]}`, { method: "PUT", headers: { "x-host": j.hostKey, "x-game": game }, body: x[1] }); if (u.ok) break; throw 0; } catch { if (t > 3) throw new Error("img"); await new Promise((r) => setTimeout(r, 600 * (t + 1))); }
        }
        prog(`מעלה תמונות ${++done}/${images.length}`);
      }
    }));
    if (again) {
      R.edit = false; R.key = "";
      for (let t = 0; ; t++) { // 409 on a retry means the first try did get through
        try { const a = await fetch(`/api/room/${j.code}/again`, { method: "POST", headers: { "x-host": j.hostKey }, body }); if (a.ok || (t && a.status === 409)) break; throw 0; }
        catch { if (t > 3) { R.edit = !!$(".setup"); throw new Error("again"); } await new Promise((r) => setTimeout(r, 600 * (t + 1))); }
      }
    }
    if (H.bg && H.bg.at !== j.code) { await fetch(`/api/room/${j.code}/face`, { method: "PUT", headers: { "x-host": j.hostKey, "x-bg": "1" }, body: H.bg.b }).catch(() => {}); H.bg.at = j.code; }
    list.forEach((q) => played.add(q));
    H.room = j.code; H.list = null; H.out = null; H.again = null;
    free();
    (async () => { if (!again) await keep.drop(); await keep.save(); await keep.photos(); helper.rest(); })();
    if (again) return R.s && draw();
    store.set(j.code, { hostKey: j.hostKey });
    go(j.code);
  } catch { free(); toast(again ? "פתיחת המשחק נכשלה. בדקו את החיבור ונסו שוב" : "פתיחת החדר נכשלה. בדקו את החיבור ונסו שוב"); }
}

// ---------- room ----------
const R = { edit: false, fresh: false, here: null, code: null, ws: null, s: null, key: "", off: 0, pend: null, tries: 0, info: null };
async function go(code) {
  code = code.toUpperCase();
  history.replaceState(null, "", "/r/" + code);
  R.code = code; R.s = null; R.key = "";
  const visit = (R.visit = {}), left = () => R.visit !== visit; // went back to the home screen in the meantime
  app.innerHTML = `<section class="join"><div class="busy">${EYES}</div><p class="wait" id="in" role="status">נכנסים…</p><button class="link" id="home">חזרה למסך הראשי</button></section>`;
  $("#home").onclick = leave;
  field(AQUA);
  for (let t = 0; ; t++) {
    try {
      const r = await fetch(`/api/room/${code}/info`);
      if (left()) return;
      if (r.status === 404) { history.replaceState(null, "", "/"); home(); return toast("החדר לא קיים או שכבר נסגר"); }
      if (r.ok) { R.info = await r.json(); break; }
    } catch {}
    if (left()) return;
    if (t) $("#in").textContent = "אין חיבור לחדר. מנסים שוב…";
    await new Promise((r) => setTimeout(r, Math.min(5000, 800 * (t + 1))));
    if (left()) return;
  }
  bg(R.info.bg ? img(R.info, R.info.bg) : "");
  const me = store.get(code);
  if (me?.hostKey) await keep.load(code);
  if (left()) return;
  if (me?.token) connect({}); else joinForm();
}
// Back to the home screen: in the home-screen app there is no browser button for it.
function leave() {
  if (H.busy) return toast("המשחק הבא כבר נפתח, עוד רגע");
  exit();
}
// Forgets the room, so that nothing reconnects to it later from another screen.
function exit() {
  const ws = R.ws;
  R.stop = true; R.here = R.ws = R.s = R.code = R.pend = R.visit = null; R.key = "";
  if (ws) { ws.onclose = ws.onmessage = null; ws.close(); }
  net(true); R.lock?.release?.().catch(() => {}); R.lock = null;
  history.replaceState(null, "", "/");
  home(); arrive();
}
function joinForm(msg) {
  R.key = "join"; R.s = null; R.edit = false;
  app.innerHTML = `<section class="join">${crest(R.info)}<h2>${esc(R.info.title)}</h2><p class="lead">מי אתם?</p>
    <div class="chips">${R.info.members.map((m) => `<button data-m="${esc(m)}">${face(R.info, m)}${esc(m)}</button>`).join("")}</div>
    <form id="nf" class="joinrow"><input id="nm" maxlength="20" placeholder="או שם אחר" aria-label="שם"><button>כניסה</button></form><button class="link" id="home">חזרה למסך הראשי</button></section>`;
  arrive(); field(AQUA); arrives(app);
  $("#home").onclick = leave;
  if (msg) toast(msg);
  $(".chips").onclick = (e) => { const m = e.target.closest("[data-m]")?.dataset.m; if (m) connect({ name: m, member: m }); };
  $("#nf").onsubmit = (e) => { e.preventDefault(); const n = $("#nm").value.trim(); n ? connect({ name: n }) : toast("צריך שם כדי להיכנס"); };
}
function connect(who) {
  R.who = who || R.who || {};
  R.stop = false;
  const old = R.ws;
  R.ws = null;
  if (old) { old.onclose = old.onmessage = null; try { old.close(); } catch {} }
  const ws = (R.ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/room/${R.code}/ws`));
  ws.onopen = () => { R.heard = Date.now(); const me = store.get(R.code) || {}; ws.send(JSON.stringify({ t: "join", token: me.token, hostKey: me.hostKey, ...R.who })); };
  ws.onmessage = (e) => {
    R.heard = Date.now();
    if (e.data === "pong") return;
    const m = JSON.parse(e.data);
    if (m.t === "you") { store.set(R.code, { ...(store.get(R.code) || {}), token: m.token }); R.tries = 0; net(true); lock(); }
    else if (m.t === "needjoin") joinForm(m.msg);
    else if (m.t === "note") toast(m.msg);
    else if (m.t === "err") { joinForm(m.msg); }
    else if (m.t === "state") { R.off = m.now - Date.now(); R.s = m; if (m.members) R.info.members = m.members; resend(); preload(m); bg(m.bg ? img(m, m.bg) : ""); draw(); }
  };
  ws.onclose = (e) => {
    if (R.ws !== ws) return;
    R.ws = null;
    if (e.code === 4004 && H.room === R.code) { keep.drop(); H.room = null; }
    if (e.code === 4004 && R.s?.phase === "end" && e.reason !== "closed") { R.stop = true; net(true); if (R.edit) { R.edit = false; R.key = ""; draw(); } $$("#wipe,#go,#edit").forEach((x) => x.remove()); return toast("החדר נמחק. התוצאות נשארות כאן עד שתצאו"); }
    if (e.code === 4004) { exit(); return toast("החדר נסגר"); }
    if (e.code === 4001) { R.stop = true; store.set(R.code, {}); joinForm("יצאתם מהחדר"); return; }
    if (e.code === 4002) { R.stop = true; R.key = ""; app.innerHTML = `<section class="join"><h2>המשחק פתוח בחלון אחר</h2><button class="big" id="bk">להמשיך כאן</button></section>`; $("#bk").onclick = () => connect({}); return; }
    if (R.key === "join" && !store.get(R.code)?.token && !R.who.name) return;
    net(false);
    setTimeout(() => !R.ws && !R.stop && connect(), Math.min(5000, 300 * 2 ** R.tries++) + Math.random() * 300);
  };
}
// the next question's pictures are fetched while everyone is still looking at the previous answer
const kept = new Map();
function preload(s) { for (const n of s.pre || []) { const u = img(s, n); if (kept.has(u)) continue; const i = new Image(); i.onerror = () => kept.delete(u); i.src = u; kept.set(u, i); if (kept.size > 14) kept.delete(kept.keys().next().value); } }
const send = (o) => { if (R.ws?.readyState === 1) { R.ws.send(JSON.stringify(o)); return true; } return false; };
const net = (ok) => ($("#net").hidden = ok);
setInterval(() => { if (R.ws?.readyState !== 1) return; if (Date.now() - R.heard > 25000) return connect(); R.ws.send("ping"); }, 10000);
const wake = () => { if (document.visibilityState !== "visible" || !R.code || R.stop) return; lock(); if (R.s && (R.ws?.readyState !== 1 || Date.now() - R.heard > 12000)) connect(); };
document.addEventListener("visibilitychange", wake);
addEventListener("online", wake);
async function lock() { try { if (!R.lock || R.lock.released) R.lock = await navigator.wakeLock.request("screen"); } catch {} }
// an answer tapped while the connection was down is sent again once it's back
function resend() { const p = R.pend; if (!p) return; if (R.s.i !== p.i || R.s.phase !== "ask" || R.s.mine != null) R.pend = null; else if (p.ws !== R.ws) { p.ws = R.ws; send({ t: "answer", i: p.i, a: p.a }); } }

const bubble = (t, side = "", cls = "", eyes = "") => `<div class="bub ${side} ${cls}" dir="auto">${eyes}${esc(t)}</div>`;
const rank = (s) => [...s.players].sort((a, b) => b.score - a.score);
const img = (s, n) => `/api/room/${s.code}/img/${n}?k=${s.imgKey}`;

function draw() {
  const s = R.s;
  if (R.edit && s.phase === "end") return; // the host is choosing questions for the next game
  R.edit = false;
  const boss = s.me === s.hostId || !s.hostOn;
  const key = [s.phase, s.i, s.sent ? 1 : 0, s.phase === "lobby" || s.phase === "end" || s.phase === "reveal" ? JSON.stringify([boss, s.players, s.faces, s.bg]) : ""].join("|");
  if (key !== R.key) {
    const fresh = R.key.split("|").slice(0, 2).join() !== key.split("|").slice(0, 2).join();
    const at = fresh ? null : focused();
    R.key = key; settled(); field(fieldOf(s));
    if (!timed(s)) level(1);
    R.fresh = fresh; // things move into place on a new screen, not on every redraw
    ({ lobby, write, all, ask, reveal, end })[s.phase](s, boss);
    if (at) $(at)?.focus({ preventScroll: true });
    if (fresh) { scrollTo(0, 0); arrive($(".say") || undefined); if (s.phase === "ask" || s.phase === "all" || (s.phase === "write" && s.actor === s.me)) navigator.vibrate?.(40); }
    if (fresh && s.phase === "reveal") answers(app, s.players.find((p) => p.id === s.me).last); else if (fresh && s.phase !== "end") arrives(app);
  } else if (boss !== R.boss) { // the host dropped or came back: only the controls change, so whoever is typing keeps the keyboard
    $(".boss")?.remove();
    app.insertAdjacentHTML("beforeend", bossBar(s, boss));
    wire(s);
  }
  R.boss = boss;
  if (s.phase === "ask" || s.phase === "all") patch(s);
}
// the focused element, as a selector that finds it again after a redraw
function focused() {
  const e = document.activeElement, [k, v] = Object.entries(e?.dataset || {})[0] || [];
  return !e || !app.contains(e) ? null : e.id ? "#" + e.id : k ? `[data-${k}="${v}"]` : null;
}
const timed = (s) => ["ask", "write", "all"].includes(s.phase);
function top(s) {
  const c = cat(s.q.k, s.mode);
  return `<header class="top"><span>${s.i + 1}/${s.n}</span><b>${icon(s.q.k)} ${c[1]}</b><span id="clock"></span></header>`;
}
function bossBar(s, boss) {
  if (!boss) return "";
  return `<footer class="boss">${s.phase === "reveal" ? `<button class="big" data-a="next">${s.i + 1 >= s.n ? "לתוצאות" : "הלאה"}</button>` : `<button class="link" data-a="skip">דילוג על השאלה</button>`}${s.me === s.hostId ? `<button class="link" data-a="finish">סיום המשחק</button>` : ""}</footer>`;
}
function wire(s) { $$("[data-a]").forEach((b) => (b.onclick = () => { if (b.dataset.a === "finish" && !sure(b, "בטוח? לחיצה נוספת מסיימת")) return; send({ t: b.dataset.a, i: s.i }) || toast("אין חיבור כרגע. מתחבר שוב"); })); }

const won = (l) => (l?.length ? l.join(" ו") : "אף אחד");
const lastWon = (s) => won(s.past[s.past.length - 1]);
const cups = (p) => (p.wins ? ` <small class="cup">${icon("cup", "ניצחונות")}${p.wins}</small>` : "");
const crest = (s) => (s.bg ? `<img class="crest" src="${img(s, s.bg)}" alt="">` : "");
function lobby(s, boss) {
  const link = `${location.origin}/r/${s.code}`;
  app.innerHTML = `<section class="lobby">${crest(s)}<h2>${esc(s.title)}</h2>${s.past?.length ? `<p class="lead">משחק ${s.game + 1}. המנצח הקודם: <b>${esc(lastWon(s))}</b></p>` : ""}
    <div class="codebox"><small>קוד החדר</small><strong dir="ltr">${[...s.code].map((x) => `<span>${x}</span>`).join("")}</strong></div>
    <div class="two"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(link)}">שליחה בוואטסאפ</a><button class="btn alt" id="cp">העתקת קישור</button></div>
    <p class="catline">${s.n} שאלות</p>
    <h3 id="inside">בפנים: ${s.players.length}</h3>
    <div class="chips">${s.players.map((p) => `<span data-p="${p.id}" class="${p.on ? "" : "off"}">${face(s, p.key)}${esc(p.name)}${p.id === s.hostId ? icon("crown", "מארח") : ""}${cups(p)}${s.me === s.hostId && p.id !== s.me ? ` <button data-kick="${p.id}" aria-label="הוצאת ${esc(p.name)}">✕</button>` : ""}</span>`).join("")}</div>
    <label class="file mine"><input type="file" id="mf" accept="image/*"><span>${s.faces?.[s.players.find((p) => p.id === s.me).key] ? "החלפת תמונת הפרופיל שלי" : "הוספת תמונת פרופיל או סלפי"}</span></label>
    ${boss ? "" : `<p class="wait">מחכים למארח שיתחיל</p>`}
    <button class="link" id="${s.me === s.hostId ? "wipe" : "home"}">${s.me === s.hostId ? "לבטל את המשחק ולמחוק את החדר" : "יציאה מהחדר"}</button>
    ${boss ? `<footer class="boss"><button class="big" data-a="next">מתחילים</button></footer>` : ""}</section>`;
  // whoever just came in jumps in
  const here = $$(".chips [data-p]"), joined = here.filter((e) => R.here && !R.here.has(e.dataset.p));
  R.here = new Set(here.map((e) => e.dataset.p));
  if (!R.fresh && joined.length) play((t) => pop(t, [...joined, $("#inside")]));
  if ($("#home")) $("#home").onclick = () => { if (send({ t: "leave" })) store.set(s.code, {}); leave(); };
  wipe();
  $("#mf").onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { const b = await shrink(asFile(f), 220, true); const r = await fetch(`/api/room/${s.code}/face`, { method: "PUT", headers: { "x-player": store.get(s.code).token }, body: b }); if (!r.ok) throw 0; } catch { toast("התמונה לא עלתה. נסו שוב"); }
  };
  $("#cp").onclick = async () => { try { await navigator.clipboard.writeText(link); toast("הקישור הועתק"); } catch { toast(link); } };
  $$("[data-kick]").forEach((b) => (b.onclick = () => send({ t: "kick", id: b.dataset.kick })));
  wire(s);
}
function write(s, boss) {
  const a = s.players.find((p) => p.id === s.actor);
  const k = s.q.k, down = () => toast("אין חיבור כרגע. מתחבר שוב");
  if (s.actor === s.me && k === "me") {
    app.innerHTML = `${top(s)}<section class="q"><p class="lead">רק אתם רואים את זה. ענו בכנות, ${isDuo(s.mode) ? "והצד השני ינחש" : "והשאר ינחשו"} מה בחרתם</p><h2>${esc(s.q.q)}</h2><div class="opts">${s.opts.map((o, i) => `<button data-o="${i}">${esc(o)}</button>`).join("")}</div></section>${bossBar(s, boss)}`;
    $(".opts").onclick = (e) => { const b = e.target.closest("button"); if (b) send({ t: "act", a: +b.dataset.o }) || down(); };
  } else if (s.actor === s.me && k === "fake") {
    app.innerHTML = `${top(s)}<section class="q"><p class="lead">רק אתם רואים את זה. המציאו הודעה של</p><h1 class="secret">${face(s, s.target, "xl")}${esc(s.target)}</h1>
      <p>היא תופיע ליד שלוש הודעות אמיתיות. כל מי שלא יזהה את הזיוף שווה לכם 250 נקודות.</p>
      <textarea id="act" rows="3" maxlength="170" placeholder="הודעה שנראית אמיתית"></textarea><button class="big" id="sa">שולחים את הזיוף</button></section>${bossBar(s, boss)}`;
    $("#sa").onclick = () => { const text = $("#act").value.trim(); if (text.length < 2) return toast("צריך לכתוב הודעה"); send({ t: "act", text }) || down(); };
  } else if (s.actor === s.me) {
    app.innerHTML = `${top(s)}<section class="q"><p class="lead">רק אתם רואים את זה. מחקים את</p><h1 class="secret">${face(s, s.target, "xl")}${esc(s.target)}</h1>
      <p>כתבו הודעה שהוא או היא היו שולחים, או חקו בקול מול כולם.</p>
      <textarea id="act" rows="3" maxlength="200" placeholder="הודעה בסגנון שלו או שלה"></textarea>
      <button class="big" id="sa">שולחים לניחוש</button></section>${bossBar(s, boss)}`;
    $("#sa").onclick = () => send({ t: "act", text: $("#act").value }) || toast("אין חיבור כרגע. מתחבר שוב");
  } else {
    const [h, p] = { act: ["חיקוי בהכנה אצל", "עוד רגע תנחשו את מי מחקים"], fake: ["זיוף בהכנה אצל", "עוד רגע תחפשו את ההודעה המזויפת"], me: ["תשובה סודית אצל", "עוד רגע תנחשו מה נבחר"] }[k];
    app.innerHTML = `${top(s)}<section class="q"><div class="busy">${EYES}</div><h2>${h} ${esc(a?.name)}</h2><p class="lead">${p}</p></section>${bossBar(s, boss)}`;
  }
  wire(s);
}
// everyone writes at once: a caption, or a clue for the imposter round
function all(s, boss) {
  const imp = s.q.k === "imp";
  const head = imp ? `<p class="lead">המילה שלכם. לאחד מכם יש מילה קצת אחרת, ואולי זה אתם</p><h1 class="secret">${esc(s.word)}</h1>` : `<h2>${esc(s.q.q)}</h2><div class="photo"><img src="${img(s, s.q.img)}" alt="תמונה מהקבוצה"></div>`;
  app.innerHTML = `${top(s)}<section class="q">${head}${s.sent ? `${bubble(s.sent, "me")}<p class="lead">נשלח. מחכים לשאר</p>` : imp ? `<p>כתבו רמז של מילה אחת, בלי לחשוף יותר מדי.</p><input id="act" maxlength="24" placeholder="רמז" aria-label="רמז"><button class="big" id="sa">שולחים רמז</button>` : `<textarea id="act" rows="2" maxlength="140" placeholder="הכיתוב שלכם"></textarea><button class="big" id="sa">שולחים כיתוב</button>`}
    <p class="count" id="cnt"></p></section>${bossBar(s, boss)}`;
  if ($("#sa")) $("#sa").onclick = () => { const text = $("#act").value.trim(); if (!text) return toast("צריך לכתוב משהו"); send({ t: "text", i: s.i, text }) || toast("אין חיבור כרגע. מתחבר שוב"); };
  wire(s);
}
function prompt_(s) {
  const q = s.q;
  let b = "";
  if (q.k === "act") b = s.actText ? bubble(s.actText, "", "", EYES) : `<p class="lead">החיקוי בקול, עכשיו!</p>`;
  else if (q.k === "pair") b = bubble(q.b[0], "", "dim", EYES) + bubble(q.b[1], "me");
  else if (q.b && !(s.phase === "reveal" && s.result.c && (q.k === "quote" || q.k === "photo"))) b = q.b.map((t, i) => bubble(t, "", q.q.startsWith("מי כתב הכי הרבה") ? "huge" : "", i ? "" : EYES)).join("");
  if (q.img != null) b = `<div class="photo"><img id="ph" class="${s.phase === "ask" ? "wait" : ""}" src="${img(s, q.img)}" alt="תמונה מהקבוצה"></div>` + b;
  if (q.k === "imp" && s.word) b = `<p class="lead">המילה שלכם: <b>${esc(s.word)}</b></p>`;
  if (q.k === "me") return `<p class="lead">התשובה הסודית של ${esc(s.players.find((p) => p.id === s.actor)?.name)}</p><h2>${esc(q.q)}</h2>`;
  return `<h2>${esc(q.k === "cap" ? "איזה כיתוב הכי מצחיק?" : q.q)}</h2>${b}`;
}
const LONG = new Set(["next", "fake", "cap"]);
const keyOf = (s, o, i) => s.optKeys?.[i] || o;
const who = (s) => s.q.k === "imp" || s.q.k !== "pair" && s.q.k !== "same" && !LONG.has(s.q.k) && s.q.k !== "me" && s.q.k !== "pic" && s.opts.every((o) => R.info.members.includes(o)); // options are people
function ask(s, boss) {
  const actor = s.actor === s.me;
  const pics = s.q.oi;
  const n = s.opts.length, short = n > 3 && s.opts.every((o) => o.length < 9) && !s.subs;
  app.innerHTML = `${top(s)}<section class="q">${prompt_(s)}
    ${actor ? `<p class="lead">${isDuo(s.mode) ? "עכשיו הצד השני מנחש" : "עכשיו כולם מנחשים"}. ${s.q.k === "fake" ? "כל מי שלא מזהה את הזיוף" : "כל ניחוש נכון"} שווה לכם 250 נקודות</p>` : `<div class="opts ${pics ? "pics" : (n > 6 || short) && !LONG.has(s.q.k) ? "many" : ""} ${who(s) ? "who" : ""} ${LONG.has(s.q.k) ? "long" : ""}">${s.opts.map((o, i) => `<button data-o="${i}">${pics ? `<img src="${img(s, pics[i])}" alt="תמונה ${i + 1}">` : (who(s) ? face(s, keyOf(s, o, i)) : "") + `<span dir="auto">${esc(o)}${s.subs?.[i] ? `<small>${esc(s.subs[i])}</small>` : ""}</span>`}</button>`).join("")}</div>`}
    <p class="count" id="cnt"></p></section>${bossBar(s, boss)}`;
  const o = $(".opts");
  if (o) o.onclick = (e) => {
    const b = e.target.closest("button");
    if (b && +b.dataset.o === s.own) return toast(s.q.k === "cap" ? "אי אפשר להצביע לעצמכם" : "אי אפשר לבחור בעצמכם");
    if (!b || R.s.mine != null || R.pend?.i === s.i) return;
    R.pend = { i: s.i, a: +b.dataset.o, ws: R.ws };
    if (!send({ t: "answer", i: s.i, a: R.pend.a })) R.pend.ws = null;
    patch(R.s);
    const o = b.getBoundingClientRect(); look(o.left + o.width / 2, o.top + o.height / 2);
  };
  wire(s);
}
function patch(s) {
  const mine = s.mine ?? (R.pend?.i === s.i ? R.pend.a : null);
  $$(".opts button").forEach((b) => { b.disabled = mine != null; b.classList.toggle("sel", +b.dataset.o === mine); b.classList.toggle("own", +b.dataset.o === s.own); });
  const p = s.players.filter((x) => x.on && x.id !== s.actor);
  const c = $("#cnt");
  if (!c) return;
  // a drop for each player, filled when they are done. It doesn't say who
  const done = p.filter((x) => x.done).length;
  if ($$("i", c).length !== p.length) c.innerHTML = `<span></span><span class="drops" aria-hidden="true">${"<i></i>".repeat(p.length)}</span>`;
  c.firstChild.textContent = `${s.phase === "all" ? "כתבו" : "ענו"} ${done} מתוך ${p.length}`;
  $$("i", c).forEach((e, i) => e.classList.toggle("on", i < done));
}
// the numbers behind the answer
function stats(s) {
  const t = s.result.st;
  if (!t) return "";
  const max = Math.max(1, ...t.l.map((x) => x[1]));
  return `<div class="stats"><h3>${esc(t.u)}</h3>${t.l.map(([n, v]) => `<div><span>${esc(n)}</span><i><em style="width:${(v / max) * 100}%"></em></i><b><span class="pct">${fmt(v)}</span>${t.t ? ` <small class="pct">${v && v * 200 < t.t ? "פחות מ־1" : Math.round((v / t.t) * 100)}%</small>` : ""}</b></div>`).join("")}${t.t ? `<p>${fmt(t.t)} בסך הכול</p>` : ""}</div>`;
}
// the messages behind the answer, as they were in the chat
function chat(s) {
  const c = s.result.c;
  if (!c) return "";
  const text = (t) => (c.w ? t.split(c.w).map(esc).join(`<mark>${esc(c.w)}</mark>`) : esc(t));
  let prev = null;
  return `<div class="chat" role="group" aria-label="מהצ׳אט">${c.l.map((x) => {
    if (x.s) { prev = null; return `<p class="sys">${esc(x.s)}</p>`; }
    const first = prev !== x.n; prev = x.n;
    return `<div class="msg ${x.m ? "hit" : ""} ${first ? "" : "same"}">${first ? face(s, x.n) : ""}<div>${first ? `<b>${esc(x.n)}</b>` : ""}<span dir="auto">${text(x.t)}</span><time dir="ltr">${esc(x.h)}</time></div></div>`;
  }).join("")}</div>`;
}
// The line that tells a player how the question went for them.
function verdict(s) {
  const { k } = s.q, { right, counts } = s.result, duo = isDuo(s.mode), mine = s.mine;
  const { last } = s.players.find((p) => p.id === s.me);
  const scored = (yes, no) => (last ? `${yes}! +${last}` : no);
  const LATE = "לא עניתם בזמן";
  if (k === "cap") return scored(`הכיתוב שלכם קיבל ${last === 300 ? "קול אחד" : `${last / 300} קולות`}`, "הפעם בלי קולות");
  if (s.imp === s.me) return scored("הייתם המתחזים", "הייתם המתחזים, ונתפסתם");
  if (s.actor === s.me) return k === "fake" ? scored("הזיוף עבד", "כולם זיהו את הזיוף") : scored("קלעתם", duo ? "הניחוש לא הצליח" : "אף אחד לא זיהה");
  if (k === "same" || (k === "vote" && duo)) {
    if (!right.length) return "אף אחד לא בחר";
    if (mine == null) return LATE;
    if (k === "same") return scored("אותו ראש", duo ? "כל אחד בכיוון אחר" : "הפעם חשבתם אחרת");
    return scored("מסכימים", "יש על מה להתווכח");
  }
  if (k === "vote") {
    if (!right.length) return "אף אחד לא הצביע";
    return scored("כמו הרוב", Math.max(...counts) < 2 ? "אין הסכמה בקבוצה" : "הקבוצה חשבה אחרת");
  }
  if (mine == null) return LATE;
  return right.includes(mine) ? `נכון! +${last}` : "לא הפעם";
}
function reveal(s, boss) {
  const r = s.result, me = s.players.find((p) => p.id === s.me), pics = s.q.oi;
  const votes = r.counts.reduce((a, b) => a + b, 0), fooled = votes - (r.counts[r.right[0]] || 0);
  const actor = s.players.find((p) => p.id === s.actor), share = (i) => Math.round((r.counts[i] / (votes || 1)) * 100); // out of everyone who answered
  const cap = s.q.k === "cap", same = s.q.k === "same", vote = cap || same || s.q.k === "vote", duo = isDuo(s.mode);
  // for two, a face next to the answer each one chose, instead of a count
  const picked = (i) => { const l = s.players.filter((p) => r.picks?.[p.id] === i); return l.length ? `<b class="by" aria-label="${esc(l.map((p) => p.name).join(", "))}">${l.map((p) => face(s, p.key)).join("")}</b>` : ""; };
  const list = s.opts.map((o, i) => ({ o, i })).filter((x) => !(same || s.q.k === "vote") || r.counts[x.i]).sort((a, b) => (vote ? r.counts[b.i] - r.counts[a.i] : 0));
  const list_ = `<div class="res ${r.c ? "slim" : ""} ${pics ? "pics" : ""}">${list.map(({ o, i }) => `<div class="${r.right.includes(i) ? "right" : ""} ${i === s.mine ? "mine" : ""}">${pics ? `<img src="${img(s, pics[i])}" alt="תמונה ${i + 1}${r.right.includes(i) ? ", התשובה הנכונה" : ""}${i === s.mine ? ", הבחירה שלכם" : ""}">` : `${duo ? "" : `<em style="width:${share(i)}%"></em>`}${!vote && r.right.includes(i) ? `<i class="ok" role="img" aria-label="התשובה הנכונה">✓</i>` : ""}${who(s) ? face(s, keyOf(s, o, i)) : ""}<span dir="auto">${esc(o)}${s.subs?.[i] ? `<small>${esc(s.subs[i])}</small>` : ""}</span>`}${duo ? picked(i) : `<b class="pct">${share(i)}%</b>`}</div>`).join("")}</div>`, fact = `${actor && s.q.k !== "me" ? `<p class="fact">${s.q.k === "fake" ? `הזיוף של ${esc(actor.name)} עבד על ${fooled} מתוך ${votes}` : `${esc(actor.name)} בתפקיד ${esc(s.opts[r.right[0]])}. זיהו ${votes - fooled} מתוך ${votes}`}</p>` : r.fact ? `<p class="fact">${esc(r.fact)}</p>` : ""}`;
  app.innerHTML = `${top(s)}<section class="q ${r.c ? "seen" : ""}">${prompt_(s)}<p class="say ${me.last ? "good" : ""}">${verdict(s)}</p>
    ${list_ + fact + chat(s)}${stats(s)}
    ${boss ? "" : `<p class="wait">המארח ימשיך לשאלה הבאה</p>`}</section>${bossBar(s, boss)}`;
  wire(s);
}
function end(s) {
  const r = rank(s);
  app.innerHTML = `<section class="end"><div class="podium"><img id="pod" hidden alt="הפודיום: ${esc(r.slice(0, 3).map((p) => p.name).join(", "))}"></div>
    <button class="big" id="share" disabled>שליחת הפודיום בוואטסאפ</button><button class="link" id="save" hidden>שמירת התמונה</button>
    <ol class="rank full">${r.map((p) => `<li class="${p.id === s.me ? "me" : ""}">${face(s, p.key)}<span>${esc(p.name)}${cups(p)}</span><b>${fmt(p.score)}</b></li>`).join("")}</ol>
    ${s.past?.length > 1 ? `<h3>מי ניצח עד עכשיו</h3><ol class="rank">${s.past.map((l, i) => `<li><small>משחק ${s.game + 2 - s.past.length + i}</small><span>${esc(won(l))}</span></li>`).join("")}</ol>` : ""}
    ${s.me === s.hostId ? `<button class="big" id="go" ${H.busy ? "disabled" : ""}>משחק נוסף, אותם שחקנים</button><div id="prog" role="status">${esc(H.prog)}</div>${H.lost && H.room === s.code ? `<p class="note">הדף נטען מחדש, אז המשחק הבא יהיה בלי תמונות. כדי להחזיר אותן בוחרים שוב את הקובץ ב״שינוי קטגוריות״.</p>` : ""}<button class="btn alt" id="edit">שינוי קטגוריות והגדרות</button><button class="link" id="wipe">לסגור את החדר ולמחוק הכול</button>` : `<p class="wait">הישארו כאן. אם המארח יפתח משחק נוסף, תיכנסו אליו אוטומטית</p>`}<button class="link" id="home">חזרה למסך הראשי</button></section>`;
  $("#home").onclick = () => { const open = !R.stop; leave(); if (open && !R.code) toast(`אפשר לחזור לתוצאות עם הקוד ${s.code}`); };
  const box = $(".podium"), fresh = R.fresh && !calmly.matches;
  Promise.all([podium(s, r), fresh && podium(s, r, true)]).then(async ([b, empty]) => {
    if (!box.isConnected) return;
    const url = URL.createObjectURL(b), file = new File([b], "podium.jpg", { type: "image/jpeg" });
    $("#pod").src = url; $("#pod").hidden = false;
    if (fresh) rises(box, url, URL.createObjectURL(empty), Math.min(3, r.length));
    const save = () => { const a = document.createElement("a"); a.href = url; a.download = "podium.jpg"; a.click(); };
    const can = navigator.canShare?.({ files: [file] });
    $("#share").disabled = false;
    $("#save").hidden = false; $("#save").onclick = save;
    $("#share").onclick = async () => {
      if (can) { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== "AbortError") { save(); toast("התמונה נשמרה. צרפו אותה בוואטסאפ"); } } return; }
      save(); toast("התמונה נשמרה. צרפו אותה בוואטסאפ");
    };
  }).catch(() => {});
  const edit = () => { if (H.busy) return; R.edit = true; setup(s); };
  if ($("#edit")) $("#edit").onclick = edit;
  if ($("#go")) $("#go").onclick = () => {
    if (!H.chat || H.room !== s.code) { if (H.room !== s.code) H.chat = null; return edit(); } // this phone no longer has the chat: choose the file again
    H.again = s; rebuild(); create();
  };
  wipe();
}
const wipe = () => { const b = $("#wipe"); if (b) b.onclick = () => sure(b, "בטוח? לחיצה נוספת מוחקת את החדר לכולם") && (send({ t: "wipe" }) || toast("אין חיבור כרגע. מתחבר שוב")); };
// ---------- podium picture ----------
const pic1 = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
// bare: only the ground and the titles, for the moment before the players rise
async function podium(s, r, bare) {
  const W = 1080, HH = 1350, c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = W; c.height = HH;
  const top3 = r.slice(0, 3);
  await Promise.race([document.fonts.load("700 100px Fredoka", "אבA1"), new Promise((z) => setTimeout(z, 2500))]).catch(() => {});
  const [back, ...fs] = await Promise.all([s.bg ? pic1(img(s, s.bg)) : null, ...top3.map((p) => (s.faces?.[p.key] ? pic1(img(s, s.faces[p.key])) : null))]);
  const cover = (i, x, y, w, h) => { const k = Math.max(w / i.width, h / i.height); g.drawImage(i, x + (w - i.width * k) / 2, y + (h - i.height * k) / 2, i.width * k, i.height * k); };
  const INK = "#24104a", round = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  g.fillStyle = AQUA; g.fillRect(0, 0, W, HH);
  if (back) { cover(back, 0, 0, W, HH); g.globalAlpha = 0.72; g.fillStyle = AQUA; g.fillRect(0, 0, W, HH); g.globalAlpha = 1; }
  const fit = (t, weight, size, max) => { do g.font = `${weight} ${size}px Fredoka, Rubik, sans-serif`; while (g.measureText(t).width > max && (size -= 3) > 22); };
  g.textAlign = "center"; g.direction = "rtl"; g.fillStyle = INK;
  fit("What is app?\u200e", 700, 128, 960); g.fillText("What is app?\u200e", W / 2, 150);
  fit(s.title, 600, 50, 960); g.fillText(s.title, W / 2, 222);
  if (s.past?.length > 1) { const t = `משחק ${s.game + 1}. המנצח הקודם: ${won(s.past[s.past.length - 2])}`; fit(t, 500, 36, 960); g.fillText(t, W / 2, 278); }
  const spots = [{ x: 540, h: 480, c: CORAL, r: 112 }, { x: 206, h: 335, c: YELLOW, r: 92 }, { x: 874, h: 245, c: LILAC, r: 92 }];
  if (!bare) top3.forEach((p, i) => {
    const o = spots[i], w = 312, y = HH - 70 - o.h;
    g.fillStyle = o.c; g.beginPath(); g.roundRect(o.x - w / 2, y, w, o.h, [110, 110, 0, 0]); g.fill();
    if (!i) for (const x of [-42, 42]) { round(o.x + x, y + 300, 40, INK); round(o.x + x, y + 300, 32, "#fff"); round(o.x + x, y + 290, 14, INK); } // the winner's step looks up
    g.fillStyle = INK; g.font = "700 140px Fredoka, sans-serif"; g.fillText(String(i + 1), o.x, y + 140);
    g.font = "600 48px Fredoka, sans-serif"; g.fillText(fmt(p.score), o.x, y + 205);
    const cy = y - 88 - o.r;
    g.save(); g.beginPath(); g.arc(o.x, cy, o.r, 0, 7); g.clip();
    if (fs[i]) cover(fs[i], o.x - o.r, cy - o.r, o.r * 2, o.r * 2);
    else { g.fillStyle = tint(p.key); g.fillRect(o.x - o.r, cy - o.r, o.r * 2, o.r * 2); g.fillStyle = INK; g.font = `600 ${o.r}px Fredoka, Rubik, sans-serif`; g.textBaseline = "middle"; g.fillText([...p.name][0], o.x, cy + 6); g.textBaseline = "alphabetic"; }
    g.restore();
    g.lineWidth = 11; g.strokeStyle = INK; g.beginPath(); g.arc(o.x, cy, o.r, 0, 7); g.stroke();
    if (!i) { g.save(); g.translate(o.x - 60, cy - o.r - 112); g.scale(5, 5); g.fillStyle = YELLOW; g.strokeStyle = INK; g.lineWidth = 2; g.lineJoin = "round"; const k = new Path2D(ICONS.crown[1]); g.stroke(k); g.fill(k); g.restore(); }
    g.fillStyle = INK; fit(p.name, 600, 52, w); g.fillText(p.name, o.x, y - 26);
  });
  g.fillStyle = INK; g.fillRect(0, HH - 70, W, 70);
  g.fillStyle = "#fff"; const strip = s.past?.length > 1 ? "ניצחונות: " + s.players.filter((p) => p.wins).sort((a, b) => b.wins - a.wins).slice(0, 5).map((p) => `${p.name} ${p.wins}`).join(", ") : `${s.players.length} שחקנים, ${s.n} שאלות`;
  fit(strip, 500, 32, 1000); g.fillText(strip, W / 2, HH - 24);
  return new Promise((z, x) => c.toBlob((b) => (b ? z(b) : x()), "image/jpeg", 0.9));
}

setInterval(() => {
  const s = R.s, c = $("#clock");
  if (!s || !c || !timed(s)) return;
  const left = Math.max(0, s.deadline - Date.now() - R.off), sec = String(Math.ceil(left / 1000)), hot = left < 5000;
  if (c.textContent !== sec) { c.textContent = sec; if (hot) beat(c); }
  c.className = hot ? "hot" : "";
  level(Math.min(1, left / s.total));
}, 200);

const m = location.pathname.match(/^\/r\/([A-Za-z0-9]{6})/);
m ? go(m[1]) : home();
