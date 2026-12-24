import { DurableObject } from "cloudflare:workers";
import html from "./index.html";
import questions from "./questions.txt";
import icon180 from "./icons/icon-180.png";
import icon192 from "./icons/icon-192.png";
import icon512 from "./icons/icon-512.png";
import handjetHebrew from "./fonts/handjet-hebrew.woff2";
import handjetLatin from "./fonts/handjet-latin.woff2";
import plexHebrew400 from "./fonts/plex-hebrew-400.woff2";
import plexLatin400 from "./fonts/plex-latin-400.woff2";
import plexHebrew600 from "./fonts/plex-hebrew-600.woff2";
import plexLatin600 from "./fonts/plex-latin-600.woff2";
import rubikLatinExt from "./fonts/rubik-latin-ext.woff2";
import rubikCyrillic from "./fonts/rubik-cyrillic.woff2";
import rubikArabic from "./fonts/rubik-arabic.woff2";

// Home-screen app: name, colors and icons
const ICONS = { "icon-180.png": icon180, "icon-192.png": icon192, "icon-512.png": icon512 };
const MANIFEST = JSON.stringify({
  id: "/", name: "What is app?", short_name: "What is app?", lang: "he", dir: "rtl",
  start_url: "/", scope: "/", display: "standalone", background_color: "#080a1a", theme_color: "#080a1a",
  icons: [192, 512].map((n) => ({ src: `/icons/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png", purpose: "any maskable" })),
});
const FONTS = {
  "handjet-hebrew.woff2": handjetHebrew, "handjet-latin.woff2": handjetLatin, "plex-hebrew-400.woff2": plexHebrew400, "plex-latin-400.woff2": plexLatin400,
  "plex-hebrew-600.woff2": plexHebrew600, "plex-latin-600.woff2": plexLatin600,
  "rubik-latin-ext.woff2": rubikLatinExt, "rubik-cyrillic.woff2": rubikCyrillic, "rubik-arabic.woff2": rubikArabic,
};

const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ABC[b % ABC.length]).join("");
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
// a request's body, or null once it passes the limit, so that nobody can fill the memory
async function read(req, max) {
  if (+req.headers.get("content-length") > max) return null;
  const parts = [];
  let size = 0;
  for await (const part of req.body || []) { size += part.byteLength; if (size > max) return null; parts.push(part); }
  return new Blob(parts).arrayBuffer();
}
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u0008‎‏‪-‮⁦-⁩]/g, "").trim().slice(0, n);

const MAX_PLAYERS = 40;
const IDLE_MS = 12 * 3600e3; // a room and everything in it is deleted after 12 idle hours
const END_MS = 3600e3; // and an hour after its game ended, even if someone left the screen open
const MAX_ROOMS = 10; // new rooms per hour from one network
const INNER = new Set(["img", "cover", "face", "info", "ws", "again"]); // the only room paths reachable from outside
const MAX_IMG = 400_000;
const MAX_FACE = 80_000;
const MAX_GAME = 1_500_000;
const isJpeg = (data) => { const b = new Uint8Array(data, 0, Math.min(3, data.byteLength)); return b[0] === 0xff && b[1] === 0xd8; };
// build.mjs writes the fingerprint of the page's own script into the page. The browser runs that script and no other.
const SCRIPT = /sha256-[\w+/=]+/.exec(html)[0];
// the address of the script that builds the questions of a long chat, as the page asks for it
const QUESTIONS = /\/questions-\w+\.js/.exec(html)[0];
const MAX_IMAGES = 160;
const base = (game) => (game || 0) * 1e6; // every game in a room gets its own picture numbers, so phones never show a cached picture from the previous game

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname.split("/").filter(Boolean);
    if (p[0] === "api" && p[1] === "room") {
      if (p.length === 2 && req.method === "POST") {
        const body = await read(req, MAX_GAME);
        if (!body) return json({ error: "too big" }, 413);
        if (!(await env.ROOM.get(env.ROOM.idFromName("limit:" + network(req))).hit())) return json({ error: "limit" }, 429);
        for (let i = 0; i < 4; i++) {
          const code = rnd(6);
          const r = await env.ROOM.get(env.ROOM.idFromName(code)).fetch(new Request(`https://room/create?code=${code}`, { method: "POST", body }));
          if (r.status !== 409) return r;
        }
        return json({ error: "try again" }, 503);
      }
      const code = (p[2] || "").toUpperCase();
      if (!/^[A-Z2-9]{6}$/.test(code)) return json({ error: "no room" }, 404);
      if (!INNER.has(p[3])) return json({ error: "not found" }, 404);
      const inner = new URL(req.url);
      inner.pathname = "/" + p.slice(3).join("/");
      return env.ROOM.get(env.ROOM.idFromName(code)).fetch(new Request(inner, req));
    }
    if (req.method !== "GET") return json({ error: "not found" }, 404);
    if (p[0] === "robots.txt") return new Response("User-agent: WhatsApp\nUser-agent: facebookexternalhit\nAllow: /\n\nUser-agent: *\nDisallow: /\n");
    if (p[0] === "manifest.webmanifest" && p.length === 1) return new Response(MANIFEST, { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } });
    if (url.pathname === QUESTIONS) return new Response(questions, { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=31536000, immutable", "content-security-policy": "default-src 'none'", "x-content-type-options": "nosniff" } });
    if (p[0] === "icons" && p.length === 2 && ICONS[p[1]]) return new Response(ICONS[p[1]], { headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" } });
    if (p[0] === "fonts" && p.length === 2 && Object.hasOwn(FONTS, p[1])) return new Response(FONTS[p[1]], { headers: { "content-type": "font/woff2", "cache-control": "public, max-age=31536000, immutable" } });
    if (p.length && p[0] !== "r") return new Response("not found", { status: 404 });
    let page = html;
    if (p[0] === "r" && /^[A-Z2-9]{6}$/i.test(p[1] || "")) { // the invitation in WhatsApp shows the game's name, the room's name and its picture
      const code = p[1].toUpperCase();
      const r = await env.ROOM.get(env.ROOM.idFromName(code)).fetch("https://room/info").catch(() => null);
      if (r?.ok) { const tags = preview(await r.json(), url.origin, code); page = html.replace("<!--og-->", () => tags); }
    }
    return new Response(page, {
      headers: {
        "content-type": "text/html; charset=utf-8", "cache-control": "no-cache", "x-robots-tag": "noindex",
        "referrer-policy": "no-referrer", "x-content-type-options": "nosniff",
        "content-security-policy": `default-src 'none'; script-src '${SCRIPT}'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; manifest-src 'self'; worker-src 'self'; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
      },
    });
  },
};

const attr = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function preview(room, origin, code) {
  const t = { "og:type": "website", "og:title": "What is app?", "og:description": room.title, "og:url": `${origin}/r/${code}` };
  if (room.bg) Object.assign(t, { "og:image": `${origin}/api/room/${code}/cover?v=${room.bg}`, "og:image:type": "image/jpeg" });
  return Object.entries(t).map(([k, v]) => `<meta property="${k}" content="${attr(v)}">`).join("");
}

// one home or phone: the whole IPv4 address, or the first half of an IPv6 one
function network(req) {
  const ip = req.headers.get("cf-connecting-ip") || "unknown";
  if (!ip.includes(":")) return ip;
  const [a, b] = ip.split("::"), head = a ? a.split(":") : [];
  if (b !== undefined) { const tail = b ? b.split(":") : []; while (head.length + tail.length < 8) head.push("0"); head.push(...tail); }
  return head.slice(0, 4).map((x) => parseInt(x, 16) || 0).join(":");
}

/*
 Room state (one JSON value, rewritten on every change, so an evicted or restarted room resumes exactly):
 phase: lobby | write (one player prepares: act, me, fake) | all (everyone writes: cap, imp) | ask | reveal | end
*/
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS img (id INTEGER PRIMARY KEY, data BLOB)");
    this.s = ctx.storage.kv.get("state") || null;
    this.qs = ctx.storage.kv.get("questions") || [];
    this.spare = ctx.storage.kv.get("spare") || [];
  }

  endMs() { return +this.env.END_MS || END_MS; } // shortened in tests

  // Used only by the per-network "limit:" objects, which hold nothing but recent times and clear themselves.
  async hit() {
    const now = Date.now();
    const hits = (this.ctx.storage.kv.get("hits") || []).filter((t) => now - t < 3600e3);
    if (hits.length >= MAX_ROOMS) return false;
    this.ctx.storage.kv.put("hits", [...hits, now]);
    await this.ctx.storage.setAlarm(now + 3600e3);
    return true;
  }

  async save() {
    if (this.s.phase === "end") this.s.endedAt ||= Date.now();
    this.ctx.storage.kv.put("state", this.s);
    const d = this.s.deadline;
    const idle = this.s.phase === "end" ? this.s.endedAt + this.endMs() : Date.now() + IDLE_MS;
    await this.ctx.storage.setAlarm(d ? Math.min(d + 400, idle) : idle);
  }

  async fetch(req) {
    const url = new URL(req.url);
    const path = url.pathname.slice(1);
    if (path === "create") return this.create(req, url.searchParams.get("code"));
    if (!this.s) {
      if (path !== "ws" || req.headers.get("upgrade") !== "websocket") return json({ error: "no room" }, 404);
      const pair = new WebSocketPair(); // a phone that was away while the room was deleted: tell it, or it would retry forever
      pair[1].accept(); pair[1].close(4004, "expired");
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    if (path.startsWith("img/")) {
      const id = +path.slice(4);
      if (!Number.isInteger(id) || id < 0 || (req.method === "PUT" && id >= MAX_IMAGES)) return json({ error: "bad image" }, 400);
      if (req.method === "PUT") {
        if (req.headers.get("x-host") !== this.s.hostKey) return json({ error: "forbidden" }, 403);
        // pictures of the next game are uploaded while everyone still looks at the podium
        const game = req.headers.has("x-game") ? +req.headers.get("x-game") : this.s.game || 0;
        if (game !== (this.s.game || 0) && !(game === (this.s.game || 0) + 1 && this.s.phase === "end")) return json({ error: "wrong game" }, 409);
        const data = await read(req, MAX_IMG);
        if (!data) return json({ error: "too big" }, 413);
        if (!isJpeg(data)) return json({ error: "bad image" }, 400);
        this.ctx.storage.sql.exec("INSERT OR REPLACE INTO img VALUES (?, ?)", base(game) + id, data);
        return json({ ok: 1 });
      }
      if (url.searchParams.get("k") !== this.s.imgKey) return json({ error: "forbidden" }, 403);
      const row = this.ctx.storage.sql.exec("SELECT data FROM img WHERE id = ?", id).toArray()[0];
      return row ? new Response(row.data, { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=43200" } }) : json({ error: "not found" }, 404);
    }
    if (path === "cover") { // the room's picture, for the preview of the invitation link
      const row = this.s.bg && this.ctx.storage.sql.exec("SELECT data FROM img WHERE id = ?", this.s.bg).toArray()[0];
      return row ? new Response(row.data, { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=43200" } }) : json({ error: "not found" }, 404);
    }
    if (path === "again" && req.method === "POST") return this.again(req);
    if (path === "face" && req.method === "PUT") return this.putFace(req);
    if (path === "info") return json({ code: this.s.code, title: this.s.title, members: this.s.members, faces: this.s.faces || {}, bg: this.s.bg, imgKey: this.s.imgKey });
    if (path === "ws") {
      if (req.headers.get("upgrade") !== "websocket") return json({ error: "expected websocket" }, 426);
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1]);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    return json({ error: "not found" }, 404);
  }

  // profile pictures (x-player: the player's own) and the group picture (x-host + x-bg)
  async putFace(req) {
    const s = this.s, h = req.headers;
    const host = h.get("x-host") === s.hostKey;
    const me = h.get("x-player") && s.players.find((p) => p.token === h.get("x-player"));
    const bg = host && h.get("x-bg");
    const name = me ? me.member || me.name : null;
    if (!bg && !name) return json({ error: "forbidden" }, 403);
    const data = await read(req, bg ? MAX_IMG : MAX_FACE);
    if (!data) return json({ error: "too big" }, 413);
    if (!isJpeg(data)) return json({ error: "bad image" }, 400);
    s.faces ||= {};
    s.fid = (s.fid || 1000) + 1; // a new id each time, so caches never show an old picture
    const old = bg ? s.bg : s.faces[name];
    this.ctx.storage.sql.exec("INSERT OR REPLACE INTO img VALUES (?, ?)", s.fid, data);
    if (old) this.ctx.storage.sql.exec("DELETE FROM img WHERE id = ?", old);
    if (bg) s.bg = s.fid; else s.faces[name] = s.fid;
    await this.save();
    this.broadcast();
    return json({ ok: 1 });
  }

  async create(req, code) {
    if (this.s) return json({ error: "taken" }, 409);
    let b;
    try { b = await req.json(); } catch { return json({ error: "bad request" }, 400); }
    const { members, qs, spare } = cleanGame(b);
    if (members.length < 2 || !qs.length) return json({ error: "need members and questions" }, 400);
    this.qs = qs; this.spare = spare;
    this.s = {
      code, hostKey: rnd(24), imgKey: rnd(16), title: clean(b.title, 60) || "הקבוצה", mode: cleanMode(b.mode), members,
      secs: cleanSecs(b.secs), players: [], phase: "lobby", i: -1, deadline: 0, answers: {}, order: 0, hostId: null, ver: 0,
    };
    this.ctx.storage.kv.put("questions", qs); this.ctx.storage.kv.put("spare", spare);
    await this.save();
    return json({ code, hostKey: this.s.hostKey });
  }

  // another game in the same room: players, pictures of people and past wins stay; questions and scores start over
  async again(req) {
    const s = this.s;
    if (req.headers.get("x-host") !== s.hostKey) return json({ error: "forbidden" }, 403);
    const body = await read(req, MAX_GAME);
    if (!body) return json({ error: "too big" }, 413);
    let b;
    try { b = JSON.parse(new TextDecoder().decode(body)); } catch { return json({ error: "bad request" }, 400); }
    if (s.phase !== "end" || b?.game !== (s.game || 0) + 1) return json({ error: "wrong game" }, 409);
    const { members, qs, spare } = cleanGame(b);
    if (members.length < 2 || !qs.length) return json({ error: "need members and questions" }, 400);
    const old = base(s.game), now = base(b.game);
    for (const q of qs) { if (q.img != null) q.img += now; if (q.oi) q.oi = q.oi.map((n) => n + now); }
    this.ctx.storage.sql.exec("DELETE FROM img WHERE id >= ? AND id < ?", old, old + MAX_IMAGES);
    this.qs = qs; this.spare = spare;
    Object.assign(s, { game: b.game, mode: cleanMode(b.mode), ...(cleanMode(b.mode) !== (s.mode || "group") ? { title: clean(b.title, 60) || "הקבוצה" } : {}), members, secs: cleanSecs(b.secs), phase: "lobby", i: -1, deadline: 0, answers: {}, texts: {}, actor: null, imp: null, target: null, result: null });
    delete s.endedAt;
    for (const p of s.players) { p.score = p.last = p.acted = 0; if (!members.includes(p.member)) p.member = members.includes(p.name) ? p.name : null; }
    this.ctx.storage.kv.put("questions", qs); this.ctx.storage.kv.put("spare", spare);
    await this.save();
    this.broadcast();
    return json({ ok: 1 });
  }

  // ---- connections ----
  pidOf(ws) { return ws.deserializeAttachment()?.pid; }
  online() { return new Set(this.ctx.getWebSockets().filter((w) => w.readyState === 1).map((w) => this.pidOf(w)).filter(Boolean)); }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 4000) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== "object") return;
    if (!this.s) return ws.close(4004, "no room");
    if (m.t === "join") return this.join(ws, m);
    const me = this.s.players.find((p) => p.id === this.pidOf(ws));
    if (!me) return this.send(ws, { t: "needjoin" });
    const s = this.s;
    const on = this.online();
    const boss = me.id === s.hostId || !on.has(s.hostId); // if the host dropped, anyone may move the game on
    switch (m.t) {
      case "answer": {
        const q = this.qs[s.i];
        if (s.phase !== "ask" || m.i !== s.i || s.answers[me.id] || me.id === s.actor || this.own(me.id) === m.a) return;
        if (Date.now() > s.deadline + 400) return;
        const n = this.options().length;
        if (!Number.isInteger(m.a) || m.a < 0 || m.a >= n) return;
        s.answers[me.id] = { a: m.a, ms: Math.max(0, Date.now() - s.started) };
        if (this.allIn(on)) return this.reveal();
        break;
      }
      case "act":
        if (s.phase !== "write" || me.id !== s.actor) return;
        return this.prepared(m);
      case "text": {
        if (s.phase !== "all" || m.i !== s.i || s.texts[me.id]) return;
        const q = this.qs[s.i], text = clean(m.text, q.k === "imp" ? 24 : 140);
        if (!text) return;
        if (q.k === "imp" && text.includes(q.w[me.id === s.imp ? 1 : 0])) return this.send(ws, { t: "note", msg: "אסור לכתוב את המילה עצמה" });
        s.texts[me.id] = text;
        if (this.allIn(on)) return this.closeAll();
        break;
      }
      case "next":
        if (!boss || m.i !== s.i) return;
        if (s.phase === "lobby" || s.phase === "reveal") return this.advance();
        return;
      case "skip":
        if (!boss || m.i !== s.i || !["ask", "write", "all"].includes(s.phase)) return;
        return this.advance();
      case "finish":
        if (me.id !== s.hostId || s.phase === "lobby") return;
        return this.finish();
      case "kick":
        if (me.id !== s.hostId || m.id === me.id) return;
        return this.remove(m.id);
      case "leave":
        return this.remove(me.id);
      case "wipe":
        if (me.id !== s.hostId) return;
        for (const w of this.ctx.getWebSockets()) try { w.close(4004, "closed"); } catch {}
        return this.wipe();
      default: return;
    }
    await this.save();
    this.broadcast();
  }

  async remove(id) {
    const s = this.s;
    s.players = s.players.filter((p) => p.id !== id);
    delete s.answers[id];
    if (s.texts) delete s.texts[id];
    for (const w of this.ctx.getWebSockets()) if (this.pidOf(w) === id) { try { w.close(4001, "removed"); } catch {} }
    if (s.actor === id && (s.phase === "write" || s.phase === "ask")) return this.advance();
    if (s.imp === id && s.phase === "all") return this.advance();
    if (s.phase === "all" && this.allIn(this.online())) return this.closeAll();
    if (s.phase === "ask" && this.allIn(this.online())) return this.reveal();
    await this.save();
    this.broadcast();
  }

  async join(ws, m) {
    const s = this.s;
    let me = m.token && s.players.find((p) => p.token === m.token);
    if (!me) {
      let name = clean(m.name, 20);
      if (!name) return this.send(ws, { t: "needjoin" });
      if (s.players.length >= MAX_PLAYERS) return this.send(ws, { t: "err", msg: "החדר מלא" });
      const taken = new Set(s.players.map((p) => p.name));
      if (taken.has(name)) return this.send(ws, { t: "needjoin", msg: `"${name}" כבר בפנים. בחרו שם אחר` });
      const member = s.members.includes(m.member) ? m.member : s.members.includes(name) ? name : null;
      me = { id: rnd(8), token: rnd(24), name, member, score: 0, acted: 0, last: 0 };
      s.players.push(me);
    }
    if (m.hostKey && m.hostKey === s.hostKey) s.hostId = me.id;
    // one live connection per player: a second tab or a stale socket is replaced
    for (const w of this.ctx.getWebSockets()) if (w !== ws && this.pidOf(w) === me.id) { w.serializeAttachment({}); try { w.close(4002, "replaced"); } catch {} }
    ws.serializeAttachment({ pid: me.id });
    await this.save();
    this.send(ws, { t: "you", token: me.token });
    this.broadcast();
  }

  async webSocketClose(ws) { await this.gone(ws); }
  async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) {
    const had = this.pidOf(ws);
    ws.serializeAttachment({});
    if (!this.s || !had) return;
    if (this.s.phase === "all" && Object.keys(this.s.texts).length && this.allIn(this.online())) return this.closeAll();
    if (this.s.phase === "ask" && Object.keys(this.s.answers).length && this.allIn(this.online())) return this.reveal();
    this.broadcast();
  }

  // ---- game ----
  options() {
    const q = this.qs[this.s.i];
    if (["act", "fake", "cap", "imp"].includes(q.k)) return this.s.actOpts;
    if (q.k === "vote") return this.s.members;
    return q.o;
  }
  own(id) { return ["cap", "imp"].includes(this.qs[this.s.i].k) ? this.s.optIds.indexOf(id) : -1; }
  allIn(on) {
    const got = this.s.phase === "all" ? this.s.texts : this.s.answers;
    const need = this.s.players.filter((p) => on.has(p.id) && p.id !== this.s.actor);
    return need.length > 0 && need.every((p) => got[p.id]);
  }
  async advance() {
    const s = this.s;
    s.i++; s.answers = {}; s.actor = null; s.actText = ""; s.result = null; s.imp = null; s.texts = {}; s.optIds = [];
    if (s.i >= this.qs.length) return this.finish();
    const on = this.online();
    // the questions were chosen by the size of the chat; here they meet the people who really came
    const n = s.players.filter((p) => on.has(p.id)).length;
    if (!fits(this.qs[s.i].k, n)) {
      const j = this.spare.findIndex((x) => fits(x.k, n));
      if (j >= 0) {
        this.qs[s.i] = this.spare.splice(j, 1)[0];
        this.ctx.storage.kv.put("questions", this.qs); this.ctx.storage.kv.put("spare", this.spare);
      }
    }
    const q = this.qs[s.i];
    if (q.k === "cap" || q.k === "imp") {
      const c = s.players.filter((p) => on.has(p.id));
      if (c.length < (q.k === "imp" ? 3 : 2)) return this.advance();
      if (q.k === "imp") s.imp = c[Math.floor(Math.random() * c.length)].id;
      s.phase = "all"; s.total = q.k === "imp" ? 45e3 : 75e3; s.deadline = Date.now() + s.total;
      await this.save();
      return this.broadcast();
    }
    if (!["act", "me", "fake"].includes(q.k)) return this.ask();
    // whoever acted least, among connected players
    const live = s.players.filter((p) => on.has(p.id));
    const c = live.filter((p) => q.k !== "fake" || (p.member !== q.m && p.name !== q.m));
    if (live.length < (q.k === "fake" ? 3 : 2) || !c.length) return this.advance();
    const min = Math.min(...c.map((p) => p.acted));
    const pool = c.filter((p) => p.acted === min);
    const actor = pool[Math.floor(Math.random() * pool.length)];
    if (q.k !== "act") {
      actor.acted++;
      s.actor = actor.id; s.target = q.m || null;
      s.phase = "write"; s.total = q.k === "me" ? 30e3 : 60e3; s.deadline = Date.now() + s.total;
      await this.save();
      return this.broadcast();
    }
    const others = shuffle(s.members.filter((x) => x !== actor.member && x !== actor.name));
    if (others.length < 2) return this.advance();
    actor.acted++;
    s.actor = actor.id; s.target = others[0]; s.actOpts = shuffle(others.slice(0, 6));
    s.phase = "write"; s.deadline = Date.now() + 60e3; s.total = 60e3;
    await this.save();
    this.broadcast();
  }
  // the single player finished preparing
  async prepared(m) {
    const s = this.s, q = this.qs[s.i];
    if (q.k === "me") {
      if (!Number.isInteger(m.a) || m.a < 0 || m.a >= q.o.length) return;
      s.actRight = m.a;
    } else if (q.k === "fake") {
      const text = clean(m.text, 170);
      if (text.length < 2 || q.r.includes(text)) return;
      s.actOpts = shuffle([...q.r, text]); s.actRight = s.actOpts.indexOf(text);
    } else s.actText = clean(m.text, 200);
    return this.ask();
  }
  // everyone finished writing: captions or clues become the options
  async closeAll() {
    const s = this.s, q = this.qs[s.i];
    const c = shuffle(s.players.filter((p) => s.texts[p.id]));
    if (c.length < (q.k === "imp" ? 3 : 2) || (q.k === "imp" && !s.texts[s.imp])) return this.advance();
    s.optIds = c.map((p) => p.id);
    s.actOpts = c.map((p) => (q.k === "imp" ? p.name : s.texts[p.id]));
    s.subs = c.map((p) => (q.k === "imp" ? s.texts[p.id] : p.name));
    s.optKeys = c.map((p) => p.member || p.name);
    return this.ask();
  }
  async ask() {
    const s = this.s;
    const q = this.qs[s.i];
    s.phase = "ask"; s.started = Date.now();
    s.total = Math.max(s.secs, ["act", "fake", "cap", "imp"].includes(q.k) ? 30 : q.k === "next" ? 25 : 0) * 1000;
    s.deadline = s.started + s.total;
    await this.save();
    this.broadcast();
  }
  async reveal() {
    const s = this.s;
    const q = this.qs[s.i];
    const opts = this.options();
    const counts = opts.map(() => 0);
    for (const x of Object.values(s.answers)) counts[x.a]++;
    let right;
    if (q.k === "vote" || q.k === "same" || q.k === "cap") { const top = Math.max(...counts); right = top ? counts.flatMap((c, i) => (c === top ? [i] : [])) : []; }
    else right = [q.k === "act" ? opts.indexOf(s.target) : q.k === "imp" ? s.optIds.indexOf(s.imp) : q.k === "me" || q.k === "fake" ? s.actRight : q.a];
    let hits = 0, votes = Object.keys(s.answers).length;
    for (const p of s.players) {
      p.last = 0;
      const x = s.answers[p.id];
      if (q.k === "cap") { const n = counts[s.optIds.indexOf(p.id)] || 0; p.last = n * 300; p.score += p.last; continue; }
      if (!x || !right.includes(x.a)) continue;
      hits++;
      p.last = q.k === "vote" || q.k === "same" ? (counts[x.a] > 1 ? 500 : 0) : 500 + Math.round(500 * Math.max(0, 1 - x.ms / s.total));
      p.score += p.last;
    }
    const actor = s.players.find((p) => p.id === s.actor);
    const fooled = s.players.find((p) => p.id === s.imp);
    if (fooled) { fooled.last = Math.min(1000, (votes - hits - (s.answers[fooled.id] ? 1 : 0)) * 250); fooled.score += fooled.last; }
    if (actor) { actor.last = Math.min(1000, (q.k === "fake" ? votes - hits : hits) * 250); actor.score += actor.last; }
    s.result = { counts, right, c: q.c, st: q.st, fact: q.k === "imp" ? `המילה של כולם: ${q.w[0]}. המילה של המתחזה: ${q.w[1]}` : q.f || "" };
    if (s.mode && s.mode !== "group") s.result.picks = Object.fromEntries(Object.entries(s.answers).map(([id, x]) => [id, x.a]));
    s.phase = "reveal"; s.deadline = 0;
    await this.save();
    this.broadcast();
  }
  async finish() {
    const s = this.s;
    if (s.phase === "end") return;
    const top = Math.max(0, ...s.players.map((p) => p.score));
    const won = top ? s.players.filter((p) => p.score === top) : []; // a tie counts for everyone in it
    for (const p of won) p.wins = (p.wins || 0) + 1;
    s.past = [...(s.past || []), won.map((p) => p.name)].slice(-30);
    s.phase = "end"; s.deadline = 0; s.actor = null;
    await this.save();
    this.broadcast();
  }
  async wipe() {
    this.s = null; this.qs = []; this.spare = [];
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS img (id INTEGER PRIMARY KEY, data BLOB)");
  }
  async alarm() {
    const s = this.s;
    if (!s) return this.ctx.storage.deleteAll();
    if (s.phase === "end") {
      if (s.endedAt && Date.now() < s.endedAt + this.endMs()) return this.save();
      for (const w of this.ctx.getWebSockets()) try { w.close(4004, "expired"); } catch {}
      return this.wipe();
    }
    if (!s.deadline) {
      if (this.online().size) return this.save();
      return this.wipe();
    }
    if (Date.now() < s.deadline) return this.save();
    if (s.phase === "write") return this.advance();
    if (s.phase === "all") return this.closeAll();
    if (s.phase === "ask") return this.reveal();
  }

  // ---- views: each player gets a full snapshot, so a reconnect needs no history ----
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch {} }
  broadcast() {
    const s = this.s;
    if (!s) return;
    s.ver++;
    const on = this.online();
    const players = s.players.map((p) => ({ id: p.id, name: p.name, key: p.member || p.name, score: p.score, wins: p.wins || 0, last: s.phase === "reveal" ? p.last : 0, on: on.has(p.id), done: !!(s.phase === "all" ? s.texts : s.answers)[p.id] }));
    const base = { t: "state", now: Date.now(), code: s.code, title: s.title, mode: s.mode || "group", phase: s.phase, i: s.i, n: this.qs.length, deadline: s.deadline, total: s.total, players, hostId: s.hostId, hostOn: on.has(s.hostId), imgKey: s.imgKey, faces: s.faces || {}, bg: s.bg, game: s.game || 0, past: s.past || [], members: s.members };
    const nx = this.qs[s.i + 1];
    if (nx && s.phase !== "end") base.pre = [...(nx.img != null ? [nx.img] : []), ...(nx.oi || [])]; // lets phones load the next pictures early
    const q = this.qs[s.i];
    if (q && s.phase !== "lobby" && s.phase !== "end") {
      base.q = { k: q.k, q: q.q, b: q.b, img: q.img, oi: q.oi };
      base.actor = s.actor;
      if (s.phase === "ask" || s.phase === "reveal") { base.opts = this.options(); if (q.k === "imp") { base.subs = s.subs; base.optKeys = s.optKeys; } if (q.k === "act") base.actText = s.actText; }
      if (s.phase === "reveal") { base.result = s.result; base.imp = s.imp; if (q.k === "cap") { base.subs = s.subs; base.optKeys = s.optKeys; } }
    }
    for (const ws of this.ctx.getWebSockets()) {
      const id = this.pidOf(ws);
      if (!id) continue;
      // during the game nobody sees how the others stand, only their own points; the table comes at the end
      const o = { ...base, me: id, players: s.phase === "end" || s.phase === "lobby" ? players : players.map((p) => (p.id === id ? p : { ...p, score: null, last: 0 })) };
      if (s.answers[id]) o.mine = s.answers[id].a;
      if (id === s.actor) { o.target = s.target; if (s.phase === "write" && q.k === "me") o.opts = q.o; }
      if (q && q.k === "imp" && (s.phase === "all" || s.phase === "ask")) o.word = q.w[id === s.imp ? 1 : 0];
      if (s.phase === "all" && s.texts[id]) o.sent = s.texts[id];
      if (s.phase === "ask" && this.own(id) >= 0) o.own = this.own(id);
      this.send(ws, o);
    }
  }
}

const KINDS = new Set(["quote", "pair", "most", "word", "photo", "pic", "act", "vote", "next", "me", "fake", "cap", "imp", "same"]);
const cleanMode = (m) => (m === "couple" || m === "two" ? m : "group");
// a fake needs at least two people to fool, captions need someone to choose between, the imposter needs a crowd to hide in, and neither works with a wall of thirty texts
const fits = (k, n) => (k === "cap" || k === "imp" ? n >= 3 && n <= 12 : k === "fake" ? n >= 3 : k === "me" || k === "act" ? n >= 2 : true);
const cleanSecs = (n) => Math.min(60, Math.max(8, +n || 20));
const cleanGame = (b) => ({
  members: [...new Set((Array.isArray(b?.members) ? b.members : []).map((m) => clean(m, 30)).filter(Boolean))].slice(0, 40),
  qs: (Array.isArray(b?.questions) ? b.questions : []).slice(0, 60).map(cleanQ).filter(Boolean),
  spare: (Array.isArray(b?.spare) ? b.spare : []).slice(0, 12).map(cleanQ).filter((q) => q && q.img == null && !q.oi),
});
function cleanQ(x) {
  if (!x || !KINDS.has(x.k)) return null;
  const q = { k: x.k, q: clean(x.q, 200) };
  if (Array.isArray(x.b)) q.b = x.b.slice(0, 3).map((t) => clean(t, 320));
  if (x.f) q.f = clean(x.f, 300);
  // shown with the answer only: a piece of the chat, and a small table of numbers
  if (Array.isArray(x.c?.l)) {
    const l = x.c.l.slice(0, 12).map((y) => (y?.s ? { s: clean(y.s, 80) } : { n: clean(y?.n, 30), h: clean(y?.h, 5), t: clean(y?.t, 260), ...(y?.m ? { m: 1 } : {}) })).filter((y) => y.s || (y.n && y.t));
    if (l.length) q.c = { l, w: clean(x.c.w, 40) || undefined };
  }
  if (Array.isArray(x.st?.l)) q.st = { u: clean(x.st.u, 60), t: +x.st.t || 0, l: x.st.l.slice(0, 6).filter(Array.isArray).map(([n, v]) => [clean(n, 30), +v || 0]) };
  const okImg = (n) => Number.isInteger(n) && n >= 0 && n < MAX_IMAGES;
  if (okImg(x.img)) q.img = x.img;
  if (q.k === "act" || q.k === "vote") return q;
  if (q.k === "cap") return q.img != null ? q : null;
  const strs = (a, n, len) => { const r = (Array.isArray(a) ? a : []).slice(0, n).map((t) => clean(t, len)).filter(Boolean); return r.length === n ? r : null; };
  if (q.k === "imp") { q.w = strs(x.w, 2, 30); return q.w ? q : null; }
  if (q.k === "fake") { q.m = clean(x.m, 30); q.r = strs(x.r, 3, 170); return q.m && q.r ? q : null; }
  if (!Array.isArray(x.o) || x.o.length < 2 || x.o.length > 6) return null;
  q.o = x.o.map((t) => clean(t, 180));
  if (q.k === "me" || q.k === "same") return q;
  if (Array.isArray(x.oi)) { if (x.oi.length !== x.o.length || !x.oi.every(okImg)) return null; q.oi = x.oi; }
  if (!Number.isInteger(x.a) || x.a < 0 || x.a >= q.o.length) return null;
  q.a = x.a;
  return q;
}
function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
