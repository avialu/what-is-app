import {readFileSync as r,writeFileSync as w} from "fs";import {transformSync as t} from "esbuild";import {createHash} from "crypto";
// the questions of a long chat are built in a Web Worker: its own small script, at an address that changes with its content
const maker=t(`(()=>{${r("src/chat.js","utf8")}\n${r("src/questions.js","utf8")}})()`,{minify:true,charset:"utf8",target:"es2022"}).code;
w("src/questions.txt",maker);
const makerUrl=`/questions-${createHash("sha256").update(maker).digest("hex").slice(0,16)}.js`;
// GSAP moves things. Its own minified file goes in as it is, with its license line
const gsap=r("node_modules/gsap/dist/gsap.min.js","utf8").replace(/\/\/# sourceMappingURL.*/,"");
const js=gsap+"\n"+t(`(()=>{${r("src/chat.js","utf8")}\n${r("src/icons.js","utf8")}\n${r("src/motion.js","utf8")}\n${r("src/app.js","utf8")}})()`,{minify:true,charset:"utf8",target:"es2022",define:{QUESTIONS_URL:JSON.stringify(makerUrl)}}).code.replace(/<\/script/g,"<\\/script");
const css=t(r("src/fonts.css","utf8")+r("src/style.css","utf8"),{loader:"css",minify:true}).code;
w("src/index.html",`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><!--sha256-${createHash("sha256").update(js).digest("base64")}--><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#ff6a55"><title>What is app?‎</title><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icons/icon-180.png"><meta name="apple-mobile-web-app-title" content="What is app?"><meta name="mobile-web-app-capable" content="yes"><!--og--><link rel="icon" href="data:,"><style>${css}</style></head><body><div id="tank" aria-hidden="true"></div><div id="bg" aria-hidden="true"></div><div id="net" role="status" hidden>החיבור נפל, מתחבר שוב…</div><main id="app"></main><div id="toast" role="status"></div><script>${js}</script></body></html>`);
