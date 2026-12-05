# Tools

## Scene snapshots: `scripts/shots.mjs`

Renders moments, and the present-day house, to PNG files in a headless Edge or Chrome. It works from any checkout of
this repository (a git worktree too): it starts its own Vite dev server from the checkout the script is in, on a free
port, and stops it afterwards. It needs that checkout's `node_modules` (sharp and vite are already dev dependencies;
nothing else is installed) and the page hooks below in its `src/main.ts`.

```
node scripts/shots.mjs <moment|all|house ...> [options]
node scripts/shots.mjs m1 m9 --vantages --sheet --census
node scripts/shots.mjs house m10 --cam "4.5,1.6,2.3:3.9,1.1,6.5" --size desktop
node scripts/shots.mjs m4 --debug --no-shots > m4.json
node scripts/shots.mjs --check            (or --check=full)
```

Scenes: any built moment id (`m1`..`m14`, `g1`, `g2`, `m10a`), `all` for every moment, `house` for the present-day
house. For each scene and size it writes, under `--out` (default `shots/` in the checkout, which git ignores):

- `<id>/<size>-arrival.png`: what the player sees on entering the moment from the file (the damage spot's stand,
  turned to its look, exactly as `go(id, "file")` places them). For `house`, its start vantage.
- `<id>/<size>-v-<vantage>.png` with `--vantages`: every vantage of the scene (its `position` and `lookAt` from
  src/game, as built), the eye exactly there (no clear-spot search, no pitch limit), upstairs, on the roof or in the
  basement alike.
- `<id>/<size>-cam<N>.png` with `--cam "x,y,z:lx,ly,lz"` (repeatable): the eye at x,y,z looking at lx,ly,lz.
  **These are PLAN metres**, as written in src/game, the numbers an author reads in the source. The house is built
  1.25 times bigger on plan (x and z; heights never change; src/game/enlarge.ts), so the position is grown with
  `growPoint` and the point looked at with `growAt` (it moves with a figure or loose prop it is on, so a plan point on
  someone's face stays on it). Pass `--world` to give WORLD metres (as built, what `deposit.viewer.pose()` and the
  page's `deposit.game` report) instead.
- `<id>-sheet.png` with `--sheet`: every shot of the scene on one contact sheet, labelled, one row per size.

Options:

| option | |
|---|---|
| `--size phone` / `--size desktop` | 390x844 at device scale 2 (a 780x1688 PNG) or 1280x720; repeatable, default both |
| `--q high\|med\|low` | render quality, as the page's `?q=` (default high: shadows and the full ink pass) |
| `--ui` | capture the whole page with its UI (the notebook tabs, the Leave button) by DevTools screenshot, instead of the scene canvas alone. Worked here with headless Edge; if a screenshot hangs on WebGL it gives up after 20 s with an error, and the default (canvas) shots still work |
| `--debug` | print, as JSON on stdout (progress goes to stderr), each scene's figures (id, plan and world position, facing, the keys its pose sets in src/viewer/poses), the props that carry words, marks, decals, paper or damage (id, plan and world position, size, text, mark, damage), its vantages (plan and world), the damage spot it is entered from, and the overheard lines (src/game/said.ts) |
| `--census` | the scenes' triangle counts at full and low quality (runs scripts/census.mjs; budget: under 35,000 full and 22,000 low) |
| `--check` | `tsc --noEmit` and solver/reach.ts, a PASS/FAIL line each; `--check=full` adds solver/contacts.ts, solver/walkthrough.ts, scripts/enlarge-identity.ts and solver/check.ts (slow) |
| `--no-shots` | render nothing (with `--debug`, `--census`, `--check`) |
| `--out <dir>` | output directory |
| `--url http://host:port` | use a dev server that is already running instead of starting one |
| `--batch N` | scenes per browser before it is restarted (default 6) |
| `--timeout S` | seconds to wait for a page to start and a scene to settle (default 60) |

Each line printed for a PNG gives its size and warns if it is nearly black or nearly one flat colour (the fade).
The exit code is 1 if any scene or check failed.

How it renders: the page is opened at `/?admin&sound=0&still&q=high` (admin opens every moment and never writes the
file on this device; the browser profile is a throwaway one in the OS temp dir anyway), with reduced motion emulated so
nothing glints or drifts. `deposit.show(id)` loads the scene at once, with no title beat. The tool then draws frames
until two in a row are identical (textures and shadows are in) and saves `deposit.viewer.capture()`, the canvas's own
`toDataURL`: under SwiftShader that is reliable where screenshots of WebGL pages can hang. By default the notebook
column is folded away so the scene fills the viewport: the player on a desktop sees it narrower, beside the notebook
(`--ui` shows that layout). Timings on this machine: about 8-12 s to open the page and build a scene, 4-7 s a further
shot (vantage or camera); `m1 m9 --vantages` at both sizes took 2.5 minutes.

Browser: the first of Edge or Chrome found in the usual places; set `SHOTS_BROWSER` to an executable to choose.
Browser and server are killed on exit, failure or Ctrl+C (the browser is found by its profile directory, since on
Windows msedge.exe hands off to another process), and the profile is deleted.

### Page hooks (src/main.ts), for the console too

The page exposes `window.deposit = { viewer, state, go, leave, game, show, lookFrom, debug }`. Open the dev server with
`?admin` so nothing is saved.

- `deposit.show(id)`: show a moment (or `"house"`) straight away, placed as from the file, with no beat and no change
  to the file; the view stays still until `go` or `leave`.
- `deposit.lookFrom([x, y, z], [lx, ly, lz], world = false, id = current)`: put the eye exactly there (plan metres
  unless `world`; see `--cam`). Underneath is `viewer.lookFrom(position, lookAt)`, in world metres.
- `deposit.viewer.capture()`: draw a frame and return it as a PNG data URL.
- `deposit.debug(id?)`: what `--debug` prints, for the moment on show by default (else the house), also as console
  tables.

In a checkout whose `src/main.ts` predates these hooks the tool stops with "no window.deposit.show".

## In a sandboxed shell

A shell that is itself sandboxed cannot start the browser's own sandbox, and the first capture times out.
Set `SHOTS_NO_SANDBOX=1` to start the browser without it. Heavy scenes shot back to back are steadier with
`--batch 1`.
