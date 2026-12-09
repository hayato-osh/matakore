---
name: verify-matakore
description: Launch matakore (PWA + /api Worker on one vite dev server, empty local D1) and drive it in a phone-sized headless Chrome to prove a change works the way a user sees it, with screenshots, ARIA snapshots, IndexedDB reads and /api/backup as evidence. Use after touching src/ or server/, before claiming a UI, register, review, or sync change works, or when asked to run, screenshot, or verify the app.
---

# Verify matakore

The helper is `.claude/skills/verify-matakore/scripts/verify.mjs`. Run every command from the repo root. Set `V=.claude/skills/verify-matakore/scripts/verify.mjs` first.

## Launch

```sh
node $V up
```

`up` does the README setup and starts the app:

- It copies `wrangler.example.jsonc` and `.dev.vars.example` only when `wrangler.jsonc` or `.dev.vars` is missing. It never changes an existing file.
- It applies the D1 migrations to a new state dir, `.verify/state/<id>/`. `vite.config.ts` reads that dir from `MATAKORE_STATE_DIR`, so the run never touches `.wrangler/state`.
- It starts vite on a free port at `127.0.0.1`, with `DEV_NO_AUTH=1` from `.dev.vars`.

The app is ready when `up` prints `up http://127.0.0.1:<port> pid=<pid> state=<dir>`. `up` waits until `/api/health` returns `ok: true` and `/` serves the SPA shell. The server log is `.verify/vite.log`.

You can run one instance per checkout. `up` refuses to start a second one. Two worktrees can each run their own instance at the same time.

## Doctor

```sh
node $V doctor
```

Doctor is read-only. Run it first whenever something looks wrong. Every line must say `ok`:

- `process alive`
- `port owned by us`: our pid is listening on the port.
- `same commit as launch`: after a checkout or rebase, run `down` and then `up`. vite HMR picks up most edits, but Worker or config changes need a restart.
- `/api/health ok`
- `PWA served`

## Drive

```sh
node $V run .claude/skills/verify-matakore/journeys/<feature>.mjs
```

Each `run` opens a new Chrome context: 390×844, mobile, touch, `ja-JP`, Asia/Tokyo. Its IndexedDB starts empty. Then `run` calls the journey's default export. The browser is the system Google Chrome, or `MATAKORE_CHROME`, or Playwright's chromium. The first run installs `playwright-core@1.65.1` into `~/.cache/matakore-verify`. Nothing goes into the repo's `package.json`.

A journey is an ES module: `export default async (ctx) => { ... }`. `ctx` has:

- `page`: Playwright page at the app root. Use roles, labels and visible Japanese text (see `features/`). Do not use CSS-module class names. They are hashed.
- `step(label, fn)`: logs the step to `run.log`.
- `shot(label)` and `aria(label)`: write a viewport PNG or an ARIA YAML snapshot. `shot` fast-forwards screen-transition animations before it captures.
- `idb(table)`: reads a whole Dexie table (`products`, `purchases`, `reviews`, `categories`, `outbox`, `meta`) from the page. This is a second view of what was saved.
- `api(path)`: GET against the same Worker, for example `/api/backup` to read the D1 copy.
- `save(file, data)`, `assert(cond, msg)`, `uniqueJan()`: `uniqueJan` returns a valid `49999…` JAN that is new on each call.

A thrown error, a failed `waitFor`, or any uncaught page error fails the run. A failed run writes `failure.png` and exits 1. To verify a new change, copy the closest journey from `journeys/` and edit it. `features/README.md` lists what each feature must prove.

## Evidence

Each run writes `.verify/runs/<timestamp>-<journey>/`:

- `run.log`: steps, assertions, and `RESULT PASS|FAIL`.
- Numbered screenshots and ARIA snapshots.
- `console.log`: the browser console.
- Any file the journey passes to `save()`.

`.verify/` is gitignored. Evidence follows these rules:

- Drive the user path: tab bar, manual JAN field, buttons. Do not write to IndexedDB or call `/api/sync` to set up state. Create state the way a user would.
- Capture the action and the state it produces, not only the last screen.
- Prove saves through a second view: `idb()` for local data, `api('/api/backup')` for the D1 copy.
- The camera path is not exercised. Headless Chrome has no camera, so scanning goes through the manual JAN field (`読めないときは手入力`). Say so when a change touches `CameraScanner` or `lib/scanner.ts`.
- External sources are real. With no Yahoo or Rakuten key, `/api/resolve` calls only Open Food Facts over the network. A journey must not depend on whether a lookup finds a product.

## Cleanup

```sh
node $V down
```

`down` stops the process group that `up` started, by pid. It never kills by name. It also removes the state dir and any config file that `up` created. It keeps `.verify/runs/`. Run `down` after every session, including failed ones. To remove the evidence later, run `rm -rf .verify/runs`.

## Feature map

`features/README.md` indexes the user-facing features and the journey that proves each one. Before you claim a feature works, read its file. Keep the map current with `/maintain-verification-skill`.
