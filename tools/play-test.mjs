#!/usr/bin/env node
// Plays the built game in Chromium: node tools/play-test.mjs [--shots <folder>] [--only <part>]
// Parts: win, lose, menu, touch, keys, framed. Needs Playwright, found by import or by IMD_PLAYWRIGHT (the path to its
// index.mjs); install it outside the repository. The server adds one line to game.js so the test can read the state; every
// move is a real pointer, touch or key event. dist/ itself is not changed.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const arg = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist"), shots = arg("--shots"), only = arg("--only");
const { chromium } = await import(process.env.IMD_PLAYWRIGHT ? pathToFileURL(process.env.IMD_PLAYWRIGHT).href : "playwright");
if (shots) mkdirSync(shots, { recursive: true });

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp" };
const HOOK = `window.__t={get s(){return {state,stage,W,H,T,cool,scopeIn,aim:{x:aim.x,y:aim.y},hams:hams.map(h=>{const p=proj(h.x,h.z),u=G.unit*p.s*h.size;return {x:p.x,y:p.y-.42*u,ritual:h.state==='ritual',size:h.size}}),
  coins:coins.filter(q=>q.t>=1).map(coinPos),coinN,done:[...done],lens,hits,shots,births,playT,hp:boss?boss.hp:null,
  boss:boss?{st:boss.st,phase:boss.phase,t:boss.t,warn:boss.warn,box:bossBox(),hand:handPos(bossBox()),lane:boss.lane,jars:boss.jars.map(jarPos)}:null,bfly:bfly&&{x:bfly.x,y:bfly.y},auto}},crowd(n){while(hams.length<n)hams.push(newHam(rand(-.8,.8),rand(.2,1.2),1));},LEVELS};\n})();`;
// Software rendering is slow, so the test draws one frame in six; the game still updates on every one.
const THIN = ["update(dt); render();", "update(dt); if(!((window.__n=(window.__n||0)+1)%6))render();"];
const server = http.createServer((q, r) => {
  const path = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname)).replace(/^\/sub\/path/, "");
  if (path === "/frame") { r.writeHead(200, { "content-type": "text/html" }); return r.end('<body style="margin:0"><iframe sandbox="allow-scripts" src="/sub/path/" style="border:0;width:100vw;height:100vh"></iframe>'); }
  const f = join(dist, path.endsWith("/") ? path + "index.html" : path);
  if (!f.startsWith(dist) || !existsSync(f)) { r.writeHead(404); return r.end(); }
  let body = readFileSync(f);
  if (path === "/src/game.js") body = body.toString().replace(THIN[0], () => THIN[1]).replace(/\}\)\(\);\s*$/, () => HOOK);
  r.writeHead(200, { "content-type": TYPES[extname(f)] || "application/octet-stream" }); r.end(body);
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${server.address().port}/sub/path/`;
const browser = await chromium.launch({ args: ["--no-sandbox"] });
let failed = 0;
const check = (name, ok, more = "") => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${more ? "  " + more : ""}`); };

async function open(size, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, ...opts.ctx }), page = await ctx.newPage(), bad = [];
  page.on("pageerror", (e) => bad.push("error: " + e.message)); page.on("console", (m) => { if (m.type() === "error") bad.push("console: " + m.text()); });
  page.on("request", (q) => { if (!q.url().startsWith(base) && !/^(data|blob):/.test(q.url())) bad.push("request: " + q.url()); });
  page.on("response", (q) => { if (q.status() >= 400) bad.push(q.status() + " " + q.url()); });
  if (!opts.bare) await page.addInitScript(() => { const log = []; Object.assign(window, { __log: log, PlayToEarn: Object.fromEntries(["start", "coin", "task", "end"].map((k) => [k, () => log.push(k)])) }); });
  await page.goto(base); await page.waitForFunction(() => window["__t"]);
  return { page, bad, ctx, s: () => page.evaluate(() => window["__t"].s), log: () => page.evaluate(() => window["__log"]) };
}
const count = (log, k) => log.filter((x) => x === k).length;

// A player with a mouse: shoots, sweeps coins, and answers each attack the way the game asks.
async function play(g, o = {}) {
  const { page } = g, seen = new Set(), t0 = Date.now(); let streakMiss = 0;
  const shot = async (n) => { if (shots && !seen.has(n)) { seen.add(n); await page.screenshot({ path: join(shots, `${o.name}-${n}.png`) }); } };
  for (;;) {
    const s = await g.s(); if (s.state === "won" || s.state === "lost") return s;
    if (Date.now() - t0 > (o.max || 110) * 1000) throw new Error("the round did not end: " + JSON.stringify({ ...s, hams: s.hams.length, coins: s.coins.length }));
    if (s.state !== "play" || s.scopeIn < 0.9) { await page.waitForTimeout(60); continue; }
    const fireAt = async (x, y) => { await page.mouse.move(x, y); await page.waitForTimeout(70); await page.mouse.down(); await page.mouse.up(); };
    const sweep = async () => { const c = s.coins.sort((a, b) => Math.hypot(a.x - s.aim.x, a.y - s.aim.y) - Math.hypot(b.x - s.aim.x, b.y - s.aim.y))[0]; if (c) await page.mouse.move(c.x, c.y); await page.waitForTimeout(120); };
    if (s.stage === "floor") {
      if (s.playT > 1.2) await shot("floor");
      if (o.idle) { await page.waitForTimeout(150); continue; }
      if (s.coins.length && (s.cool > 0.05 || s.hams.length < 3)) { await sweep(); continue; }
      if (s.bfly && s.bfly.x > 60 && s.bfly.x < s.W - 60 && !s.auto) { await fireAt(s.bfly.x, s.bfly.y); continue; }
      const h = s.hams.find((q) => q.ritual) || s.hams.filter((q) => q.size >= 0.6)[0] || s.hams[0]; if (h && s.cool <= 0.03) await fireAt(h.x, h.y); else await page.waitForTimeout(25);
      continue;
    }
    const b = s.boss;
    if (!b) { await shot("spoils"); await sweep(); continue; }
    if (o.passive) { if (b.st === "throw" || b.st === "slam") await shot("passive-" + b.st); if (s.lens < 3) await shot("cracked"); await page.waitForTimeout(80); continue; }
    if (b.st === "slam" && b.lane) {
      if (b.t > b.warn * 0.45) await shot("slam");
      const { x, w } = b.lane; if (Math.abs(s.aim.x - x) < w / 2 + 20) await page.mouse.move(x < s.W / 2 ? x + w / 2 + 50 : x - w / 2 - 50, s.H * 0.6);
      await page.waitForTimeout(60); continue;
    }
    if (b.jars.length) { if (b.jars[0].k > 0.45) { await shot("jar"); if (s.cool <= 0.03) { const j = (await g.s()).boss?.jars[0]; if (j) await fireAt(j.x, j.y); } } await page.waitForTimeout(30); continue; }
    if (b.st === "throw" && b.t > b.warn * 0.5) await shot("throw");
    if (b.st === "open") { if (b.t > 0.35) await shot("open"); if (s.cool <= 0.03) await fireAt(b.box.x, b.box.y - b.box.u * (streakMiss++ % 3 ? 0.31 : 0.55)); else await page.waitForTimeout(20); continue; }
    if (s.coins.length && b.st !== "enter") { await sweep(); continue; }
    if (b.st === "enter" && b.t > 1.4) await shot("enter");
    await page.waitForTimeout(50);
  }
}
const parts = {
  async win() {
    for (const [i, size] of [[0, [1280, 800]], [1, [1280, 800]], [2, [1024, 700]], [3, [1440, 900]]]) {
      if (arg("--level") && +arg("--level") !== i + 1) continue;
      const g = await open(size); await g.page.locator(".card").nth(i).click({ force: true }); await g.page.click("#start", { force: true });
      const s = await play(g, { name: "level" + (i + 1) }); await g.page.waitForSelector("#end:not([hidden])"); const log = await g.log();
      if (shots) { await g.page.waitForTimeout(400); await g.page.screenshot({ path: join(shots, `level${i + 1}-end.png`) }); }
      check(`level ${i + 1} is won`, s.state === "won", `${s.playT.toFixed(0)} s, ${s.lens} lenses, coins ${s.coinN}, tasks ${s.done.length} (${s.done.join(" ")})`);
      check(`level ${i + 1} reports`, log[0] === "start" && log.at(-1) === "end" && count(log, "start") === 1 && count(log, "end") === 1 && count(log, "coin") === s.coinN && count(log, "task") === s.done.length, `start 1, coin ${count(log, "coin")}, task ${count(log, "task")}, end 1`);
      check(`level ${i + 1} end screen counts`, (await g.page.textContent("#endCoins")) === `${s.coinN} of 50` && (await g.page.textContent("#endTasks")) === `${s.done.length} of 10`);
      if (i === 0) {
        await g.page.click("#next"); await g.page.waitForFunction(() => window["__t"].s.state === "play"); const l2 = await g.log(), n = await g.s();
        check("next level starts a clean round", count(l2, "start") === 2 && n.done.length === 0 && n.coinN === 0 && n.lens === 3 && n.hams.length === 18);
        await g.page.click("#homeBtn"); const l3 = await g.log(); check("leaving for the menu ends the round once", count(l3, "end") === 2 && await g.page.isVisible("#title"));
      }
      check(`level ${i + 1} has no errors or requests`, g.bad.length === 0, g.bad.join("; ")); await g.ctx.close();
    }
  },
  async lose() {
    const g = await open([1280, 800], { bare: true }); await g.page.click("#start", { force: true });
    const s = await play(g, { name: "lose", passive: true }); await g.page.waitForSelector("#end:not([hidden])");
    if (shots) { await g.page.waitForTimeout(300); await g.page.screenshot({ path: join(shots, "lose-end.png") }); }
    check("three landed attacks lose the round, without PlayToEarn on the page", s.state === "lost" && s.lens === 0 && (await g.page.textContent("#endTitle")) === "Lenses broken" && !g.bad.length, g.bad.join("; "));
    await g.page.click("#again"); await g.page.waitForFunction(() => window["__t"].s.state === "play");
    await g.page.evaluate(() => window["__t"].crowd(60)); await g.page.waitForSelector("#end:not([hidden])");
    check("sixty snacks still end the round as Overrun", (await g.page.textContent("#endTitle")) === "Overrun"); await g.ctx.close();
  },
  async menu() {
    const g = await open([1280, 800]); await g.page.click("#start", { force: true }); await g.page.waitForTimeout(700); await g.page.click("#homeBtn");
    check("leaving during the intro reports start then end", (await g.log()).join() === "start,end"); await g.page.click("#start", { force: true });
    await g.page.waitForFunction(() => window["__t"].s.state === "play", null, { timeout: 15000 }); await g.page.keyboard.press("m");
    check("M turns the sound off", (await g.page.textContent("#mute")) === "Turn sound on"); await g.ctx.close();
  },
  async keys() {
    const g = await open([1024, 700]); await g.page.waitForTimeout(200);
    for (let i = 0; i < 9 && !(await g.page.evaluate(() => document.activeElement?.id === "start")); i++) await g.page.keyboard.press("Tab");
    await g.page.keyboard.press("Enter"); await g.page.waitForFunction(() => window["__t"].s.scopeIn >= 0.9, null, { timeout: 15000 });
    const a = await g.s(); await g.page.keyboard.down("ArrowLeft"); await g.page.waitForTimeout(350); await g.page.keyboard.up("ArrowLeft"); await g.page.waitForTimeout(150); await g.page.keyboard.press("Space"); const b = await g.s();
    check("keyboard starts, aims and fires", b.aim.x < a.aim.x - 60 && b.cool > 0, `aim ${a.aim.x.toFixed(0)} to ${b.aim.x.toFixed(0)}`); await g.ctx.close();
  },
  async touch() {
    const g = await open([390, 844], { ctx: { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } }), cdp = await g.ctx.newCDPSession(g.page);
    if (shots) await g.page.screenshot({ path: join(shots, "touch-title.png") });
    const box = await g.page.locator("#start").boundingBox(); check("start is on the first phone screen", !!box && box.y + box.height < 844, `bottom at ${box && (box.y + box.height).toFixed(0)}`);
    await g.page.tap("#start"); await g.page.waitForFunction(() => window["__t"].s.scopeIn >= 0.9, null, { timeout: 15000 });
    const p = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    let s = await g.s(); const c = s.coins[0]; await p("touchStart", c.x - 40, c.y); for (let i = 0; i < 9; i++) { await p("touchMove", c.x - 40 + i * 10, c.y); await g.page.waitForTimeout(16); } await p("touchEnd"); await g.page.waitForTimeout(250);
    s = await g.s(); check("a finger drag collects coins", s.coinN > 0, `coins ${s.coinN}`); if (shots) await g.page.screenshot({ path: join(shots, "touch-floor.png") });
    const t0 = Date.now(), seen = new Set();
    while (Date.now() - t0 < 100000) {
      s = await g.s(); if (s.state !== "play") break; const b = s.boss;
      if (shots && b && !seen.has(b.st) && b.t > (b.st === "enter" ? 1.5 : 0.6)) { seen.add(b.st); await g.page.screenshot({ path: join(shots, `touch-${b.st}.png`) }); }
      let q = null; if (!b) q = s.stage === "floor" ? s.hams[0] : s.coins[0];
      else if (b.lane) { if (Math.abs(s.aim.x - b.lane.x) < b.lane.w / 2 + 10) q = { x: b.lane.x < 195 ? b.lane.x + b.lane.w / 2 + 25 : b.lane.x - b.lane.w / 2 - 25, y: 520 }; }
      else if (b.jars.length) q = b.jars[0].k > 0.35 ? b.jars[0] : null; else if (b.st === "open") q = { x: b.box.x, y: b.box.y - b.box.u * 0.45 };
      if (q && (s.cool <= 0 || (b && b.lane))) { await p("touchStart", q.x, q.y); await p("touchEnd"); } await g.page.waitForTimeout(40);
    }
    check("a phone round can be won by tapping", s.state === "won", `${s.playT.toFixed(0)} s, ${s.lens} lenses`); await g.page.waitForSelector("#end:not([hidden])"); await g.page.waitForTimeout(300);
    if (shots) await g.page.screenshot({ path: join(shots, "touch-end.png") });
    check("the end screen does not scroll sideways", await g.page.evaluate(() => { const e = document.getElementById("end"); return !!e && e.scrollWidth <= e.clientWidth; })); check("phone round has no errors", !g.bad.length, g.bad.join("; ")); await g.ctx.close();
  },
  async framed() {
    const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }), bad = []; page.on("pageerror", (e) => bad.push(e.message));
    await page.goto(new URL("/frame", base).href); const f = page.frames()[1]; await f.waitForFunction(() => window["__t"]); await f.click("#start", { force: true });
    await f.waitForFunction(() => window["__t"].s.state === "play", null, { timeout: 15000 }); check("runs in a sandboxed frame without storage", !bad.length, bad.join("; ")); await page.close();
  },
};
await Promise.all(Object.entries(parts).filter(([k]) => !only || only.split(",").includes(k)).map(([k, f]) => f().catch((e) => check(k, false, e.message.split("\n")[0]))));
await browser.close(); server.close(); process.exit(failed ? 1 : 0);
