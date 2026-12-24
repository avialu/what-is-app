// What the server refuses: oversized uploads (also without a declared size), files that aren't pictures, strangers, and scripts that aren't ours.
// Run against: npm run dev
const B = process.env.BASE || "http://127.0.0.1:8787";
const ok = (c, t) => { console.log(c ? "ok  " : "FAIL", t); if (!c) process.exitCode = 1; };
const { code, hostKey } = await (await fetch(B + "/api/room", { method: "POST", body: JSON.stringify({ title: "t", members: ["דנה", "יוסי"], questions: [{ k: "vote", q: "q" }] }) })).json();
const jpg = (n) => { const b = new Uint8Array(n); b[0] = 0xff; b[1] = 0xd8; return b; };
const stream = (n) => new ReadableStream({ start(c) { for (let i = 0; i < n; i += 50_000) c.enqueue(jpg(50_000)); c.close(); } });
const put = (path, body, headers = { "x-host": hostKey }) => fetch(`${B}/api/room/${code}/${path}`, { method: "PUT", headers, body, duplex: "half" }).then((r) => r.status, () => "cut");
ok((await put("img/0", jpg(300_000))) === 200, "a picture of a normal size goes in");
ok((await put("img/1", jpg(400_001))) === 413, "a picture that is too big is refused");
const s = await put("img/1", stream(5_000_000)); ok(s === 413 || s === "cut", "also when its size isn't declared: " + s);
// wrangler dev sometimes loses its connection after the cut above ("Network connection lost"), so a request that never arrived is sent once more
let junk = await put("img/1", new Uint8Array(2000)); if (junk === "cut" || junk >= 500) junk = await put("img/1", new Uint8Array(2000));
ok(junk === 400, "a file that isn't a picture is refused");
ok((await put("img/1", jpg(2000), { "x-host": "guess" })) === 403, "only the host sends pictures of the game");
ok((await put("face", jpg(2000), { "x-player": "guess" })) === 403, "only players send profile pictures");
ok((await put("face", jpg(400_001), { "x-host": hostKey, "x-bg": "1" })) === 413, "the group picture has a limit too");
ok((await fetch(B + "/api/room", { method: "POST", body: "x".repeat(1_500_001) })).status === 413, "a game that is too big is refused");
ok((await fetch(B + "/api/room", { method: "POST", body: "{" })).status === 400, "a broken game is refused");
ok((await fetch(`${B}/api/room/${code}/info`)).ok, "and the room is still fine");
const page = await fetch(`${B}/r/${code}`), csp = page.headers.get("content-security-policy"), html = await page.text();
const { createHash } = await import("crypto");
const hash = createHash("sha256").update(/<script>([\s\S]*)<\/script>/.exec(html)[1]).digest("base64");
ok(csp.includes(`script-src 'sha256-${hash}'`) && !/script-src[^;]*unsafe/.test(csp), "the page runs only its own script");
ok(!/https?:\/\/(?!127)[\w.]+/.test(csp), "and loads nothing from other sites");
