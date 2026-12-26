# Favoritos y filtro «Solo favoritos» Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow marking gambits as favourites from the home cards and detail header, persist them in `localStorage`, and filter the catalogue by favourites combined with the existing name search.

**Architecture:** Pure state/filter helpers live in `logic.js` (`parseFavorites`, `toggleFavorite`, `isFavorite`, `filterCatalog`). `app.js` owns DOM wiring, in-memory state (`favorites`, `favoritesOnly`) and the `localStorage` adapter (`gambits:favorites:v1`) with an in-memory fallback when storage fails. Home cards become `<article>` elements with the name link stretched over the card and a sibling star button above it; the filter toggle sits below the search box.

**Tech Stack:** Classic HTML/CSS/vanilla JS (no modules, no `fetch`, no runtime dependencies, `file://`), Node built-in test runner, Playwright smoke suite (reused from `01-game/node_modules`, Windows only in this environment).

**Spec:** `docs/specs/2026-12-26-favoritos-design.md`

## Global Constraints

- Page must keep working by double-clicking `index.html` (`file://`): classic scripts, no ES modules, no `fetch`, no build, no `npm install`, no network.
- No runtime dependencies, external images/fonts/CDNs. Star icon is inline SVG.
- UI copy in Spanish; code comments in English. Escape all data inserted into HTML with `escapeHtml`.
- Do not edit `gambits.js` or `data/gambits.json`; no regeneration or Python environment needed.
- Do not commit, push, merge or tag: the user has not authorised git operations.
- Favourites persist in `localStorage` key `gambits:favorites:v1`; filter/search state stays in memory only.
- Node is not on PATH. Use:
  `NODE=/home/javier/.vscode-remote-containers/bin/7debcd0e2acdea1c52de81bf9ee1620444407dda/node`
- Browser smoke cannot run in this Linux container (no Linux Chromium, Windows `node.exe` fails with `Exec format error`). Add/update `tests/smoke.cjs`, validate it with `node --check`, and report browser execution as pending; never claim it passed.
- Touch targets are at least 44×44 px; focus must remain visible and not get lost when a focused card is hidden.

## Review Focus

1. **Unavailable or corrupt storage:** malformed JSON, non-array values, duplicate/unknown ids, and `localStorage` throwing on read/write must never crash the page; favourites keep working in memory for the session (Task 1 parser tests, Task 2 smoke corrupt/blocked checks).
2. **Star click versus card navigation:** clicking or keyboard-activating the star must not open the detail or lose focus; clicking the card/name link must still open the detail, with no nested interactive elements (Task 2 smoke checks).
3. **Filter combinations and empty states:** favourites-only with zero favourites, favourites-only plus a query with no matches, query-only with no matches, clearing search while the filter stays on, and unfavouriting the last visible card must show the exact message/count (Task 1 `filterCatalog` tests, Task 3 smoke checks).
4. **State across navigation and reload:** favourites survive reload; the active filter and search survive home ↔ detail in the same session but reset on reload (Task 2 and Task 3 smoke checks).
5. **Mobile 390 px:** star and filter controls stay ≥44 px and the home must not overflow horizontally when the filter exists and is active (Task 3 mobile smoke checks).

---

### Task 1: Pure favourite and combined-filter helpers

**Files:**
- Modify: `logic.js:114-126` (add helpers after `filterGambits`) and `logic.js:319-340` (exports)
- Test: `tests/unit.test.cjs` (add tests after the `filterGambits` test, line 116)

**Interfaces:**
- Consumes: existing `filterGambits(gambits, query)` and `GAMBITS` fixture conventions.
- Produces:
  - `parseFavorites(raw, validIds) -> string[]` — `raw` is a JSON string, array, or anything else; `validIds` is an optional array/`Set` of allowed ids. Returns a new array of non-empty string ids, deduplicated and filtered by `validIds` when given; invalid/corrupt input returns `[]`.
  - `toggleFavorite(favorites, id) -> string[]` — returns a new array with `id` added or removed; never mutates input; returns a copy for non-array input or invalid `id`.
  - `isFavorite(favorites, id) -> boolean`.
  - `filterCatalog(gambits, options) -> object[]` — `options` is `{ query, favoritesOnly, favorites }`; `favorites` may be an array or `Set`; applies name search and, when `favoritesOnly` is truthy, keeps only ids present in `favorites`; preserves catalogue order.

- [x] **Step 1: Add failing unit tests**

Append to `tests/unit.test.cjs`:

```js
test("parseFavorites valida JSON, duplicados e ids desconocidos", () => {
  const valid = ["danes", "scotch"];
  assert.deepEqual(logic.parseFavorites('["danes","scotch"]', valid), ["danes", "scotch"]);
  assert.deepEqual(logic.parseFavorites('["danes","danes","nope",42,"",null]', valid), ["danes"]);
  assert.deepEqual(logic.parseFavorites("not json", valid), []);
  assert.deepEqual(logic.parseFavorites('{"danes":true}', valid), []);
  assert.deepEqual(logic.parseFavorites(null, valid), []);
  assert.deepEqual(logic.parseFavorites('["nope"]', valid), []);
  assert.deepEqual(logic.parseFavorites(["scotch", "danes"], valid), ["scotch", "danes"]);
  assert.deepEqual(logic.parseFavorites('["a","b"]'), ["a", "b"]);
  assert.deepEqual(logic.parseFavorites('["a","a",""]'), ["a"]);
});

test("toggleFavorite alterna sin mutar e isFavorite comprueba pertenencia", () => {
  const original = ["danes"];
  const added = logic.toggleFavorite(original, "scotch");
  assert.deepEqual(original, ["danes"]);
  assert.deepEqual(added, ["danes", "scotch"]);
  const removed = logic.toggleFavorite(added, "danes");
  assert.deepEqual(removed, ["scotch"]);
  assert.notEqual(added, removed);
  assert.deepEqual(logic.toggleFavorite(null, "danes"), ["danes"]);
  assert.deepEqual(logic.toggleFavorite(undefined, "danes"), ["danes"]);
  assert.deepEqual(logic.toggleFavorite(original, ""), ["danes"]);
  assert.equal(logic.isFavorite(["danes"], "danes"), true);
  assert.equal(logic.isFavorite(["danes"], "scotch"), false);
  assert.equal(logic.isFavorite(null, "danes"), false);
});

test("filterCatalog combina búsqueda y favoritos conservando el orden", () => {
  const gambits = [
    { id: "halloween", name: "Halloween Gambit" },
    { id: "scotch", name: "Scotch Gambit" },
    { id: "scotch-v2", name: "Scotch Gambit V2" },
    { id: "danes", name: "Danish Gambit" },
  ];
  const ids = (options) => logic.filterCatalog(gambits, options).map((g) => g.id);
  assert.deepEqual(ids({}), ["halloween", "scotch", "scotch-v2", "danes"]);
  assert.deepEqual(
    ids({ query: "", favoritesOnly: false, favorites: ["scotch"] }),
    ["halloween", "scotch", "scotch-v2", "danes"]
  );
  assert.deepEqual(
    ids({ query: "", favoritesOnly: true, favorites: ["danes", "scotch"] }),
    ["scotch", "danes"]
  );
  assert.deepEqual(
    ids({ query: "", favoritesOnly: true, favorites: new Set(["danes", "scotch"]) }),
    ["scotch", "danes"]
  );
  assert.deepEqual(
    ids({ query: "scotch", favoritesOnly: true, favorites: ["danes", "scotch"] }),
    ["scotch"]
  );
  assert.deepEqual(
    ids({ query: "gambit", favoritesOnly: true, favorites: ["scotch-v2", "halloween"] }),
    ["halloween", "scotch-v2"]
  );
  assert.deepEqual(ids({ query: "scotch", favoritesOnly: true, favorites: [] }), []);
  assert.deepEqual(ids({ query: "scotch", favoritesOnly: true, favorites: ["nope"] }), []);
  assert.deepEqual(ids({ query: "zzz", favoritesOnly: true, favorites: ["scotch"] }), []);
  assert.deepEqual(logic.filterCatalog(null, { favoritesOnly: true, favorites: ["scotch"] }), []);
});
```

- [x] **Step 2: Run the tests and confirm they fail**

Run:

```bash
NODE=/home/javier/.vscode-remote-containers/bin/7debcd0e2acdea1c52de81bf9ee1620444407dda/node
"$NODE" --test tests/unit.test.cjs
```

Expected: three new tests fail with `logic.parseFavorites is not a function`, `logic.toggleFavorite is not a function`, or `logic.filterCatalog is not a function`; existing 16 tests still pass.

- [x] **Step 3: Implement and export the helpers in `logic.js`**

Add after `filterGambits`:

- `parseFavorites(raw, validIds)`: if `raw` is a string, `JSON.parse` inside `try/catch` and return `[]` on error; if the parsed value is not an array return `[]`; build `allowed = validIds == null ? null : new Set(Array.from(validIds))`; iterate, skipping non-strings, empty strings, duplicates and ids not in `allowed`.
- `toggleFavorite(favorites, id)`: copy valid array (or `[]`), return the copy unchanged when `id` is not a non-empty string, otherwise splice out or push `id`.
- `isFavorite(favorites, id)`: `Array.isArray(favorites) && favorites.includes(id)`.
- `filterCatalog(gambits, options)`: start from `filterGambits(gambits, opts.query)`; if `!opts.favoritesOnly` return it; otherwise build a `Set` from `opts.favorites` when it is an array or `Set` (else empty) and filter by id.

Add `parseFavorites`, `toggleFavorite`, `isFavorite`, `filterCatalog` to the returned object.

- [x] **Step 4: Run unit tests and syntax check**

Run the unit-test command above. Expected: 19 tests, 19 pass, 0 fail.

Then run:

```bash
for f in logic.js app.js gambits.js tests/unit.test.cjs tests/smoke.cjs; do
  "$NODE" --check "$f" || exit 1
done
```

Expected: no output (all five files parse).

---

### Task 2: Favourite stars on home cards and detail with persistence

**Files:**
- Modify: `app.js` (destructure helpers, state/constants, localStorage adapter, card and detail markup, click handling)
- Modify: `style.css` (star button, card heading, stretched link/focus, detail title row)
- Test: `tests/smoke.cjs` (update card selectors; add favourites block in a fresh page near the end before the empty-catalog guard)

**Interfaces:**
- Consumes: `parseFavorites`, `toggleFavorite`, `isFavorite` from Task 1.
- Produces:
  - `FAVORITES_KEY = "gambits:favorites:v1"` in `app.js`.
  - Home card DOM: `<article class="gambit-card" data-gambit-id="…">` containing `<a class="gambit-card__link" href="#/gambito/…">` and `<button type="button" class="favorite-toggle" data-action="toggle-favorite" data-gambit-id="…" aria-pressed="true|false" aria-label="Favorito: <name>" title="Añadir a favoritos|Quitar de favoritos">`.
  - Detail DOM: `.detail__title-row` wrapping `<h1 id="gambit-title">` and the same `.favorite-toggle` button.
  - `state.favorites: string[]` loaded from storage and saved on every toggle.

- [x] **Step 1: Update existing smoke selectors and add failing favourites smoke checks**

In `tests/smoke.cjs`:

- Change the card info evaluation from `href: el.getAttribute("href")` to read `el.querySelector(".gambit-card__link").getAttribute("href")`.
- Change navigation clicks on a card to click its link: `[data-gambit-id="scotch"] .gambit-card__link`, `[data-gambit-id="danes"] .gambit-card__link`, `[data-gambit-id="englund"] .gambit-card__link`, and `#catalog .gambit-card:last-child .gambit-card__link`.
- Add a dedicated `favPage = await browser.newPage({ viewport: { width: 1280, height: 900 } })` block (with `favErrors = watchErrors(favPage)`) before the empty-catalog guard that checks:
  - initial home has 8 `.gambit-card` articles, 8 `.favorite-toggle` buttons all `aria-pressed="false"`, and no nested `a button` / `button a` / `a a`; each star button is at least 44×44 px;
  - clicking `[data-gambit-id="scotch"] .favorite-toggle` keeps `location.hash` on home, sets `aria-pressed="true"`, `title="Quitar de favoritos"`, and `localStorage.getItem("gambits:favorites:v1") === '["scotch"]'`; clicking again restores `false` and `"[]"`;
  - favourite `scotch` and `danes`, click `[data-gambit-id="scotch"] .gambit-card__link`, wait for detail, confirm `.detail__title-row .favorite-toggle` has `aria-pressed="true"` and `aria-label="Favorito: Scotch Gambit"`; toggling off/on updates storage to `["danes"]` / `["danes","scotch"]`;
  - reload the detail and confirm the star is still pressed; go home and confirm stars for `danes` and `scotch` are pressed and all other stars are not;
  - corrupt storage check: set `localStorage["gambits:favorites:v1"]` to `"{bad"`, reload home, confirm no errors and all stars false; set it to `'["nope","danes","danes",7]'`, reload, confirm only `danes` is pressed;
  - blocked storage check on another fresh page with `page.addInitScript(() => { Storage.prototype.setItem = function () { throw new Error("blocked"); }; })`: clicking a star still sets `aria-pressed="true"`, stays on home and produces no page/console errors.
- Run `"$NODE" --check tests/smoke.cjs`; browser execution is expected to remain pending in this environment.

- [x] **Step 2: Implement favourite state and rendering in `app.js`**

- Destructure `parseFavorites`, `toggleFavorite`, `isFavorite` from `window.GambitLogic`.
- Add `FAVORITES_KEY`, and helpers `loadFavorites()` (try `localStorage.getItem`, parse against known ids from `getGambits()`, return `[]` on any exception) and `persistFavorites()` (try `setItem` with `JSON.stringify(state.favorites)`, silently keep in-memory on exception, with an English comment explaining why).
- Add `favorites: loadFavorites()` to `state`. Define the state after function declarations are available (function declarations hoist, so calling `loadFavorites()` in the initializer is fine); `getGambits()` is also a hoisted function declaration.
- Add `starIconMarkup(className)` returning an inline SVG with `viewBox="0 0 24 24"`, `aria-hidden="true"`, `focusable="false"`, and a five-point star `<path>`; add `favoriteButtonMarkup(gambit)` returning the button contract above with current `aria-pressed`/`title` and `aria-label` escaped as `Favorito: ${escapeHtml(gambit.name)}`.
- In `renderHomeCard`, turn the outer `<a>` into `<article class="gambit-card" data-gambit-id="…">`; wrap the `<h2>` with the `.gambit-card__link` anchor and the favourite button in `.gambit-card__heading`; keep board, meta, tags and summary children unchanged; remove the old `cardLabel` aggregation (and the variables used only for it) because the link is now named by the gambit name.
- In `renderDetail`, replace the lone `<h1>` with `.detail__title-row` containing `<h1 id="gambit-title">` and `favoriteButtonMarkup(gambit)`.
- Add `updateFavoriteButton(button, gambitId)` to set `aria-pressed` and `title`; add `toggleFavoriteById(gambitId, button)` that verifies `getGambit(getGambits(), gambitId)`, replaces `state.favorites` with `toggleFavorite(...)`, calls `persistFavorites()`, updates all `[data-action="toggle-favorite"]` buttons for that id, and does not re-render the view.
- In the delegated click handler, add a branch for `action === "toggle-favorite"` that calls `toggleFavoriteById(actionButton.dataset.gambitId, actionButton)` and returns before any navigation logic.

- [x] **Step 3: Add star and title-row styles in `style.css`**

- `.gambit-card`: add `position: relative`; card remains flex column with existing gap/padding.
- `.gambit-card__heading`: flex row, `align-items: flex-start`, `justify-content: space-between`, gap 8px; `.gambit-card__name` gets `flex: 1 1 auto; min-width: 0;`.
- `.gambit-card__link`: inherit colour, no underline; `.gambit-card__link::after` absolute inset 0, `content: ""`, `z-index: 0`; inside `@supports selector(:has(*))`, remove the link's own focus outline and give `.gambit-card:has(.gambit-card__link:focus-visible)` the standard 3px `--focus` outline with 3px offset.
- `.favorite-toggle`: 44×44 button, `position: relative; z-index: 1;`, card-coloured circular background, border, muted icon colour, hover styles; `.favorite-toggle__icon` 22×22 with transparent fill and `currentColor` stroke; when `[aria-pressed="true"]`, background `#fbf0d9`, border/icon stroke `var(--eyebrow)`, icon fill `var(--amber)` so marked state differs by fill and contrast, not colour alone.
- `.detail__title-row`: flex row aligned at the top, gap 12px, margin-bottom 12px; `.detail__title-row h1` gets `flex: 1 1 auto; min-width: 0; margin: 0;`; adjust the existing `.detail__header h1` margin so the title row owns the spacing.
- Respect existing `prefers-reduced-motion` global rule; do not add animations that bypass it.

- [x] **Step 4: Verify**

Run the Task 1 unit-test command and the five-file `node --check` loop. Expected: 19/19 unit tests pass; all files parse. Do not run or claim the browser smoke suite; report it pending.

---

### Task 3: Filter «Solo favoritos», combined search and empty states

**Files:**
- Modify: `app.js` (state, filter button markup, replace `updateHomeSearch` with `updateCatalog`, filter click action, focus handling)
- Modify: `style.css` (filter bar/button/pressed state/responsive)
- Test: `tests/smoke.cjs` (add a fresh filter page block before empty-catalog guard; extend the existing mobile block)

**Interfaces:**
- Consumes: `filterCatalog` from Task 1; `state.favorites`, `favoriteButtonMarkup`, `toggleFavoriteById`, `persistFavorites` from Task 2.
- Produces:
  - `state.favoritesOnly: boolean` (initial `false`, not persisted across reload, not reset by `renderHome`/detail navigation).
  - Filter DOM: `<div class="catalog-filters"><button type="button" class="filter-toggle" data-action="toggle-favorites-only" aria-pressed="true|false" aria-controls="catalog"><svg …/><span>Solo favoritos</span></button></div>` rendered between `.catalog-search` and `#catalog`.
  - `updateCatalog()` (replaces `updateHomeSearch`) applies `filterCatalog`, updates cards' `hidden`, the filter's `aria-pressed`, the counter, the empty message, and the clear-search visibility.

- [x] **Step 1: Add failing filter smoke checks**

In `tests/smoke.cjs`, add a fresh `filterPage` block (new page/context, `filterErrors = watchErrors(filterPage)`) before the empty-catalog guard:

- favourite `danes` and `scotch` via their card stars, click `[data-action="toggle-favorites-only"]`; expect `aria-pressed="true"`, hash still home, visible ids in order `["danes","scotch"]`, status `"Mostrando 2 de 8 gambits"`;
- fill search `"scotch"` -> visible `["scotch"]`, status `"Mostrando 1 de 8 gambits"`; fill `"zzz"` -> visible `[]`, status `"Mostrando 0 de 8 gambits"`, empty message `"No hay gambits favoritos que coincidan con «zzz»."`;
- clear search with the existing `×` button -> visible `["danes","scotch"]`, status 2, filter still pressed, empty hidden;
- open `scotch` via `.gambit-card__link`, confirm detail star pressed, toggle off then on (storage `["danes"]` then `["danes","scotch"]`), click `.back-link`; home still has filter pressed, search empty, visible `["danes","scotch"]`, status 2;
- reload home -> filter `aria-pressed="false"`, all 8 visible, stars for `danes` and `scotch` still pressed (proves filter is in-memory only while favourites persist);
- enable filter, click `scotch` star -> card hidden, `document.activeElement` is the filter button, visible `["danes"]`, status 1; click `danes` star -> card hidden, focus still filter button, visible `[]`, status 0, empty message `"Todavía no hay gambits favoritos. Pulsa la estrella de cualquier gambit para añadirlo aquí."`, storage `"[]"`;
- turn filter off -> 8 visible, status 8, no star pressed, empty hidden.
- Extend the existing mobile block after clearing search: filter button and star buttons are at least 44 px, home does not overflow at 390 px; click `danes` star (hash stays home, pressed true), enable filter -> visible `["danes"]`, status 1, still no overflow; disable filter and unfavourite `danes` to leave the mobile flow unchanged.
- Run `"$NODE" --check tests/smoke.cjs`; browser execution remains pending in this environment.

- [x] **Step 2: Implement the filter in `app.js`**

- Replace `filterGambits` in the destructuring with `filterCatalog` (keep `filterGambits` exported and tested in `logic.js`).
- Add `favoritesOnly: false` to `state`; do not reset it in `renderHome`, `renderDetail` or `renderNotFound`.
- In `renderHome`, insert the `.catalog-filters` filter button markup after `.catalog-search` and before `#catalog`; initial `aria-pressed` is `String(state.favoritesOnly)`; icon is the same inline star; visible text is `Solo favoritos`.
- Rename `updateHomeSearch` to `updateCatalog` and update all callers (render, search input, search Escape, clear button). It must:
  - build matching ids with `filterCatalog(all, { query: state.searchQuery, favoritesOnly: state.favoritesOnly, favorites: state.favorites })`;
  - toggle card `hidden` and count visible cards;
  - set the filter button's `aria-pressed` to `String(state.favoritesOnly)`;
  - keep the status text `Mostrando X de 8 gambits` (singular rule unchanged);
  - compute `noResults = visibleCount === 0 && (trimmed !== "" || state.favoritesOnly)` and set `empty.hidden` / text with this exact priority:
    1. `state.favoritesOnly && state.favorites.length === 0` -> `Todavía no hay gambits favoritos. Pulsa la estrella de cualquier gambit para añadirlo aquí.`
    2. `trimmed !== ""` and favourites-only -> `No hay gambits favoritos que coincidan con «${trimmed}».`
    3. `trimmed !== ""` otherwise -> existing `No hay gambits que coincidan con «${trimmed}».`
  - keep clear button visibility logic unchanged.
- In the click handler add `action === "toggle-favorites-only"`: flip `state.favoritesOnly`, call `updateCatalog()`, return (focus stays on the button because it is not re-rendered).
- Extend `toggleFavoriteById`: save the clicked button's card (`button.closest(".gambit-card")`) and whether it had focus (`document.activeElement === button`) before updating; on home call `updateCatalog()` after updating buttons; if `state.favoritesOnly`, the clicked button had focus and its card is now `hidden`, focus the `[data-action="toggle-favorites-only"]` button. On detail, only update buttons/storage.

- [x] **Step 3: Add filter styles in `style.css`**

- `.catalog-filters`: flex wrap, gap 10px, bottom margin 20px (16px in the `max-width: 640px` block).
- `.filter-toggle`: `appearance: none`, inline-flex, gap 8px, `min-height: 44px`, padding 8px 14px, card background, `1px solid var(--line-strong)`, pill radius, `--forest-deep` text, sans font, 600 weight, cursor pointer, existing-style short transition; hover background `#f1e6d3` and `--forest-soft` border.
- `.filter-toggle__icon`: 18×18, transparent fill, `currentColor` stroke, width 1.8, round joins.
- `.filter-toggle[aria-pressed="true"]`: forest background/border, cream text `#fbf5e8`, star fill `var(--amber)` and stroke `#fbf5e8`; pressed hover uses `--forest-soft`.

- [x] **Step 4: Verify**

Run the unit-test command and the five-file `node --check` loop. Expected: 19/19 unit tests pass; all files parse. Browser smoke remains pending and must be reported as unexecuted.

---

### Task 4: Documentation and final verification

**Files:**
- Modify: `README.md`
- Modify: `AGENTS.md`
- Modify: `docs/specs/2026-12-25-gambits-design.md`

**Interfaces:**
- Consumes: the behaviour and exact copy implemented in Tasks 1–3.
- Produces: user-facing usage, agent conventions and the living spec updated to include favourites.

- [x] **Step 1: Update `README.md`**

- Usage section: explain the star beside each card name and in the detail header, the two states, the local-only persistence and fallback; explain the «Solo favoritos» button, combination with search, filter reset on reload, and the two favourites empty messages.
- Structure table: mention favourite parsing/toggling/filter helpers in `logic.js` and favourite state/filter/localStorage in `app.js`.
- Tests sections: add favourites coverage to the Node and smoke descriptions; update the unit-test count from 16 to 19.
- Design decisions: add favourites/localStorage key and in-memory fallback; clarify no accounts/sync.
- Verification/pending section: keep the honest note that browser smoke and screenshots remain unexecuted here, and add favourites/manual checks to the pending manual list.

- [x] **Step 2: Update `AGENTS.md`**

- Mention favourites/filter in "What this is".
- Update the `logic.js` / `app.js` / `tests/smoke.cjs` file descriptions.
- Add conventions: star button is a real button sibling to a stretched link (no nested interactive elements); `gambits:favorites:v1` stores IDs; parser filters invalid ids; storage failures fall back to memory; filter state is in-memory only; exact empty-state copy and focus move to the filter button when the last focused card hides; no data/`gambits.js` changes for this feature.

- [x] **Step 3: Update `docs/specs/2026-12-25-gambits-design.md`**

- Update the header "Actualización" date/line to mention favourites and the new spec.
- Objectives/Home/Detail/Verification: describe the star buttons, the card link/star structure, «Solo favoritos» filter, storage/fallback, empty messages and new tests.
- Non-goals: remove "favoritos" from the excluded list; keep accounts, sync, tag filters and favourite sorting excluded, and link to `2026-12-26-favoritos-design.md`.

- [x] **Step 4: Final verification**

Run:

```bash
NODE=/home/javier/.vscode-remote-containers/bin/7debcd0e2acdea1c52de81bf9ee1620444407dda/node
"$NODE" --test tests/unit.test.cjs
for f in logic.js app.js gambits.js tests/unit.test.cjs tests/smoke.cjs; do
  "$NODE" --check "$f" || exit 1
done
git status --short
git diff --stat
```

Expected: 19/19 unit tests pass; all five files parse; `git status` shows only `logic.js`, `app.js`, `style.css`, `tests/unit.test.cjs`, `tests/smoke.cjs`, `README.md`, `AGENTS.md`, the updated spec, the new design doc and this plan (plus any pre-existing unrelated changes, which must not be touched). `gambits.js` and `data/gambits.json` must be unchanged. Do not run Python tests or recreate `.venv` because content data is unchanged; do not commit.
