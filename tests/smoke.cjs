// Headless smoke test for Gambits. Reuses the Playwright copy installed in 01-game.
// Usage from 04-chess (Windows): "/mnt/c/Program Files/nodejs/node.exe" tests/smoke.cjs
// Optional: add --screenshots to save PNGs into tests/screenshots/ (gitignored).
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");

function loadPlaywright() {
  try {
    return require("playwright-core");
  } catch (err) {
    return require(path.join(__dirname, "..", "..", "01-game", "node_modules", "playwright-core"));
  }
}

const { chromium } = loadPlaywright();
const ROOT = path.join(__dirname, "..");
const PAGE_URL = pathToFileURL(path.join(ROOT, "index.html")).href;
const SCREENSHOT_DIR = path.join(__dirname, "screenshots");
const WANT_SHOTS = process.argv.includes("--screenshots");

let failures = 0;
function check(name, condition, detail) {
  if (condition) {
    console.log("PASS  " + name);
  } else {
    failures++;
    console.error("FAIL  " + name + (detail ? " -> " + detail : ""));
  }
}

function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  return errors;
}

async function readText(page, selector) {
  return ((await page.$eval(selector, (el) => el.textContent)) || "").trim();
}

async function waitForGambit(page, title) {
  await page.waitForFunction(
    (expected) => {
      const el = document.getElementById("gambit-title");
      return Boolean(el && el.textContent.trim() === expected);
    },
    title,
    { timeout: 5000 }
  );
}

async function waitForNotFound(page) {
  await page.waitForFunction(
    () => {
      const el = document.querySelector(".not-found h1");
      const main = document.getElementById("main");
      const active = document.activeElement;
      return Boolean(
        el &&
          el.textContent.trim() === "Gambito no encontrado" &&
          document.title === "Gambito no encontrado Ã¢â‚¬â€ Gambits" &&
          !document.getElementById("catalog") &&
          main &&
          main.getAttribute("aria-labelledby") === "not-found-title" &&
          active === main
      );
    },
    null,
    { timeout: 5000 }
  );
}

async function waitForHome(page) {
  await page.waitForSelector("#catalog .gambit-card", { timeout: 5000 });
}

async function waitForScrollSettle(page) {
  let previous = await page.evaluate(() => window.scrollY);
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(60);
    const current = await page.evaluate(() => window.scrollY);
    if (current === previous) return;
    previous = current;
  }
}

async function shot(page, name) {
  if (!WANT_SHOTS) return;
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, name), fullPage: true });
}

async function highlights(page) {
  return page.evaluate(() => ({
    from: [...document.querySelectorAll("#main-board .square.is-from")].map((el) => el.dataset.square),
    to: [...document.querySelectorAll("#main-board .square.is-to")].map((el) => el.dataset.square),
    highlighted:
      document.querySelectorAll("#main-board .square.is-from").length +
      document.querySelectorAll("#main-board .square.is-to").length,
  }));
}

async function activeMoves(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("#moves [aria-current]")].map((el) => el.dataset.step)
  );
}

async function activeCards(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("#all-positions [aria-current]")].map((el) => el.dataset.step)
  );
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = watchErrors(page);

  try {
    /* ---------- Home (desktop) ---------- */
    await page.goto(PAGE_URL);
    await waitForHome(page);

    const ids = await page.$$eval("#catalog .gambit-card", (els) =>
      els.map((el) => el.dataset.gambitId)
    );
    const expectedIds = await page.evaluate(() => window.GAMBITS.map((g) => g.id));
    check(
      "10 fichas en la home con el orden esperado",
      ids.length === 10 &&
        expectedIds.length === 10 &&
        JSON.stringify(ids) ===
          JSON.stringify([
            "englund",
            "englund-v2",
            "dama",
            "danes",
            "stafford",
            "stafford-v2",
            "tennison",
            "scotch",
            "scotch-v2",
            "alien",
          ]),
      `fichas=${ids.length} datos=${expectedIds.length} orden=${ids.join(",")}`
    );
    check(
      "orden de fichas igual al de los datos",
      JSON.stringify(ids) === JSON.stringify(expectedIds),
      `${ids.join(",")} != ${expectedIds.join(",")}`
    );

    const cards = await page.$$eval("#catalog .gambit-card", (els) =>
      els.map((el) => ({
        id: el.dataset.gambitId,
        href: (el.querySelector(".gambit-card__link") || {}).getAttribute("href"),
        squares: el.querySelectorAll(".board--mini .square").length,
        pieces: el.querySelectorAll(".board--mini .piece").length,
        name: (el.querySelector(".gambit-card__name") || {}).textContent || "",
        tags: {
          side: el.querySelectorAll(".tag--side").length,
          character: el.querySelectorAll(".tag--character").length,
        },
        outcome: [...el.querySelectorAll(".tag--outcome")].map((tag) => tag.textContent.trim()),
        meta: (el.querySelector(".gambit-card__meta") || {}).textContent || "",
      }))
    );
    check(
      "cada ficha enlaza a su detalle",
      cards.every((card) => card.href === `#/gambito/${card.id}`),
      cards.map((card) => card.href).join(" ")
    );
    check(
      "cada miniatura tiene 64 casillas y piezas",
      cards.every((card) => card.squares === 64 && card.pieces >= 16),
      cards.map((card) => `${card.id}:${card.squares}/${card.pieces}`).join(" ")
    );
    check(
      "cada ficha muestra nombre, etiquetas y movimientos",
      cards.every(
        (card) =>
          card.name.trim().length > 0 &&
          card.tags.side === 1 &&
          card.tags.character === 0 &&
          /movimientos/.test(card.meta)
      )
    );
    const expectedOutcomes = {
      englund: ["Jaque"],
      "englund-v2": ["Ventaja"],
      dama: ["Jaque"],
      danes: ["Ventaja"],
      stafford: ["Jaque"],
      "stafford-v2": ["Ventaja"],
      tennison: ["Jaque"],
      scotch: ["Jaque"],
      "scotch-v2": ["Jaque"],
      alien: ["Jaque"],
    };
    check(
      "cada ficha muestra su pill de resultado Jaque o Ventaja",
      cards.every(
        (card) => JSON.stringify(card.outcome) === JSON.stringify(expectedOutcomes[card.id])
      ),
      cards.map((card) => `${card.id}:${card.outcome.join("+")}`).join(" ")
    );

    const searchUi = await page.evaluate(() => {
      const input = document.getElementById("gambit-search");
      const box = document.querySelector(".catalog-search");
      const label = box && box.querySelector("label");
      const empty = document.getElementById("search-empty");
      const clear = box && box.querySelector('[data-action="clear-search"]');
      return {
        hasInput: Boolean(input),
        type: input && input.type,
        labelled: Boolean(input && label && label.getAttribute("for") === "gambit-search"),
        buttons: box ? box.querySelectorAll("button").length : 0,
        clearHidden: Boolean(clear && clear.hidden),
        clearLabel: clear ? clear.getAttribute("aria-label") : "",
        status: (document.getElementById("search-status") || {}).textContent || "",
        emptyHidden: Boolean(empty && empty.hidden),
      };
    });
    check(
      "buscador presente, etiquetado, con botÃƒÂ³n de limpiar oculto al inicio y contador",
      searchUi.hasInput &&
        searchUi.type === "search" &&
        searchUi.labelled &&
        searchUi.buttons === 1 &&
        searchUi.clearHidden === true &&
        searchUi.clearLabel === "Limpiar bÃƒÂºsqueda" &&
        searchUi.status.trim() === "Mostrando 10 de 10 gambits" &&
        searchUi.emptyHidden === true,
      JSON.stringify(searchUi)
    );

    await page.fill("#gambit-search", "scotch");
    const scotchSearch = await page.evaluate(() => ({
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
      emptyHidden: document.getElementById("search-empty").hidden,
      clearHidden: document.querySelector('[data-action="clear-search"]').hidden,
    }));
    check(
      "buscar scotch deja solo las dos versiones, actualiza el contador y muestra limpiar",
      JSON.stringify(scotchSearch.visible) === JSON.stringify(["scotch", "scotch-v2"]) &&
        scotchSearch.status === "Mostrando 2 de 10 gambits" &&
        scotchSearch.emptyHidden === true &&
        scotchSearch.clearHidden === false,
      JSON.stringify(scotchSearch)
    );

    await page.fill("#gambit-search", "DANISH");
    const danesSearch = await page.evaluate(() => ({
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
    }));
    check(
      "buscar DANISH encuentra Danish Gambit sin distinguir mayÃƒÂºsculas",
      JSON.stringify(danesSearch.visible) === JSON.stringify(["danes"]) &&
        danesSearch.status === "Mostrando 1 de 10 gambits",
      JSON.stringify(danesSearch)
    );

    await page.fill("#gambit-search", "escocesa");
    const titleOnlySearch = await page.evaluate(() => {
      const empty = document.getElementById("search-empty");
      return {
        visible: [...document.querySelectorAll("#catalog .gambit-card")]
          .filter((el) => !el.hidden)
          .map((el) => el.dataset.gambitId),
        status: document.getElementById("search-status").textContent.trim(),
        emptyHidden: empty.hidden,
        emptyText: empty.textContent.trim(),
      };
    });
    check(
      "buscar una apertura no devuelve gambits: el filtro solo mira el nombre",
      titleOnlySearch.visible.length === 0 &&
        titleOnlySearch.status === "Mostrando 0 de 10 gambits" &&
        titleOnlySearch.emptyHidden === false &&
        titleOnlySearch.emptyText === "No hay gambits que coincidan con Ã‚Â«escocesaÃ‚Â».",
      JSON.stringify(titleOnlySearch)
    );

    await page.fill("#gambit-search", "zzz");
    const emptySearch = await page.evaluate(() => {
      const empty = document.getElementById("search-empty");
      return {
        visible: [...document.querySelectorAll("#catalog .gambit-card")]
          .filter((el) => !el.hidden)
          .map((el) => el.dataset.gambitId),
        status: document.getElementById("search-status").textContent.trim(),
        emptyHidden: empty.hidden,
        emptyText: empty.textContent.trim(),
      };
    });
    check(
      "una bÃƒÂºsqueda sin resultados oculta las fichas y muestra el aviso",
      emptySearch.visible.length === 0 &&
        emptySearch.status === "Mostrando 0 de 10 gambits" &&
        emptySearch.emptyHidden === false &&
        emptySearch.emptyText === "No hay gambits que coincidan con Ã‚Â«zzzÃ‚Â».",
      JSON.stringify(emptySearch)
    );

    await page.focus("#gambit-search");
    await page.keyboard.press("Escape");
    const clearedSearch = await page.evaluate(() => ({
      value: document.getElementById("gambit-search").value,
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
      emptyHidden: document.getElementById("search-empty").hidden,
      clearHidden: document.querySelector('[data-action="clear-search"]').hidden,
    }));
    check(
      "Escape vacÃƒÂ­a la bÃƒÂºsqueda y restaura las 10 fichas",
      clearedSearch.value === "" &&
        clearedSearch.visible.length === 10 &&
        clearedSearch.status === "Mostrando 10 de 10 gambits" &&
        clearedSearch.emptyHidden === true &&
        clearedSearch.clearHidden === true,
      JSON.stringify(clearedSearch)
    );

    await page.fill("#gambit-search", "scotch");
    await page.click('[data-action="clear-search"]');
    const buttonCleared = await page.evaluate(() => ({
      value: document.getElementById("gambit-search").value,
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
      emptyHidden: document.getElementById("search-empty").hidden,
      clearHidden: document.querySelector('[data-action="clear-search"]').hidden,
      activeId: document.activeElement && document.activeElement.id,
    }));
    check(
      "el botÃƒÂ³n de limpiar vacÃƒÂ­a la bÃƒÂºsqueda, restaura las 10 fichas y enfoca el campo",
      buttonCleared.value === "" &&
        buttonCleared.visible.length === 10 &&
        buttonCleared.status === "Mostrando 10 de 10 gambits" &&
        buttonCleared.emptyHidden === true &&
        buttonCleared.clearHidden === true &&
        buttonCleared.activeId === "gambit-search",
      JSON.stringify(buttonCleared)
    );

    await page.fill("#gambit-search", "scotch");
    await page.click('[data-gambit-id="scotch"] .gambit-card__link');
    await waitForGambit(page, "Scotch Gambit");
    await page.click(".back-link");
    await waitForHome(page);
    const persistedSearch = await page.evaluate(() => ({
      hash: location.hash,
      value: document.getElementById("gambit-search").value,
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
    }));
    check(
      "la bÃƒÂºsqueda se mantiene al volver del detalle",
      persistedSearch.hash === "#/" &&
        persistedSearch.value === "scotch" &&
        JSON.stringify(persistedSearch.visible) === JSON.stringify(["scotch", "scotch-v2"]) &&
        persistedSearch.status === "Mostrando 2 de 10 gambits",
      JSON.stringify(persistedSearch)
    );
    await page.focus("#gambit-search");
    await page.keyboard.press("Escape");

    const sprite = await page.evaluate(() => {
      const needed = ["piece-p", "piece-n", "piece-b", "piece-r", "piece-q", "piece-k"];
      const symbols = needed.filter((id) => document.getElementById(id));
      const refs = [...document.querySelectorAll(".piece use")].map(
        (use) => use.getAttribute("href") || use.getAttribute("xlink:href") || ""
      );
      return {
        symbols,
        broken: refs.filter((href) => !document.getElementById(href.replace(/^#/, ""))).length,
        refs: refs.length,
      };
    });
    check(
      "sprite de piezas completo y referencias vÃƒÂ¡lidas",
      sprite.symbols.length === 6 && sprite.refs > 0 && sprite.broken === 0,
      JSON.stringify(sprite)
    );
    await shot(page, "home-desktop.png");

    /* ---------- Mobile home and overflow ---------- */
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const mobileErrors = watchErrors(mobile);
    await mobile.goto(PAGE_URL);
    await waitForHome(mobile);
    const homeOverflow = await mobile.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    check(
      "la home no desborda horizontalmente en mÃƒÂ³vil",
      homeOverflow.scrollWidth <= homeOverflow.innerWidth,
      JSON.stringify(homeOverflow)
    );
    await shot(mobile, "home-mobile.png");

    await mobile.fill("#gambit-search", "scotch");
    const mobileSearch = await mobile.evaluate(() => ({
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      clearHidden: document.querySelector('[data-action="clear-search"]').hidden,
      clearRect: (() => {
        const rect = document.querySelector('[data-action="clear-search"]').getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      })(),
    }));
    check(
      "buscar por nombre en mÃƒÂ³vil filtra sin desbordar y muestra un botÃƒÂ³n de limpiar tÃƒÂ¡ctil",
      JSON.stringify(mobileSearch.visible) === JSON.stringify(["scotch", "scotch-v2"]) &&
        mobileSearch.scrollWidth <= mobileSearch.innerWidth &&
        mobileSearch.clearHidden === false &&
        mobileSearch.clearRect.width >= 44 &&
        mobileSearch.clearRect.height >= 44,
      JSON.stringify(mobileSearch)
    );
    await mobile.click('[data-action="clear-search"]');
    const mobileCleared = await mobile.evaluate(() => ({
      value: document.getElementById("gambit-search").value,
      visible: [...document.querySelectorAll("#catalog .gambit-card")].filter((el) => !el.hidden)
        .length,
      clearHidden: document.querySelector('[data-action="clear-search"]').hidden,
      activeId: document.activeElement && document.activeElement.id,
    }));
    check(
      "el botÃƒÂ³n de limpiar en mÃƒÂ³vil vacÃƒÂ­a la bÃƒÂºsqueda y restaura las 10 fichas",
      mobileCleared.value === "" &&
        mobileCleared.visible === 10 &&
        mobileCleared.clearHidden === true &&
        mobileCleared.activeId === "gambit-search",
      JSON.stringify(mobileCleared)
    );

    /* ---------- Detail from home card (DanÃƒÂ©s) ---------- */
    await page.click('[data-gambit-id="danes"] .gambit-card__link');
    await waitForGambit(page, "Danish Gambit");
    check(
      "hash y tÃƒÂ­tulo del documento al abrir DanÃƒÂ©s",
      (await page.evaluate(() => location.hash)) === "#/gambito/danes" &&
        (await page.title()).includes("Danish Gambit"),
      `hash=${await page.evaluate(() => location.hash)} title=${await page.title()}`
    );
    check(
      "foco en #main tras renderizar la ruta",
      (await page.evaluate(() => document.activeElement && document.activeElement.id)) === "main"
    );

    const boardDetail = await page.evaluate(() => ({
      squares: document.querySelectorAll("#main-board .square").length,
      pieces: document.querySelectorAll("#main-board .piece").length,
      orientation: (document.querySelector("#main-board .board") || { dataset: {} }).dataset.orientation,
    }));
    check(
      "#main-board tiene 64 casillas, 32 piezas y orientaciÃƒÂ³n blanca",
      boardDetail.squares === 64 &&
        boardDetail.pieces === 32 &&
        boardDetail.orientation === "white",
      JSON.stringify(boardDetail)
    );
    check(
      "estado inicial del visor: paso 1 de 15 y 1. e4",
      (await readText(page, "#step-status")) === "Paso 1 de 15" &&
        (await readText(page, "#current-move")) === "1. e4"
    );
    const firstHl = await highlights(page);
    check(
      "resaltado inicial e2 -> e4",
      firstHl.from.length === 1 &&
        firstHl.from[0] === "e2" &&
        firstHl.to.length === 1 &&
        firstHl.to[0] === "e4",
      JSON.stringify(firstHl)
    );

    /* ---------- Next / previous ---------- */
    await page.click('#viewer [data-action="next"]');
    const secondHl = await highlights(page);
    check(
      "Siguiente avanza a 1... e5 con e7/e5 resaltadas",
      (await readText(page, "#current-move")) === "1... e5" &&
        (await readText(page, "#step-status")) === "Paso 2 de 15" &&
        secondHl.from[0] === "e7" &&
        secondHl.to[0] === "e5",
      JSON.stringify(secondHl)
    );
    await page.click('#viewer [data-action="prev"]');
    check("Anterior vuelve a 1. e4", (await readText(page, "#current-move")) === "1. e4");

    /* ---------- Keyboard and bounds ---------- */
    await page.keyboard.press("End");
    const endState = await page.evaluate(() => ({
      move: document.getElementById("current-move").textContent.trim(),
      status: document.getElementById("step-status").textContent.trim(),
      nextDisabled: document.querySelector('[data-action="next"]').disabled,
      prevDisabled: document.querySelector('[data-action="prev"]').disabled,
    }));
    check(
      "Fin lleva al ÃƒÂºltimo paso y deshabilita Siguiente",
      endState.move === "8. Qxd8" &&
        endState.status === "Paso 15 de 15" &&
        endState.nextDisabled === true &&
        endState.prevDisabled === false,
      JSON.stringify(endState)
    );

    await page.keyboard.press("Home");
    const homeState = await page.evaluate(() => ({
      move: document.getElementById("current-move").textContent.trim(),
      status: document.getElementById("step-status").textContent.trim(),
      prevDisabled: document.querySelector('[data-action="prev"]').disabled,
      highlighted: document.querySelectorAll("#main-board .square.is-from, #main-board .square.is-to").length,
      activeMoves: document.querySelectorAll("#moves [aria-current]").length,
    }));
    check(
      "Inicio lleva al paso 0 sin resaltado ni jugada activa",
      homeState.move === "PosiciÃƒÂ³n inicial" &&
        homeState.status === "Paso 0 de 15" &&
        homeState.prevDisabled === true &&
        homeState.highlighted === 0 &&
        homeState.activeMoves === 0,
      JSON.stringify(homeState)
    );

    await page.keyboard.press("ArrowRight");
    check("ArrowRight desde 0 lleva a 1. e4", (await readText(page, "#current-move")) === "1. e4");
    await page.keyboard.press("ArrowLeft");
    check(
      "ArrowLeft vuelve a PosiciÃƒÂ³n inicial",
      (await readText(page, "#current-move")) === "PosiciÃƒÂ³n inicial"
    );
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    check(
      "ArrowRight dos veces llega al paso 2",
      (await readText(page, "#current-move")) === "1... e5"
    );

    await page.focus('#moves [data-step="1"]');
    await page.keyboard.press("ArrowRight");
    check(
      "ArrowRight con foco en la lista de jugadas avanza",
      (await readText(page, "#current-move")) === "2. d4"
    );
    await page.keyboard.press("Control+ArrowRight");
    await page.keyboard.press("Meta+ArrowRight");
    check(
      "Ctrl+ArrowRight y Meta+ArrowRight no cambian de paso",
      (await readText(page, "#current-move")) === "2. d4"
    );

    /* ---------- Move list jump and notes ---------- */
    const danesNote = await page.evaluate(
      () => window.GAMBITS.find((g) => g.id === "danes").steps[7].note
    );
    await page.click('#moves [data-step="7"]');
    const noteState = await page.evaluate(() => {
      const note = document.getElementById("move-note");
      return { hidden: note.hidden, text: note.textContent };
    });
    check(
      "clic en la jugada 7 muestra 4. Bc4 y su nota",
      (await readText(page, "#current-move")) === "4. Bc4" &&
        noteState.hidden === false &&
        noteState.text === danesNote &&
        JSON.stringify(await activeMoves(page)) === JSON.stringify(["7"]),
      JSON.stringify(noteState)
    );
    await shot(page, "detail-desktop.png");

    await page.click('#moves [data-step="1"]');
    const hiddenNote = await page.$eval("#move-note", (el) => ({
      hidden: el.hidden,
      text: el.textContent,
    }));
    check(
      "el paso sin nota mantiene #move-note oculta y vacÃƒÂ­a",
      hiddenNote.hidden === true && hiddenNote.text === "",
      JSON.stringify(hiddenNote)
    );

    /* ---------- Focus stays on Next after click ---------- */
    await page.click('#viewer [data-action="next"]');
    const focusState = await page.evaluate(() => ({
      move: document.getElementById("current-move").textContent.trim(),
      activeAction: document.activeElement && document.activeElement.dataset
        ? document.activeElement.dataset.action
        : null,
    }));
    check(
      "tras pulsar Siguiente el foco permanece en el botÃƒÂ³n",
      focusState.move === "1... e5" && focusState.activeAction === "next",
      JSON.stringify(focusState)
    );

    /* ---------- Black orientation, deep link and reload ---------- */
    await page.goto(PAGE_URL + "#/gambito/englund");
    await waitForGambit(page, "Englund Gambit");
    const englund = await page.evaluate(() => ({
      move: document.getElementById("current-move").textContent.trim(),
      status: document.getElementById("step-status").textContent.trim(),
      orientation: document.querySelector("#main-board .board").dataset.orientation,
      firstSquare: document.querySelector("#main-board .square").dataset.square,
      caption: document.querySelector("#main-board figcaption").textContent.trim(),
      title: document.title,
    }));
    check(
      "deep link a Englund: orientaciÃƒÂ³n negras, h1 abajo y paso 1",
      englund.move === "1. d4" &&
        englund.status === "Paso 1 de 12" &&
        englund.orientation === "black" &&
        englund.firstSquare === "h1" &&
        englund.caption === "Vista desde las negras" &&
        englund.title.includes("Englund Gambit"),
      JSON.stringify(englund)
    );

    await page.reload();
    await waitForGambit(page, "Englund Gambit");
    check(
      "recargar mantiene el detalle de Englund en el paso 1",
      (await readText(page, "#current-move")) === "1. d4"
    );

    await page.goto(PAGE_URL + "#/gambito/stafford-v2");
    await waitForGambit(page, "Stafford Gambit V2");
    const videoLink = await page.$eval(".detail__video-link", (el) => ({
      href: el.href,
      target: el.target,
      rel: el.rel,
      text: el.textContent.trim(),
    }));
    check(
      "Stafford Gambit V2 muestra el enlace externo de vídeo",
      videoLink.href === "https://www.tiktok.com/@officialhappychess/video/7546624094586916129" &&
        videoLink.target === "_blank" &&
        videoLink.rel.includes("noopener") &&
        videoLink.rel.includes("noreferrer") &&
        videoLink.text.includes("Ver vídeo"),
      JSON.stringify(videoLink)
    );

    /* ---------- All-positions toggle and grid (DanÃƒÂ©s) ---------- */
    await page.goto(PAGE_URL + "#/gambito/danes");
    await waitForGambit(page, "Danish Gambit");

    const initialToggle = await page.evaluate(() => {
      const toggle = document.querySelector('[data-action="toggle-all"]');
      const grid = document.getElementById("all-positions");
      return {
        hidden: grid.hidden,
        expanded: toggle.getAttribute("aria-expanded"),
        text: toggle.textContent.trim(),
      };
    });
    check(
      "rejilla oculta y toggle cerrado al entrar",
      initialToggle.hidden === true &&
        initialToggle.expanded === "false" &&
        initialToggle.text === "Ver todas las posiciones",
      JSON.stringify(initialToggle)
    );

    await page.click('[data-action="toggle-all"]');
    await page.waitForSelector("#all-positions .position-card", { timeout: 5000 });
    const openToggle = await page.evaluate(() => {
      const toggle = document.querySelector('[data-action="toggle-all"]');
      const grid = document.getElementById("all-positions");
      return {
        hidden: grid.hidden,
        expanded: toggle.getAttribute("aria-expanded"),
        text: toggle.textContent.trim(),
      };
    });
    check(
      "el toggle abre la rejilla y cambia texto/aria-expanded",
      openToggle.hidden === false &&
        openToggle.expanded === "true" &&
        openToggle.text === "Ocultar todas las posiciones",
      JSON.stringify(openToggle)
    );

    const cardInfo = await page.$$eval("#all-positions .position-card", (els) =>
      els.map((el) => ({
        step: el.dataset.step,
        label: (el.querySelector(".position-label") || {}).textContent || "",
        squares: el.querySelectorAll(".board--mini .square").length,
      }))
    );
    check(
      "16 tarjetas de posiciÃƒÂ³n con etiquetas Inicio / 1. e4 / 8. Qxd8",
      cardInfo.length === 16 &&
        cardInfo[0].label.trim() === "Inicio" &&
        cardInfo[1].label.trim() === "1. e4" &&
        cardInfo[15].label.trim() === "8. Qxd8" &&
        cardInfo.every((card) => card.squares === 64),
      JSON.stringify(cardInfo.map((card) => `${card.step}:${card.label.trim()}:${card.squares}`))
    );
    check(
      "la tarjeta del paso actual (1) es la activa al abrir la rejilla",
      JSON.stringify(await activeCards(page)) === JSON.stringify(["1"]),
      JSON.stringify(await activeCards(page))
    );

    await page.click('#all-positions .position-card[data-step="0"]');
    await waitForScrollSettle(page);
    check(
      "pulsar la tarjeta Inicio lleva el visor al paso 0 y la marca activa",
      (await readText(page, "#current-move")) === "PosiciÃƒÂ³n inicial" &&
        JSON.stringify(await activeCards(page)) === JSON.stringify(["0"]),
      JSON.stringify(await activeCards(page))
    );

    await page.click('#all-positions .position-card[data-step="7"]');
    await waitForScrollSettle(page);
    const gridJump = await page.evaluate(() => ({
      move: document.getElementById("current-move").textContent.trim(),
      gridHidden: document.getElementById("all-positions").hidden,
      activeCards: [...document.querySelectorAll("#all-positions [aria-current]")].map(
        (el) => el.dataset.step
      ),
    }));
    check(
      "pulsar la tarjeta 7 salta a 4. Bc4, la marca activa y mantiene la rejilla abierta",
      gridJump.move === "4. Bc4" &&
        gridJump.gridHidden === false &&
        JSON.stringify(gridJump.activeCards) === JSON.stringify(["7"]),
      JSON.stringify(gridJump)
    );
    await shot(page, "positions-desktop.png");

    await page.click('[data-action="toggle-all"]');
    const closedToggle = await page.evaluate(() => {
      const toggle = document.querySelector('[data-action="toggle-all"]');
      return {
        hidden: document.getElementById("all-positions").hidden,
        expanded: toggle.getAttribute("aria-expanded"),
        text: toggle.textContent.trim(),
      };
    });
    check(
      "el segundo clic colapsa la rejilla",
      closedToggle.hidden === true &&
        closedToggle.expanded === "false" &&
        closedToggle.text === "Ver todas las posiciones",
      JSON.stringify(closedToggle)
    );

    /* ---------- Changing gambit resets step and grid ---------- */
    await page.click(".brand");
    await waitForHome(page);
    await page.click('[data-gambit-id="englund"] .gambit-card__link');
    await waitForGambit(page, "Englund Gambit");
    const englundReset = await page.evaluate(() => ({
      move: document.getElementById("current-move").textContent.trim(),
      gridHidden: document.getElementById("all-positions").hidden,
      expanded: document.querySelector('[data-action="toggle-all"]').getAttribute("aria-expanded"),
      toggleText: document.querySelector('[data-action="toggle-all"]').textContent.trim(),
    }));
    check(
      "al entrar en otro gambit la rejilla queda colapsada y el paso vuelve a 1",
      englundReset.move === "1. d4" &&
        englundReset.gridHidden === true &&
        englundReset.expanded === "false" &&
        englundReset.toggleText === "Ver todas las posiciones",
      JSON.stringify(englundReset)
    );

    /* ---------- Invalid routes and unknown id ---------- */
    await page.evaluate(() => {
      location.hash = "#/no-existe";
    });
    await waitForNotFound(page);
    const notFound = await page.evaluate(() => {
      const link = document.querySelector(".not-found a[href='#/']");
      const main = document.getElementById("main");
      return {
        hash: location.hash,
        title: document.title,
        h1: document.querySelector(".not-found h1").textContent.trim(),
        hasLink: Boolean(link),
        activeId: document.activeElement && document.activeElement.id,
        labelledBy: main && main.getAttribute("aria-labelledby"),
      };
    });
    check(
      "hash desconocido muestra .not-found con enlace a la home",
      notFound.hash === "#/no-existe" &&
        notFound.title === "Gambito no encontrado Ã¢â‚¬â€ Gambits" &&
        notFound.h1 === "Gambito no encontrado" &&
        notFound.hasLink === true &&
        notFound.activeId === "main" &&
        notFound.labelledBy === "not-found-title",
      JSON.stringify(notFound)
    );

    // Return home first so the next not-found view cannot be the stale DOM from above.
    await page.click(".not-found a[href='#/']");
    await waitForHome(page);
    await page.evaluate(() => {
      location.hash = "#/gambito/no-existe";
    });
    await waitForNotFound(page);
    const unknownGambit = await page.evaluate(() => {
      const link = document.querySelector(".not-found a[href='#/']");
      const main = document.getElementById("main");
      return {
        hash: location.hash,
        title: document.title,
        h1: document.querySelector(".not-found h1").textContent.trim(),
        hasLink: Boolean(link),
        activeId: document.activeElement && document.activeElement.id,
        labelledBy: main && main.getAttribute("aria-labelledby"),
        cards: document.querySelectorAll("#catalog .gambit-card").length,
      };
    });
    check(
      "id de gambit desconocido muestra .not-found",
      unknownGambit.hash === "#/gambito/no-existe" &&
        unknownGambit.title === "Gambito no encontrado Ã¢â‚¬â€ Gambits" &&
        unknownGambit.h1 === "Gambito no encontrado" &&
        unknownGambit.hasLink === true &&
        unknownGambit.activeId === "main" &&
        unknownGambit.labelledBy === "not-found-title" &&
        unknownGambit.cards === 0,
      JSON.stringify(unknownGambit)
    );

    await page.click(".not-found a[href='#/']");
    await waitForHome(page);
    const homeCards = await page.$$eval("#catalog .gambit-card", (els) => els.length);
    check(
      "el enlace de .not-found vuelve a la home con 10 fichas",
      homeCards === 10 && (await page.evaluate(() => location.hash)) === "#/",
      `fichas=${homeCards}`
    );

    /* ---------- Back/forward and home scroll restoration (mobile 390x600) ---------- */
    await mobile.setViewportSize({ width: 390, height: 600 });
    await mobile.goto(PAGE_URL);
    await waitForHome(mobile);
    await mobile.$eval("#catalog .gambit-card:last-child", (el) =>
      el.scrollIntoView({ block: "center" })
    );
    await mobile.waitForTimeout(120);
    const savedScroll = await mobile.evaluate(() => window.scrollY);
    check("la home mÃƒÂ³vil se puede desplazar hasta la ÃƒÂºltima ficha", savedScroll > 50, `scrollY=${savedScroll}`);

    await mobile.click("#catalog .gambit-card:last-child .gambit-card__link");
    await waitForGambit(mobile, "Alien Gambit");
    check(
      "clic en la ÃƒÂºltima ficha abre su detalle",
      (await mobile.evaluate(() => location.hash)) === "#/gambito/alien"
    );

    await mobile.goBack();
    await waitForHome(mobile);
    await mobile
      .waitForFunction(
        (target) => Math.abs(window.scrollY - target) <= 2,
        savedScroll,
        { timeout: 2000 }
      )
      .catch(() => {});
    const restoredScroll = await mobile.evaluate(() => window.scrollY);
    check(
      "AtrÃƒÂ¡s restaura la posiciÃƒÂ³n de scroll de la home (Ã‚Â±2 px)",
      Math.abs(restoredScroll - savedScroll) <= 2,
      `guardado=${savedScroll} restaurado=${restoredScroll}`
    );

    await mobile.goForward();
    await waitForGambit(mobile, "Alien Gambit");
    check(
      "Adelante vuelve al detalle de Alien Gambit",
      (await readText(mobile, "#current-move")) === "1. e4"
    );

    /* ---------- Mobile detail with grid open ---------- */
    await mobile.setViewportSize({ width: 390, height: 844 });
    await mobile.goto(PAGE_URL + "#/gambito/dama");
    await waitForGambit(mobile, "Queen's Gambit");
    await shot(mobile, "detail-mobile.png");
    await mobile.click('[data-action="toggle-all"]');
    await mobile.waitForSelector("#all-positions .position-card", { timeout: 5000 });
    await shot(mobile, "positions-mobile.png");
    const detailOverflow = await mobile.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      gridHidden: document.getElementById("all-positions").hidden,
    }));
    check(
      "detalle mÃƒÂ³vil con la rejilla abierta no desborda horizontalmente",
      detailOverflow.gridHidden === false &&
        detailOverflow.scrollWidth <= detailOverflow.innerWidth,
      JSON.stringify(detailOverflow)
    );
    check("sin errores de consola en mÃƒÂ³vil", mobileErrors.length === 0, mobileErrors.join(" | "));
    await mobile.close();

    /* ---------- Favourites ---------- */
    const favPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const favErrors = watchErrors(favPage);
    await favPage.goto(PAGE_URL);
    await waitForHome(favPage);

    const favInitial = await favPage.evaluate(() => ({
      cards: document.querySelectorAll("#catalog .gambit-card").length,
      stars: [...document.querySelectorAll("#catalog .favorite-toggle")].map((el) =>
        el.getAttribute("aria-pressed")
      ),
      nested: document.querySelectorAll("#catalog .gambit-card a button, #catalog .gambit-card button a, #catalog .gambit-card a a").length,
      starRects: (() => {
        const rect = document.querySelector("#catalog .favorite-toggle").getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      })(),
    }));
    check(
      "home inicial: 10 fichas, 10 estrellas sin marcar, sin anidamiento interactivo y botÃƒÂ³n tÃƒÂ¡ctil",
      favInitial.cards === 10 &&
        favInitial.stars.length === 10 &&
        favInitial.stars.every((v) => v === "false") &&
        favInitial.nested === 0 &&
        favInitial.starRects.width >= 44 &&
        favInitial.starRects.height >= 44,
      JSON.stringify(favInitial)
    );

    await favPage.click('[data-gambit-id="scotch"] .favorite-toggle');
    const favToggle = await favPage.evaluate(() => ({
      hash: location.hash,
      pressed: document.querySelector('[data-gambit-id="scotch"] .favorite-toggle').getAttribute("aria-pressed"),
      title: document.querySelector('[data-gambit-id="scotch"] .favorite-toggle').getAttribute("title"),
      stored: localStorage.getItem("gambits:favorites:v1"),
    }));
    check(
      "pulsar la estrella marca en home sin navegar y guarda en localStorage",
      favToggle.hash === "#/" &&
        favToggle.pressed === "true" &&
        favToggle.title === "Quitar de favoritos" &&
        favToggle.stored === '["scotch"]',
      JSON.stringify(favToggle)
    );
    await favPage.click('[data-gambit-id="scotch"] .favorite-toggle');
    const favUnToggle = await favPage.evaluate(() => ({
      pressed: document.querySelector('[data-gambit-id="scotch"] .favorite-toggle').getAttribute("aria-pressed"),
      stored: localStorage.getItem("gambits:favorites:v1"),
    }));
    check(
      "pulsar de nuevo desmarca y guarda lista vacÃƒÂ­a",
      favUnToggle.pressed === "false" &&
        favUnToggle.stored === "[]",
      JSON.stringify(favUnToggle)
    );

    await favPage.click('[data-gambit-id="scotch"] .favorite-toggle');
    await favPage.click('[data-gambit-id="danes"] .favorite-toggle');
    await favPage.click('[data-gambit-id="scotch"] .gambit-card__link');
    await waitForGambit(favPage, "Scotch Gambit");
    const favDetail = await favPage.evaluate(() => ({
      pressed: document.querySelector(".detail__title-row .favorite-toggle").getAttribute("aria-pressed"),
      label: document.querySelector(".detail__title-row .favorite-toggle").getAttribute("aria-label"),
      stored: localStorage.getItem("gambits:favorites:v1"),
    }));
    check(
      "detalle: estrella marcada con nombre accesible constante y almacenamiento con scotch,danes",
      favDetail.pressed === "true" &&
        favDetail.label === "Favorito: Scotch Gambit" &&
        favDetail.stored === '["scotch","danes"]',
      JSON.stringify(favDetail)
    );
    await favPage.click(".detail__title-row .favorite-toggle");
    const favDetailOff = await favPage.evaluate(() => localStorage.getItem("gambits:favorites:v1"));
    check(
      "alternar en detalle quita scotch: almacenamiento [danes]",
      favDetailOff === '["danes"]',
      `stored=${favDetailOff}`
    );
    await favPage.click(".detail__title-row .favorite-toggle");
    const favDetailOn = await favPage.evaluate(() => localStorage.getItem("gambits:favorites:v1"));
    check(
      "segundo clic vuelve a marcar: almacenamiento danes,scotch",
      favDetailOn === '["danes","scotch"]',
      `stored=${favDetailOn}`
    );

    await favPage.reload();
    await waitForGambit(favPage, "Scotch Gambit");
    const favReload = await favPage.evaluate(() => ({
      pressed: document.querySelector(".detail__title-row .favorite-toggle").getAttribute("aria-pressed"),
    }));
    check(
      "recarga del detalle mantiene la estrella marcada",
      favReload.pressed === "true",
      JSON.stringify(favReload)
    );
    await favPage.click(".back-link");
    await waitForHome(favPage);
    const favHomeStars = await favPage.evaluate(() => ({
      danes: document.querySelector('[data-gambit-id="danes"] .favorite-toggle').getAttribute("aria-pressed"),
      scotch: document.querySelector('[data-gambit-id="scotch"] .favorite-toggle').getAttribute("aria-pressed"),
      stored: localStorage.getItem("gambits:favorites:v1"),
    }));
    check(
      "vuelta a home: solo danes y scotch marcados, resto sin marcar",
      favHomeStars.danes === "true" &&
        favHomeStars.scotch === "true" &&
        favHomeStars.stored === '["danes","scotch"]',
      JSON.stringify(favHomeStars)
    );

    await favPage.evaluate(() => {
      localStorage.setItem("gambits:favorites:v1", "{bad");
    });
    await favPage.reload();
    await waitForHome(favPage);
    const favCorrupt1 = await favPage.evaluate(() => ({
      stars: [...document.querySelectorAll("#catalog .favorite-toggle")].map((el) =>
        el.getAttribute("aria-pressed")
      ),
    }));
    check(
      "almacenamiento corrupto JSON no marca nada y no da errores",
      favCorrupt1.stars.length === 10 && favCorrupt1.stars.every((v) => v === "false"),
      JSON.stringify(favCorrupt1)
    );
    await favPage.evaluate(() => {
      localStorage.setItem("gambits:favorites:v1", '["nope","danes","danes",7]');
    });
    await favPage.reload();
    await waitForHome(favPage);
    const favCorrupt2 = await favPage.evaluate(() => ({
      danes: document.querySelector('[data-gambit-id="danes"] .favorite-toggle').getAttribute("aria-pressed"),
      scotch: document.querySelector('[data-gambit-id="scotch"] .favorite-toggle').getAttribute("aria-pressed"),
    }));
    check(
      "ids desconocidos, duplicados y no cadena se filtran: solo danes marcado",
      favCorrupt2.danes === "true" && favCorrupt2.scotch === "false",
      JSON.stringify(favCorrupt2)
    );

    const blockedPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const blockedErrors = watchErrors(blockedPage);
    await blockedPage.addInitScript(() => {
      Storage.prototype.setItem = function () {
        throw new Error("blocked");
      };
    });
    await blockedPage.goto(PAGE_URL);
    await waitForHome(blockedPage);
    await blockedPage.click('[data-gambit-id="scotch"] .favorite-toggle');
    const blockedState = await blockedPage.evaluate(() => ({
      pressed: document.querySelector('[data-gambit-id="scotch"] .favorite-toggle').getAttribute("aria-pressed"),
      hash: location.hash,
    }));
    check(
      "almacenamiento bloqueado: la estrella marca en memoria sin navegar ni errores",
      blockedState.pressed === "true" && blockedState.hash === "#/",
      JSON.stringify(blockedState)
    );
    check(
      "sin errores de consola en la pÃƒÂ¡gina de favoritos bloqueada",
      blockedErrors.length === 0,
      blockedErrors.join(" | ")
    );
    await blockedPage.close();
    check("sin errores de consola en favoritos", favErrors.length === 0, favErrors.join(" | "));
    await favPage.close();

    /* ---------- Favourites filter ---------- */
    const filterPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const filterErrors = watchErrors(filterPage);
    await filterPage.goto(PAGE_URL);
    await waitForHome(filterPage);
    await filterPage.evaluate(() => localStorage.clear());
    await filterPage.click('[data-gambit-id="danes"] .favorite-toggle');
    await filterPage.click('[data-gambit-id="scotch"] .favorite-toggle');
    await filterPage.click('[data-action="toggle-favorites-only"]');
    const filterOn = await filterPage.evaluate(() => ({
      pressed: document.querySelector('[data-action="toggle-favorites-only"]').getAttribute("aria-pressed"),
      hash: location.hash,
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
    }));
    check(
      "filtro solo favoritos activa aria-pressed sin navegar y deja danes,scotch",
      filterOn.pressed === "true" &&
        filterOn.hash === "#/" &&
        JSON.stringify(filterOn.visible) === JSON.stringify(["danes", "scotch"]) &&
        filterOn.status === "Mostrando 2 de 10 gambits",
      JSON.stringify(filterOn)
    );

    await filterPage.fill("#gambit-search", "scotch");
    const filterSearch = await filterPage.evaluate(() => ({
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
    }));
    check(
      "filtro combinado con bÃƒÂºsqueda scotch deja solo scotch",
      JSON.stringify(filterSearch.visible) === JSON.stringify(["scotch"]) &&
        filterSearch.status === "Mostrando 1 de 10 gambits",
      JSON.stringify(filterSearch)
    );
    await filterPage.fill("#gambit-search", "zzz");
    const filterNoMatch = await filterPage.evaluate(() => ({
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
      emptyHidden: document.getElementById("search-empty").hidden,
      emptyText: document.getElementById("search-empty").textContent.trim(),
    }));
    check(
      "sin coincidencias con filtro: mensaje de favoritos y contador 0",
      filterNoMatch.visible.length === 0 &&
        filterNoMatch.status === "Mostrando 0 de 10 gambits" &&
        filterNoMatch.emptyHidden === false &&
        filterNoMatch.emptyText === "No hay gambits favoritos que coincidan con Ã‚Â«zzzÃ‚Â».",
      JSON.stringify(filterNoMatch)
    );
    await filterPage.click('[data-action="clear-search"]');
    const filterCleared = await filterPage.evaluate(() => ({
      value: document.getElementById("gambit-search").value,
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
      filterPressed: document.querySelector('[data-action="toggle-favorites-only"]').getAttribute("aria-pressed"),
      emptyHidden: document.getElementById("search-empty").hidden,
    }));
    check(
      "limpiar bÃƒÂºsqueda con filtro activo restaura danes,scotch y mantiene el filtro",
      filterCleared.value === "" &&
        JSON.stringify(filterCleared.visible) === JSON.stringify(["danes", "scotch"]) &&
        filterCleared.status === "Mostrando 2 de 10 gambits" &&
        filterCleared.filterPressed === "true" &&
        filterCleared.emptyHidden === true,
      JSON.stringify(filterCleared)
    );

    await filterPage.click('[data-gambit-id="scotch"] .gambit-card__link');
    await waitForGambit(filterPage, "Scotch Gambit");
    const filterDetailStar = await filterPage.evaluate(() =>
      document.querySelector(".detail__title-row .favorite-toggle").getAttribute("aria-pressed")
    );
    check("detalle desde filtro: estrella de scotch marcada", filterDetailStar === "true", filterDetailStar);
    await filterPage.click(".detail__title-row .favorite-toggle");
    await filterPage.click(".detail__title-row .favorite-toggle");
    await filterPage.click(".back-link");
    await waitForHome(filterPage);
    const filterBackHome = await filterPage.evaluate(() => ({
      filterPressed: document.querySelector('[data-action="toggle-favorites-only"]').getAttribute("aria-pressed"),
      value: document.getElementById("gambit-search").value,
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
      stored: localStorage.getItem("gambits:favorites:v1"),
    }));
    check(
      "vuelta del detalle conserva filtro, bÃƒÂºsqueda vacÃƒÂ­a y danes,scotch visibles",
      filterBackHome.filterPressed === "true" &&
        filterBackHome.value === "" &&
        JSON.stringify(filterBackHome.visible) === JSON.stringify(["danes", "scotch"]) &&
        filterBackHome.status === "Mostrando 2 de 10 gambits" &&
        filterBackHome.stored === '["danes","scotch"]',
      JSON.stringify(filterBackHome)
    );

    await filterPage.reload();
    await waitForHome(filterPage);
    const filterReload = await filterPage.evaluate(() => ({
      filterPressed: document.querySelector('[data-action="toggle-favorites-only"]').getAttribute("aria-pressed"),
      visible: document.querySelectorAll("#catalog .gambit-card:not([hidden])").length,
      danesStar: document.querySelector('[data-gambit-id="danes"] .favorite-toggle').getAttribute("aria-pressed"),
      scotchStar: document.querySelector('[data-gambit-id="scotch"] .favorite-toggle').getAttribute("aria-pressed"),
    }));
    check(
      "recarga reinicia el filtro pero conserva las estrellas marcadas",
      filterReload.filterPressed === "false" &&
        filterReload.visible === 10 &&
        filterReload.danesStar === "true" &&
        filterReload.scotchStar === "true",
      JSON.stringify(filterReload)
    );

    await filterPage.click('[data-action="toggle-favorites-only"]');
    await filterPage.click('[data-gambit-id="scotch"] .favorite-toggle');
    const unfavScotch = await filterPage.evaluate(() => ({
      active: document.activeElement && (document.activeElement.dataset.action || null),
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
    }));
    check(
      "desmarcar scotch con filtro oculta la ficha y mueve el foco al filtro",
      unfavScotch.active === "toggle-favorites-only" &&
        JSON.stringify(unfavScotch.visible) === JSON.stringify(["danes"]) &&
        unfavScotch.status === "Mostrando 1 de 10 gambits",
      JSON.stringify(unfavScotch)
    );
    await filterPage.click('[data-gambit-id="danes"] .favorite-toggle');
    const unfavDanes = await filterPage.evaluate(() => ({
      active: document.activeElement && (document.activeElement.dataset.action || null),
      visible: [...document.querySelectorAll("#catalog .gambit-card")]
        .filter((el) => !el.hidden)
        .map((el) => el.dataset.gambitId),
      status: document.getElementById("search-status").textContent.trim(),
      emptyHidden: document.getElementById("search-empty").hidden,
      emptyText: document.getElementById("search-empty").textContent.trim(),
      stored: localStorage.getItem("gambits:favorites:v1"),
    }));
    check(
      "desmarcar danes con filtro deja catÃƒÂ¡logo vacÃƒÂ­o con aviso y foco en filtro",
      unfavDanes.active === "toggle-favorites-only" &&
        unfavDanes.visible.length === 0 &&
        unfavDanes.status === "Mostrando 0 de 10 gambits" &&
        unfavDanes.emptyHidden === false &&
        unfavDanes.emptyText === "TodavÃƒÂ­a no hay gambits favoritos. Pulsa la estrella de cualquier gambit para aÃƒÂ±adirlo aquÃƒÂ­." &&
        unfavDanes.stored === "[]",
      JSON.stringify(unfavDanes)
    );
    await filterPage.click('[data-action="toggle-favorites-only"]');
    const filterOff = await filterPage.evaluate(() => ({
      pressed: document.querySelector('[data-action="toggle-favorites-only"]').getAttribute("aria-pressed"),
      visible: document.querySelectorAll("#catalog .gambit-card:not([hidden])").length,
      status: document.getElementById("search-status").textContent.trim(),
      starsPressed: [...document.querySelectorAll("#catalog .favorite-toggle")].filter(
        (el) => el.getAttribute("aria-pressed") === "true"
      ).length,
      emptyHidden: document.getElementById("search-empty").hidden,
    }));
    check(
      "desactivar filtro restaura las 10 fichas sin estrellas y aviso oculto",
      filterOff.pressed === "false" &&
        filterOff.visible === 10 &&
        filterOff.status === "Mostrando 10 de 10 gambits" &&
        filterOff.starsPressed === 0 &&
        filterOff.emptyHidden === true,
      JSON.stringify(filterOff)
    );
    check("sin errores de consola en la pÃƒÂ¡gina de filtro", filterErrors.length === 0, filterErrors.join(" | "));
    await filterPage.close();

    /* ---------- Empty catalog guard (mutates the page only; run last) ---------- */
    await page.goto(PAGE_URL);
    await waitForHome(page);
    const errorsBeforeEmpty = errors.length;
    await page.evaluate(() => {
      window.GAMBITS.length = 0;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    await page.waitForSelector(".empty-state", { timeout: 5000 });
    await page.waitForTimeout(100);
    const emptyState = await page.evaluate(() => ({
      visible: Boolean(document.querySelector(".empty-state")),
      cards: document.querySelectorAll(".gambit-card").length,
      activeId: document.activeElement && document.activeElement.id,
    }));
    check(
      "catÃƒÂ¡logo vacÃƒÂ­o muestra .empty-state sin errores nuevos",
      emptyState.visible === true &&
        emptyState.cards === 0 &&
        errors.length === errorsBeforeEmpty,
      JSON.stringify({ emptyState, newErrors: errors.slice(errorsBeforeEmpty) })
    );
  } catch (err) {
    failures++;
    console.error("FAIL  smoke interrumpido -> " + err.message);
  }

  check("sin errores de consola en escritorio", errors.length === 0, errors.join(" | "));
  await browser.close();
  process.exitCode = failures ? 1 : 0;
})();
