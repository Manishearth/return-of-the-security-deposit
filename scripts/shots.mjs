// Scene snapshots for art direction: renders moments (and the present-day house) to PNGs in a headless Edge or Chrome,
// from the checkout this script is in. Usage and options: docs/tools.md, or `node scripts/shots.mjs --help`.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { killByMarker, killTree, launch, sleep, within } from "./cdp.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SIZES = { phone: { width: 390, height: 844, scale: 2 }, desktop: { width: 1280, height: 720, scale: 1 } };
const HELP = `usage: node scripts/shots.mjs <moment|all|house ...> [options]
  moments: m1..m14, g1, g2, m10a (any built moment id), all (every moment), house (the present-day house)
  --vantages              also shoot every vantage of each scene
  --cam "x,y,z:lx,ly,lz"  also shoot from x,y,z looking at lx,ly,lz (repeatable); PLAN metres as in src/game
  --world                 read --cam as WORLD metres (as built, x and z x1.25) instead of plan
  --size phone|desktop    390x844 at scale 2, or 1280x720 (repeatable; default both)
  --q high|med|low        render quality (default high)
  --out <dir>             output directory (default shots/ in this checkout)
  --sheet                 also write <out>/<id>-sheet.png: every shot of the scene, labelled
  --ui                    capture the whole page with its UI (screenshot; may hang under SwiftShader, see docs)
  --debug                 print each scene's figures, lettered props, vantages, damage spot and lines as JSON
  --census                print each scene's triangle count at full and low quality (scripts/census.mjs)
  --check[=full]          run tsc --noEmit and solver/reach.ts (full: also contacts, walkthrough, enlarge-identity, check)
  --no-shots              render nothing (with --debug, --census or --check)
  --url http://host:port  use a running dev server instead of starting one
  --batch N               scenes per browser instance before it is restarted (default 6)
  --timeout S             seconds to wait for a scene to load and settle (default 60)`;

// ---------------------------------------------------------------- arguments

const args = process.argv.slice(2);
const opt = { ids: [], cams: [], sizes: [], world: false, vantages: false, sheet: false, ui: false, debug: false, census: false, check: null, shots: true, url: null, out: path.join(ROOT, "shots"), q: "high", fig: null, eyes: null, brows: null, batch: 6, timeout: 60 };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  const value = () => {
    if (i + 1 >= args.length) fail(`${a} needs a value`);
    return args[++i];
  };
  if (a === "--help" || a === "-h") (console.log(HELP), process.exit(0));
  else if (a === "--vantages") opt.vantages = true;
  else if (a === "--world") opt.world = true;
  else if (a === "--sheet") opt.sheet = true;
  else if (a === "--ui") opt.ui = true;
  else if (a === "--debug") opt.debug = true;
  else if (a === "--census") opt.census = true;
  else if (a === "--check" || a === "--check=fast") opt.check = "fast";
  else if (a === "--check=full") opt.check = "full";
  else if (a === "--no-shots") opt.shots = false;
  else if (a === "--cam") opt.cams.push(parseCam(value()));
  else if (a === "--size") {
    const s = value();
    if (!SIZES[s]) fail(`--size is phone or desktop, not "${s}"`);
    opt.sizes.push(s);
  } else if (a === "--q") {
    opt.q = value();
    if (!["high", "med", "low"].includes(opt.q)) fail(`--q is high, med or low`);
  } else if (a === "--out") opt.out = path.resolve(value());
  else if (a === "--fig") opt.fig = value();
  else if (a === "--eyes") opt.eyes = value();
  else if (a === "--brows") opt.brows = value();
  else if (a === "--url") opt.url = value().replace(/\/+$/, "");
  else if (a === "--batch") opt.batch = Math.max(1, Number(value()) || 6);
  else if (a === "--timeout") opt.timeout = Math.max(5, Number(value()) || 60);
  else if (a.startsWith("-")) fail(`unknown option ${a}\n\n${HELP}`);
  else opt.ids.push(a);
}
if (!opt.sizes.length) opt.sizes = ["phone", "desktop"];
// With --debug, stdout carries only the JSON; progress goes to stderr.
const printJson = (v) => process.stdout.write(`${JSON.stringify(v, null, 2)}
`);
if (opt.debug) console.log = console.error;
if (!opt.ids.length && !opt.check) fail(HELP);

function fail(message) {
  console.error(message);
  process.exit(2);
}

function parseCam(text) {
  const parts = text.split(":").map((s) => s.split(",").map(Number));
  if (parts.length !== 2 || parts.some((p) => p.length !== 3 || p.some((n) => !Number.isFinite(n)))) fail(`--cam is "x,y,z:lx,ly,lz", not "${text}"`);
  return { position: parts[0], lookAt: parts[1], text };
}

// ---------------------------------------------------------------- processes to clean up on any exit

const live = new Set();
const cleanups = new Set();
/** Browser profiles in use: a browser still running with one is killed, and the profile removed, on any exit. */
const profiles = new Set();
async function cleanUp() {
  for (const f of [...cleanups]) await f().catch(() => {});
  for (const c of live) killTree(c);
}
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(sig, async () => (await cleanUp(), process.exit(130)));
process.on("exit", () => {
  for (const c of live) killTree(c);
  for (const p of profiles) {
    killByMarker(p);
    try {
      fs.rmSync(p, { recursive: true, force: true });
    } catch {}
  }
});

const t = () => performance.now();
/** A file's path as given to the user: relative to where they are, unless that climbs out. */
const shown = (f) => {
  const r = path.relative(process.cwd(), f);
  return r.startsWith("..") || path.isAbsolute(r) ? f : r;
};
const secs = (ms) => `${(ms / 1000).toFixed(1)} s`;

// ---------------------------------------------------------------- checks and census (no browser)

function run(label, cmd, cmdArgs) {
  const t0 = t();
  const r = spawnSync(cmd, cmdArgs, { cwd: ROOT, encoding: "utf8", windowsHide: true, maxBuffer: 64 << 20 });
  const ok = r.status === 0;
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim();
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}  (${secs(t() - t0)})`);
  if (!ok) console.log(out.split("\n").slice(-25).map((l) => `      ${l}`).join("\n"));
  return { ok, out };
}

function checks(level) {
  const node = process.execPath;
  const list = [
    ["tsc --noEmit", node, ["node_modules/typescript/bin/tsc", "--noEmit"]],
    ["solver/reach.ts", node, ["--experimental-strip-types", "--no-warnings", "solver/reach.ts"]],
  ];
  if (level === "full") list.push(
    ["solver/contacts.ts", node, ["--experimental-strip-types", "--no-warnings", "solver/contacts.ts"]],
    ["solver/walkthrough.ts", node, ["--experimental-strip-types", "--no-warnings", "solver/walkthrough.ts"]],
    ["scripts/enlarge-identity.ts", node, ["--experimental-strip-types", "--no-warnings", "scripts/enlarge-identity.ts"]],
    ["solver/check.ts", node, ["--experimental-strip-types", "--no-warnings", "solver/check.ts"]],
  );
  console.log(`checks (${level}):`);
  let failed = 0;
  for (const [label, cmd, a] of list) if (!run(label, cmd, a).ok) failed++;
  console.log(failed ? `${failed} check(s) failed` : "all checks passed");
  return failed;
}

function census(ids) {
  const { ok, out } = run("census (scripts/census.mjs)", process.execPath, ["scripts/census.mjs"]);
  const lines = out.split("\n");
  if (ids.includes("all")) ids = lines.map((l) => /^(\S+)\s+full\s/.exec(l)?.[1]).filter(Boolean);
  for (const id of ids) {
    const i = lines.findIndex((l) => new RegExp(`^${id}\\s+full\\s`).test(l));
    if (i < 0) console.log(`  ${id}: not in the census`);
    else console.log(`  ${lines[i]}  (budget: under 35000 full, 22000 low)${/^\s/.test(lines[i + 1] ?? "") ? `\n  ${lines[i + 1]}` : ""}`);
  }
  if (!ok && !lines.some((l) => /OVER BUDGET/.test(l))) console.log(out);
}

// ---------------------------------------------------------------- the dev server

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

async function startServer() {
  const vite = path.join(ROOT, "node_modules/vite/bin/vite.js");
  if (!fs.existsSync(vite)) throw new Error(`No Vite in ${ROOT}/node_modules (run npm install in this checkout, or pass --url)`);
  const port = await freePort();
  const child = spawn(process.execPath, [vite, "--port", String(port), "--strictPort", "--host", "127.0.0.1"], { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], windowsHide: true, detached: process.platform !== "win32" });
  live.add(child);
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const url = `http://127.0.0.1:${port}`;
  const t0 = t();
  for (;;) {
    if (child.exitCode !== null) throw new Error(`Vite exited (code ${child.exitCode}):\n${log}`);
    if (t() - t0 > 60000) throw new Error(`Vite did not answer on ${url} within 60 s:\n${log}`);
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(2000) })).ok) break;
    } catch {}
    await sleep(300);
  }
  console.log(`dev server ${url} (pid ${child.pid}, from ${ROOT}) in ${secs(t() - t0)}`);
  return { url, stop: () => (killTree(child), live.delete(child)) };
}

// ---------------------------------------------------------------- in the page

// Default shots show the scene alone: the notebook column is folded away so the canvas fills the viewport.
const HIDE_UI = `
#notebook, .intro, .beat, .leave-btn, .tm-watch, .refusal { display: none !important; }
#app { grid-template-columns: minmax(0, 1fr) !important; grid-template-rows: minmax(0, 1fr) !important; }`;

async function openPage(b, base, size) {
  const s = SIZES[size];
  await b.call("Emulation.setDeviceMetricsOverride", { width: s.width, height: s.height, deviceScaleFactor: s.scale, mobile: false });
  // Still motion: tags glint and motes drift otherwise, and a still frame is how a settled scene is recognised.
  await b.call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await b.call("Page.enable");
  // Mark the page being left, so it is not mistaken for the new one before the navigation lands.
  await b.evaluate("window.__leaving = true").catch(() => {});
  const figParam = opt.fig ? `&fig=${encodeURIComponent(opt.fig)}` : "";
  const eyesParam = opt.eyes ? `&eyes=${encodeURIComponent(opt.eyes)}` : "";
  const browsParam = opt.brows ? `&brows=${encodeURIComponent(opt.brows)}` : "";
  await b.call("Page.navigate", { url: `${base}/?admin&sound=0&still&q=${opt.q}${figParam}${eyesParam}${browsParam}` });
  const t0 = t();
  for (;;) {
    const ready = await b.evaluate("!window.__leaving && document.readyState === 'complete' && (window.deposit ? (window.deposit.show ? 'ok' : 'old') : '')").catch(() => "");
    if (ready === "ok") break;
    if (ready === "old") throw Object.assign(new Error("This checkout's src/main.ts has no deposit.show/lookFrom/debug hooks (they came with scripts/shots.mjs; see docs/tools.md)"), { fatal: true });
    if (t() - t0 > opt.timeout * 1000) throw new Error(`The page did not start within ${opt.timeout} s (no window.deposit.show: is this checkout's src/main.ts new enough? see docs/tools.md)`);
    await sleep(250);
  }
  if (!opt.ui) await b.evaluate(`(() => { const s = document.createElement("style"); s.textContent = ${JSON.stringify(HIDE_UI)}; document.head.append(s); })()`);
  else await b.evaluate(`document.querySelector(".intro button")?.click()`);
}

/** Frames until two in a row come out the same (textures and shadows are in), after at least a second. */
async function settle(b) {
  const ok = await b.evaluate(`(async () => {
    const t0 = performance.now();
    let last = "", same = 0;
    await new Promise((r) => setTimeout(r, 1000));
    while (performance.now() - t0 < ${opt.timeout * 1000}) {
      await new Promise((r) => setTimeout(r, 300));
      const s = deposit.viewer.capture();
      if (s === last) { if (++same >= 2) return true; } else same = 0;
      last = s;
    }
    return false;
  })()`, opt.timeout * 1000 + 15000);
  if (!ok) console.log(`    (the frame never settled within ${opt.timeout} s; shooting anyway)`);
}

async function grab(b) {
  if (opt.ui) {
    const r = await within(20000, b.call("Page.captureScreenshot", { format: "png" }, 20000), "Page.captureScreenshot (with --ui; it can hang on WebGL under SwiftShader)");
    return Buffer.from(r.data, "base64");
  }
  const url = await b.evaluate("deposit.viewer.capture()");
  return Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
}

/** Whether a shot looks like a scene: not black, not one flat colour (the pale fade). */
async function judge(file) {
  const { default: sharp } = await import("sharp");
  const st = await sharp(file).stats();
  const mean = st.channels.slice(0, 3).reduce((n, c) => n + c.mean, 0) / 3;
  const spread = Math.max(...st.channels.slice(0, 3).map((c) => c.stdev));
  const meta = await sharp(file).metadata();
  const warn = mean < 12 ? "  WARNING: nearly black" : spread < 6 ? "  WARNING: nearly one flat colour" : "";
  return `${meta.width}x${meta.height}${warn}`;
}

// ---------------------------------------------------------------- shooting

async function shootScene(b, base, id, size, shots) {
  const t0 = t();
  await openPage(b, base, size);
  const exists = await b.evaluate(`deposit.show(${JSON.stringify(id)})`);
  if (!exists) throw new Error(`No built scene "${id}"`);
  await settle(b);
  const loaded = t() - t0;
  const dir = path.join(opt.out, id);
  fs.mkdirSync(dir, { recursive: true });
  const take = async (label) => {
    const file = path.join(dir, `${size}-${label}.png`);
    fs.writeFileSync(file, await grab(b));
    shots.push({ id, size, label, file });
    console.log(`    ${shown(file)}  ${await judge(file)}`);
  };
  await take("arrival");
  const vantages = opt.vantages ? await b.evaluate(`(${JSON.stringify(id)} === "house" ? deposit.game.house.scene : deposit.game.chapters.flatMap((c) => c.items).find((i) => i.id === ${JSON.stringify(id)})).vantages.map((v) => ({ id: v.id, position: v.position, lookAt: v.lookAt }))`) : [];
  for (const v of vantages) {
    await b.evaluate(`deposit.lookFrom(${JSON.stringify(v.position)}, ${JSON.stringify(v.lookAt)}, true, ${JSON.stringify(id)})`);
    await settle(b);
    await take(`v-${v.id.replace(/[^\w.-]+/g, "_")}`);
  }
  for (const [i, c] of opt.cams.entries()) {
    await b.evaluate(`deposit.lookFrom(${JSON.stringify(c.position)}, ${JSON.stringify(c.lookAt)}, ${opt.world}, ${JSON.stringify(id)})`);
    await settle(b);
    await take(`cam${i + 1}`);
  }
  console.log(`  ${id} ${size}: loaded in ${secs(loaded)}, ${1 + vantages.length + opt.cams.length} shot(s) in ${secs(t() - t0)}`);
}

async function sheet(id, shots) {
  const { default: sharp } = await import("sharp");
  const H = 360, LABEL = 28, GAP = 8, MAX_W = 1920;
  const tiles = [];
  for (const s of shots) {
    const img = sharp(s.file).resize({ height: H });
    const buf = await img.png().toBuffer();
    const { width } = await sharp(buf).metadata();
    const camText = s.label.startsWith("cam") ? ` ${opt.cams[Number(s.label.slice(3)) - 1].text}${opt.world ? " world" : " plan"}` : "";
    const text = `${s.size} ${s.label}${camText}`.replace(/[&<>]/g, "");
    const label = Buffer.from(`<svg width="${width}" height="${LABEL}"><rect width="100%" height="100%" fill="#222"/><text x="6" y="19" font-family="sans-serif" font-size="15" fill="#fff">${text}</text></svg>`);
    tiles.push({ buf, width, label, size: s.size });
  }
  let x = GAP, y = GAP, rowH = H + LABEL, width = 0;
  const parts = [];
  for (const tile of tiles) {
    // Each size starts a new row.
    if (x > GAP && (x + tile.width + GAP > MAX_W || tile.size !== tiles[tiles.indexOf(tile) - 1]?.size)) (x = GAP, y += rowH + GAP);
    parts.push({ input: tile.buf, left: x, top: y }, { input: tile.label, left: x, top: y + H });
    x += tile.width + GAP;
    width = Math.max(width, x);
  }
  const file = path.join(opt.out, `${id}-sheet.png`);
  await sharp({ create: { width, height: y + rowH + GAP, channels: 3, background: "#444" } }).composite(parts).png().toFile(file);
  console.log(`  sheet ${shown(file)}`);
}

// ---------------------------------------------------------------- main

let failed = 0;
try {
  if (opt.check) failed += checks(opt.check);
  const wantsBrowser = opt.ids.length && (opt.shots || opt.debug);
  if (opt.census && opt.ids.length) census(opt.ids);
  if (wantsBrowser) {
    const server = opt.url ? { url: opt.url, stop: () => {} } : await startServer();
    cleanups.add(async () => server.stop());
    let browser = null;
    let used = 0;
    const fresh = async () => {
      if (browser) await browser.close();
      cleanups.delete(browser?.close);
      profiles.delete(browser?.profile);
      browser = await launch({ log: (s) => console.log(s) });
      cleanups.add(browser.close);
      profiles.add(browser.profile);
      used = 0;
      return browser;
    };
    try {
      await fresh();
      // Expand "all" from the game itself.
      if (opt.ids.includes("all")) {
        await openPage(browser, server.url, opt.sizes[0]);
        const all = await browser.evaluate(`deposit.game.chapters.flatMap((c) => c.items).filter((i) => "rooms" in i).map((i) => i.id)`);
        opt.ids = [...new Set(opt.ids.flatMap((id) => (id === "all" ? all : [id])))];
        used++;
      }
      if (opt.debug) {
        await openPage(browser, server.url, opt.sizes[0]);
        used++;
        const out = {};
        for (const id of opt.ids) out[id] = await browser.evaluate(`(() => { console.table = () => {}; console.log = () => {}; return deposit.debug(${JSON.stringify(id)}); })()`);
        printJson(out);
      }
      if (opt.shots) {
        fs.mkdirSync(opt.out, { recursive: true });
        for (const id of opt.ids) {
          const shots = [];
          const t0 = t();
          for (const size of opt.sizes) {
            if (used >= opt.batch) await fresh();
            used++;
            try {
              await shootScene(browser, server.url, id, size, shots);
            } catch (e) {
              if (e.fatal) throw e;
              failed++;
              console.log(`  FAILED ${id} ${size}: ${e.message}`);
              await fresh(); // a hung or broken page: start clean
            }
          }
          console.log(`${id}: ${shots.length} shot(s) in ${secs(t() - t0)}`);
          if (opt.sheet && shots.length) await sheet(id, shots);
        }
      }
    } finally {
      if (browser) await browser.close();
      server.stop();
      cleanups.clear();
    }
  }
} catch (e) {
  failed++;
  console.error(`error: ${e.message}`);
} finally {
  await cleanUp();
}
// Exit outright: a handle left open by the browser or the server must not keep the run alive.
process.exit(failed ? 1 : 0);
