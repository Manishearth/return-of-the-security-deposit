// A headless Edge or Chrome driven over the DevTools protocol, with no dependencies (Node's own WebSocket and fetch).
// Used by scripts/shots.mjs. Each browser gets a throwaway profile under the OS temp dir, deleted when it is closed.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CANDIDATES = [
  process.env.SHOTS_BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Google/Chrome/Application/chrome.exe"),
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/microsoft-edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Reject after `ms` with a message saying what was being waited for. */
export function within(ms, promise, what) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => (timer = setTimeout(() => reject(new Error(`Timed out after ${ms / 1000} s: ${what}`)), ms))),
  ]).finally(() => clearTimeout(timer));
}

/** Kill a process and everything it started (a browser or Vite leaves helpers otherwise). */
export function killTree(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true, timeout: 5000 });
  else {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      child.kill("SIGKILL");
    }
  }
}

/**
 * Kill every process whose command line names `marker` (a browser's profile dir). On Windows msedge.exe hands off to
 * a new process and exits, so the browser is not the child that was started: it is found by its profile instead.
 */
export function killByMarker(marker) {
  if (process.platform === "win32") {
    const ps = `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -and $_.CommandLine.Contains('${marker.replace(/'/g, "''")}') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`;
    spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { stdio: "ignore", windowsHide: true, timeout: 5000 });
  } else spawnSync("pkill", ["-9", "-f", marker], { stdio: "ignore" });
}

function findBrowser() {
  const found = CANDIDATES.find((p) => fs.existsSync(p));
  if (!found) throw new Error(`No Edge or Chrome found; set SHOTS_BROWSER to a Chromium-based browser's executable. Tried:\n  ${CANDIDATES.join("\n  ")}`);
  return found;
}

/**
 * Start a headless browser and attach to its page. Returns { call, evaluate, close }; close() kills the browser and
 * deletes its profile. `log` gets one line per browser start.
 */
export async function launch({ log = () => {} } = {}) {
  const exe = findBrowser();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "obra-shots-"));
  const args = [
    "--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--mute-audio",
    "--hide-scrollbars", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
    // A shell that is itself sandboxed cannot start the browser's own sandbox: SHOTS_NO_SANDBOX=1 turns it off.
    ...(process.env.SHOTS_NO_SANDBOX === "1" ? ["--no-sandbox"] : []),
    `--user-data-dir=${profile}`, "--remote-debugging-port=0", "about:blank",
  ];
  const child = spawn(exe, args, { windowsHide: true, stdio: "ignore", detached: process.platform !== "win32" });
  let ws = null;
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    // Ask the browser to quit, then make sure: the launcher, and anything left running with this profile.
    try {
      if (ws?.readyState === 1) {
        ws.send(JSON.stringify({ id: 1e9, method: "Browser.close" }));
        await sleep(500);
      }
      ws?.close();
    } catch {}
    killTree(child);
    killByMarker(profile);
    // The profile is held open for a moment after the browser dies.
    for (let i = 0; i < 20; i++) {
      try {
        fs.rmSync(profile, { recursive: true, force: true });
        break;
      } catch {
        await sleep(250);
      }
    }
  };
  try {
    // The browser writes the port it chose into the profile.
    const portFile = path.join(profile, "DevToolsActivePort");
    let port = null;
    for (let i = 0; i < 80 && !port; i++) {
      await sleep(250);
      try {
        port = Number(fs.readFileSync(portFile, "utf8").split("\n")[0]) || null;
      } catch {}
    }
    if (!port) throw new Error(`Browser did not open a DevTools port within 20 s: ${exe}`);
    let page = null;
    for (let i = 0; i < 40 && !page; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2000) })).json();
        page = list.find((p) => p.type === "page");
      } catch {}
      if (!page) await sleep(250);
    }
    if (!page) throw new Error("Browser has no page to attach to");
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await within(10000, new Promise((r, j) => (ws.addEventListener("open", r, { once: true }), ws.addEventListener("error", j, { once: true }))), "DevTools websocket");
    log(`browser ${path.basename(exe)}, DevTools port ${port}, profile ${profile}`);
  } catch (e) {
    await close();
    throw e;
  }
  let seq = 0;
  const waiting = new Map();
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    const w = waiting.get(m.id);
    if (!w) return;
    waiting.delete(m.id);
    if (m.error) w.reject(new Error(`${w.method}: ${m.error.message}`));
    else w.resolve(m.result);
  });
  ws.addEventListener("close", () => {
    for (const w of waiting.values()) w.reject(new Error(`${w.method}: browser connection closed`));
    waiting.clear();
  });
  /** One DevTools command, with a timeout. */
  const call = (method, params = {}, ms = 30000) =>
    within(ms, new Promise((resolve, reject) => {
      const id = ++seq;
      waiting.set(id, { resolve, reject, method });
      ws.send(JSON.stringify({ id, method, params }));
    }), method);
  /** Evaluate an expression in the page (awaiting a promise), returning its value; page errors are thrown. */
  const evaluate = async (expression, ms = 30000) => {
    const r = await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, ms);
    if (r.exceptionDetails) throw new Error(`In page: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result.value;
  };
  return { call, evaluate, close, profile };
}
