// How things move. One character everywhere: gel. A press squashes, a new screen spreads from under the finger, and what lands wobbles
// once and rests. Only transforms, clip-path and text change, and someone who asked their phone for less motion gets the end result at once.
gsap.config({ nullTargetWarn: false });
const calmly = matchMedia("(prefers-reduced-motion:reduce)");
const GEL = "elastic.out(1,.55)", tap = { x: innerWidth / 2, y: innerHeight * 0.8 };
let show = null; // the sequence that is running
// ends the running sequence at its last picture
function settled() { const t = show; show = null; if (t) { t.progress(1); t.kill(); } document.querySelectorAll(".bit").forEach((e) => e.remove()); delete document.body.dataset.moving; }
// a sequence on the new screen, in place of the one that was running
function play(build) {
  settled();
  if (calmly.matches) return;
  document.body.dataset.moving = 1; // the tests wait for it to end
  const t = (show = gsap.timeline({ onComplete: () => show === t && settled() }));
  build(t);
  if (!t.duration()) settled();
}

// ---------- the colour behind the screen ----------
const CORAL = "#ff6a55", YELLOW = "#ffd028", LILAC = "#c5adff", AQUA = "#2fd8c3"; // aqua is also what "right" looks like, so no question has it
const fieldOf = (s) => (s.phase === "lobby" || s.phase === "end" ? AQUA : [YELLOW, LILAC, CORAL][s.i % 3]);
function field(c) {
  const back = document.querySelector("#tank"), old = [...back.children];
  if (old.at(-1)?.dataset.c === c) return;
  const p = document.createElement("div");
  p.className = "pool"; p.dataset.c = c; p.style.setProperty("--f", c); p.innerHTML = "<i></i>"; back.append(p);
  document.documentElement.style.setProperty("--field", c);
  document.querySelector("meta[name=theme-color]").content = c;
  const { x, y } = tap, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)), gone = () => old.forEach((e) => e.remove());
  if (!old.length || calmly.matches) return gone();
  gsap.fromTo(p, { clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${r + 60}px at ${x}px ${y}px)`, duration: 0.55, ease: "power2.inOut", clearProps: "clipPath", onComplete: gone });
}
// the time that is left is how full the screen is
const level = (f) => document.querySelector("#tank .pool:last-child")?.style.setProperty("--l", `${(1 - f) * 100}%`);

// ---------- pieces ----------
// things land one after the other. Large ones move less
function pop(t, list, at = 0, each = 0.04) {
  [...list].filter((e) => e?.getBoundingClientRect().height && e.getBoundingClientRect().top < innerHeight).forEach((e, i) => {
    t.fromTo(e, { scale: e.offsetHeight > 130 ? 0.88 : 0.5, y: 22 }, { scale: 1, y: 0, duration: 0.75, ease: GEL, clearProps: "transform" }, at + Math.min(i, 10) * each);
  });
}
// the numbers in a text count up to what they are
function roll(t, e, at = 0, duration = 0.6) {
  if (!e) return;
  const full = e.textContent, o = { v: 0 };
  const write = () => { e.textContent = o.v >= 1 ? full : full.replace(/\d[\d,]*/g, (n) => Math.round(+n.replace(/,/g, "") * o.v).toLocaleString("en-US")); };
  if (!/\d/.test(full)) return;
  write();
  t.to(o, { v: 1, duration, ease: "power2.out", onUpdate: write }, at);
}
// drops fly out of a point
function burst(t, from, at, n = 14) {
  if (!from) return;
  const b = from.getBoundingClientRect(), colors = [CORAL, YELLOW, LILAC, AQUA, "#fff"];
  for (let i = 0; i < n; i++) {
    const e = document.createElement("div"), a = (i / n) * 6.28 + Math.random() * 0.4, r = 70 + Math.random() * 80;
    e.className = "bit"; e.style.cssText = `left:${b.left + b.width / 2 - 8}px;top:${b.top + b.height / 2 - 8}px;background:${colors[i % 5]}`; document.body.append(e);
    t.fromTo(e, { scale: 0 }, { x: Math.cos(a) * r, y: Math.sin(a) * r, scale: 1, duration: 0.45, ease: "expo.out", immediateRender: true }, at).to(e, { y: "+=80", scale: 0, duration: 0.4, ease: "power2.in" }, at + 0.4);
  }
}
// every pair of eyes on the screen looks there
function look(x, y) {
  for (const e of document.querySelectorAll(".eyes")) { const b = e.getBoundingClientRect(), a = Math.atan2(y - b.top - b.height / 2, x - b.left - b.width / 2); e.style.setProperty("--ex", `${Math.cos(a) * 26}%`); e.style.setProperty("--ey", `${Math.sin(a) * 26}%`); }
}
// every button gives under the finger and springs back
{
  let down = null;
  const up = () => { if (down && down.isConnected) gsap.to(down, { scaleX: 1, scaleY: 1, duration: 0.6, ease: "elastic.out(1.1,.4)", overwrite: "auto", clearProps: "scale" }); down = null; };
  document.addEventListener("pointerdown", (e) => {
    tap.x = e.clientX; tap.y = e.clientY; look(e.clientX, e.clientY);
    const b = e.target.closest?.("button:not(.link):not(:disabled),a.btn,.file span,summary");
    if (!b || calmly.matches) return;
    down = b; gsap.to(b, { scaleX: 1.04, scaleY: 0.86, duration: 0.09, overwrite: "auto" });
  });
  for (const k of ["pointerup", "pointercancel"]) document.addEventListener(k, up);
}
// the last seconds beat
const beat = (e) => { if (!calmly.matches) gsap.fromTo(e, { scale: 1.4 }, { scale: 1, duration: 0.5, ease: GEL }); };

// ---------- whole screens ----------
// what a new screen is made of, from top to bottom
const pieces = (root) => [...root.querySelectorAll(":scope > section > *, :scope > header")].flatMap((e) => (e.matches(".opts,.chips,.two,.blobs") ? [...e.children] : [e])).filter((e) => !e.matches(".boss,.bar"));
const arrives = (root) => play((t) => pop(t, pieces(root), 0.1));
// The answer: the shares rise together, a short breath, and then the right one jumps and the points count up.
function answers(root, won) {
  play((t) => {
    const q = (s) => [...root.querySelectorAll(s)], res = q(".res")[0], say = q(".say")[0], bars = q(".res em"), right = q(".res .right"), more = q(".fact,.chat,.stats,.wait"), at = bars.length ? 1.05 : 0.45;
    res.classList.add("hold");
    t.fromTo(bars, { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: "power2.out" }, 0.1);
    q(".res .pct").forEach((e) => roll(t, e, 0.1, 0.7));
    t.call(() => res.classList.remove("hold"), null, at);
    if (right.length) t.fromTo(right, { scaleX: 1.07, scaleY: 0.8 }, { scaleX: 1, scaleY: 1, duration: 0.8, ease: "elastic.out(1.1,.4)", immediateRender: false, clearProps: "transform" }, at);
    // a screen reader gets the whole line at once, not a number that is still counting
    const line = say.textContent;
    say.innerHTML = `<span class="sr"></span><span class="now" aria-hidden="true"></span>`;
    for (const e of say.children) e.textContent = line;
    t.fromTo(say, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.7, ease: GEL }, at + 0.1);
    roll(t, say.lastChild, at + 0.1, 0.7);
    t.call(() => { say.textContent = line; }, null, at + 0.85);
    if (won) burst(t, right[0] || say, at + 0.05);
    more.forEach((e, i) => t.fromTo(e, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.6, ease: "back.out(1.6)", clearProps: "transform,opacity" }, at + 0.35 + i * 0.08));
    t.fromTo(q(".stats em"), { scaleX: 0 }, { scaleX: 1, duration: 0.8, stagger: 0.05, ease: "power2.out" }, at + 0.5);
    q(".stats .pct").forEach((e, i) => roll(t, e, at + 0.5 + i * 0.05, 0.8));
  });
}
// The podium rises: third, second, a breath, first. `empty` is the same picture without the players, and each step is a slice of the full one.
function rises(box, full, empty, players) {
  const slices = [["23% 35% 5.2% 35%", "50%"], ["23% 65% 5.2% 0", "19.1%"], ["23% 0 5.2% 65%", "80.9%"]].slice(0, players);
  const layer = (src, css) => { const i = new Image(); i.src = src; i.alt = ""; i.className = "over"; i.style.cssText = css; box.append(i); return i; };
  play((t) => {
    const all = [layer(empty, "")], steps = slices.map(([cut, x]) => layer(full, `clip-path:inset(${cut});transform-origin:${x} 94.8%`));
    all.push(...steps);
    steps.toReversed().forEach((e, i) => { const first = i === steps.length - 1; t.fromTo(e, { scaleY: 0 }, { scaleY: 1, duration: first ? 1 : 0.8, ease: first ? "elastic.out(1,.45)" : GEL }, 0.4 + i * 0.45 + (first ? 0.25 : 0)); });
    const end = 0.4 + (steps.length - 1) * 0.45 + 0.4;
    const crown = document.createElement("i"); crown.className = "spot"; box.append(crown); all.push(crown);
    burst(t, crown, end, 18);
    // the list below would give the winner away, so it waits
    const list = document.querySelectorAll(".rank li");
    t.fromTo(list, { opacity: 0, scale: 0.7, y: 20 }, { opacity: 1, scale: 1, y: 0, duration: 0.7, stagger: 0.06, ease: GEL, clearProps: "all" }, end + 0.35);
    list.forEach((e, i) => roll(t, e.querySelector("b"), end + 0.35 + Math.min(i, 8) * 0.06, 0.8));
    t.call(() => all.forEach((e) => e.remove()), null, end + 1.1);
  });
}
