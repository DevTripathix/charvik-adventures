# AGENTS.md — Charvik Adventures

Read this before making any change. It tells you what this project is, how to run and test it, and what you must never break.

## What this is

A browser platformer in **one self-contained HTML file**: `game.html` (~240 KB, plain ES2020 + Canvas 2D, **no build step, no framework, no bundler, no npm dependencies**). `index.html` is a 540-byte redirect to `game.html`. Art assets live in `assets/` (cut-out warden sprites in `assets/cut/*.webp`, painting backgrounds `assets/boss_*.jpg`, and original animation atlases in `assets/boss-sprites/*.png`).

The game is live in two places, both built from `main`:

| Host | URL |
|---|---|
| GitHub Pages | https://devtripathix.github.io/charvik-adventures/ |
| Cloudflare Pages | https://charvik-adventures.pages.dev/ |

Every non-`main` branch pushed to GitHub gets a Cloudflare Pages preview URL:
`https://<branch-name>.charvik-adventures.pages.dev/` (lowercase, hyphens kept).

## Run locally

```bash
cd "Charvik adv"
python -m http.server 8026
# open http://127.0.0.1:8026/game.html
```

Opening `game.html` directly via `file://` works for most things but a local server is required for `assets/` images to load reliably.

## Tests — run these before every commit

```bash
node tests/boss-regression.cjs          # headless logic regression (boss state machines, 8 wardens × 3 frame rates)
node tests/smoke.cjs                    # real-browser smoke test (load → title → map → character → play → pause), desktop + mobile
```

- `tests/boss-regression.cjs` runs the game's own `<script>` inside a Node `vm` with stubbed Canvas/Audio. It must exit 0 and print its check count.
- `tests/smoke.cjs` needs the `playwright` library and a Chromium-based browser (Microsoft Edge or Chrome installed on the machine). It fails on any console error, page error, failed request (except `favicon.ico`), a blank canvas, or a pause screen that doesn't open/close. Screenshots are written to `tests/artifacts/` (git-ignored).
- If `playwright` is not resolvable from the repo, set `PLAYWRIGHT_PATH` to the `playwright` module directory, or `PW_CHANNEL` to pick a browser channel (`msedge` default, `chrome`, `chromium`).

## Project structure

| Path | Purpose |
|---|---|
| `game.html` | The whole game: HTML, CSS and JS in one file. Edit this for every gameplay/UI change. |
| `index.html` | Redirect to `game.html` — do not change. |
| `assets/cut/*.webp` | Warden idle + attack cut-out sprites. |
| `assets/boss_*.jpg` | Warden lair paintings (chapter backdrops). |
| `assets/boss-sprites/*.png` | Original transparent boss animation atlases, loaded at runtime by `loadBossSprite()` from `assets/boss-sprites/<kind>.png`. |
| `assets/boss-sprites/frames.json` | Reviewed atlas source rects (mirrored in the inline runtime). |
| `tests/` | Regression + smoke tests. |
| `backups/`, `.zwork/` | Local scratch — git-ignored, never commit. |

## Invariants — do not break

1. **Single-file game.** Keep all game code in `game.html`; do not introduce a bundler, framework, build step or runtime dependency. No CDN links.
2. **Save keys.** `localStorage` keys are `charvik_save`, `charvik_settings`, `charvik_best`. Never rename them, never change the meaning of existing fields without a migration that keeps old saves loadable.
3. **Controls.** Keyboard (`←/→` or `A/D`, `Space/W/↑`, `J/X`, `K/C`, `L/V`, `S/↓`, `E` shop, `P`/`Esc` pause) and touch controls must keep working. Touch controls show on coarse-pointer devices — keep `#dpad`, `#pbFire`, `#pbDash`, `#pbShield`, `#pbSlam`, `#btnPause`, `#btnShop` ids and handlers intact.
4. **Screens.** Each screen is a `.screen` div (`#scrTitle`, `#scrMap`, `#scrChar`, `#scrPause`, `#scrHow`, `#scrPowers`, `#scrShop`, `#scrSettings`, `#scrOver`, `#scrWin`) toggled by `show(id)` (adds `.hide` to the rest). During play `show(null)` hides all and `#hud` is shown (`.hide` removed).
5. **Test keys.** `U` on the island map unlocks all chapters; `I` awakens all powers and heroes. The hint bar `#debugKeys` only shows with `?debug=1`. Keep these working — the tests and manual QA rely on them.
6. **Boss art loads from relative paths** (`assets/...`). Never switch to absolute `/assets/...` paths — the app is served from a sub-path on GitHub Pages.
7. **No analytics, no network calls** other than loading the local `assets/` files.

## How to make a change (agent workflow)

1. Work on a branch (never commit to `main` directly): `git switch -c task/<short-name>`.
2. Make the **smallest** edit that satisfies the request, inside `game.html` unless assets are explicitly part of the task.
3. Run both tests. If you changed gameplay logic, also run `node tests/boss-regression.cjs` and confirm the existing checks still pass.
4. Look at `tests/artifacts/*.png` if a UI change is involved; confirm the title, map, play and pause screens render sensibly.
5. Commit with a plain, descriptive message, push the branch, open a PR. Never force-push, never amend someone else's commits, never rewrite `main` history.
6. Do not auto-merge. The owner reviews the Cloudflare preview URL and approves.

## Things that have bitten before (read before editing)

- `game.html` is large and dense: locate code by searching for the function/id you need (`grep -n "function startLevel"`, `grep -n "id=\"btnPause\""`), not by line number — line numbers shift.
- `tests/boss-regression.cjs` works on a string-replaced copy of the game script in memory. If you rename or restructure top-level functions it depends on, the string replacement will silently break — run it and check it still passes.
- Touch and desktop HUD share the same DOM. Mobile viewport is 390×844 — check new UI elements don't collide with the HUD at that size (smoke test runs a mobile pass and keeps screenshots).
- `backups/` holds old versions; never edit or commit them.
