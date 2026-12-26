# Gambits — Agent Guidance

## What this is

Local, offline static site listing 8 chess gambits (7 real: 5 White, 2 Black; plus the
Queen's Gambit as a special case). Home shows a live search box and cards with a mini
board at the final position, favourites and a favourites-only filter; detail shows a step-by-step viewer with notes on key moves,
keyboard/click navigation and an expandable grid of every position.

## Run it

Open `index.html` with a double click. No server, no build, no `npm install`, no runtime
dependencies and no network. Scripts are classic (no ES modules, no `fetch`) so `file://`
keeps working.

## Regenerate and verify

`data/gambits.json` is the only hand-edited content source. `gambits.js` is generated:
never edit it by hand.

The dev environment (`.venv/`) is removed after validation because the page does not
need it. Recreate it when editing content, and remove it again when done:

```bash
python3 -m venv --without-pip .venv
python3 -m pip --python .venv/bin/python install -r requirements-dev.txt
.venv/bin/python scripts/build_positions.py
.venv/bin/python scripts/verify_data.py
.venv/bin/python -m unittest discover -s tests -p 'test_*.py' -v
```

`verify_data.py` must print
`OK: 8 gambits, 129 movimientos, datos y gambits.js coherentes` with the current content.
It enforces 8 ids in a fixed order (`EXPECTED_IDS` in `scripts/build_positions.py`),
9–60 plies, 1–4 notes per gambit, legal SAN, valid FEN, a final position that is either
checkmate by the gambit side or a material advantage of at least +3 for that side ending
in a capture, and that `gambits.js` matches the JSON. Correcting content only needs the
JSON + regenerate; adding/removing a gambit also requires updating the expected inventory
and tests.

Node unit tests (pure logic in `logic.js` + generated data). There is no `node` on PATH in
this environment; use the Linux binary:

```bash
NODE=/home/javier/.vscode-remote-containers/bin/7debcd0e2acdea1c52de81bf9ee1620444407dda/node
"$NODE" --test tests/unit.test.cjs
for f in logic.js app.js gambits.js tests/unit.test.cjs tests/smoke.cjs; do
  "$NODE" --check "$f" || exit 1
done
```

`node --check` only validates the first file when passed several, so keep the loop.

## Browser smoke test

Intended for Windows (reuses Playwright from `01-game/node_modules`), run from this folder:

```bash
"/mnt/c/Program Files/nodejs/node.exe" tests/smoke.cjs
"/mnt/c/Program Files/nodejs/node.exe" tests/smoke.cjs --screenshots
```

`--screenshots` writes six PNGs to `tests/screenshots/` (gitignored; never part of a
deliverable). **Unverified gap:** in this container `node.exe` fails with
`Exec format error`, there is no Linux Chromium installed and the user declined installing
one. `tests/smoke.cjs` has passed `node --check` but has never been executed; DOM events,
focus, scroll, CSS and SVG appearance still need a real browser or the Windows smoke run.
Do not claim they were verified until that happens.

## Files

- `index.html` — single page shell, brand header, inline SVG piece sprite, `#main`.
- `style.css` — club chess notebook theme, board, cards, viewer, grid, responsive rules.
- `logic.js` — classic script with pure helpers (FEN, routes, search normalization,
  favourites parsing/toggling/filtering, move labels, board markup, step descriptors); exports `window.GambitLogic` and
  `module.exports`.
- `app.js` — hash router, home/detail/not-found/empty rendering, live search/favourite wiring,
  viewer, keyboard, grid, scroll restoration; DOM wiring only.
- `gambits.js` — generated `window.GAMBITS`.
- `data/gambits.json` — editable source (SAN, notes, summaries, tags).
- `scripts/build_positions.py`, `scripts/verify_data.py` — data build and validation.
- `tests/test_pipeline.py`, `tests/unit.test.cjs`, `tests/smoke.cjs` — Python, Node and
  browser tests.
- `docs/specs/`, `docs/superpowers/plans/` — approved design and implementation plan.
- `README.md` — user-facing usage, editing, inventory, sources and pending verification.

## Conventions

- UI copy and README in Spanish; code comments in English.
- Favourite star buttons are real 44 px buttons and siblings of stretched card-name links:
  never nest a button inside an anchor.
- `gambits:favorites:v1` stores a JSON array of valid gambit ids. The parser removes
  duplicates, unknown ids and invalid values; storage read/write failures keep favourites
  in memory for the session.
- The `Solo favoritos` filter is in-memory only; search and filter state survive home/detail
  navigation but reset on reload. Preserve the exact Spanish empty-state copy and move
  focus to the filter button when an unfavourited focused card hides under this filter.
- All data strings placed into HTML go through `escapeHtml`; keep everything inline and
  local (no external images, fonts, CDNs or requests).
- Home card outcome tags: `gambitOutcome` in `logic.js` returns `Jaque` when the final SAN
  is checkmate (`#`) or `Ventaja` when the final position leaves the gambit side with at
  least +3 material. The tag is rendered with the side/character tags on each card and in
  the detail header.
- Home search: `filterGambits` in `logic.js` matches all whitespace-separated tokens
  case- and accent-insensitively against the gambit `name` only (not opening, side,
  character, summary or moves). Cards are hidden/shown in place; the counter reports
  `Mostrando X de 8 gambits`, an inline message covers zero results, and the query stays in
  app state across home/detail navigation (not in the URL). A 44 px clear button (`×`,
  `aria-label="Limpiar búsqueda"`) sits inside the field only while it has text; clicking
  it clears the query, restores all cards and returns focus to the input. `Escape` also
  clears the field.
- Board orientation: the gambit's side is at the bottom (`white` or `black`); step 0 has no
  highlight; entering a gambit starts at step 1; the position-card grid stays open when a
  card jumps the viewer.
- Lines preserve the accepted opening prefix and extend it with a didactic happy-path
  continuation ending in checkmate for the gambit side or in a +3 material advantage after
  a final capture. These continuations are illustrative, not forced theory.
- `level` is `null` for all 8 gambits in this version; do not invent levels without being
  asked. Allowed values are `principiante` and `intermedio`.
- Do not add runtime dependencies or build tooling. Ask before installing/updating dev
  dependencies; `python-chess` is dev-only (`chess==1.11.2`).
- Remote repository: `https://github.com/xavigu/chess-plays` (branch `main`, this folder is
  the repository root). Do not commit, push or open PRs without explicit permission.
