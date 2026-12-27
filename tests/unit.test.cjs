"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const logic = require("../logic.js");

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4_FEN = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

const STEPS = [
  { san: null, fen: START_FEN, from: null, to: null, note: null },
  { san: "e4", fen: AFTER_E4_FEN, from: "e2", to: "e4", note: "controla el centro" },
  { san: "e5", fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", from: "e7", to: "e5", note: null },
  { san: "Nf3", fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2", from: "g1", to: "f3", note: null },
];
const GAMBIT = { id: "mini", name: "Mini", side: "white", steps: STEPS };

function count(html, pattern) {
  return (html.match(pattern) || []).length;
}

function squareTag(html, square) {
  const match = html.match(new RegExp(`<div class="[^"]*" data-square="${square}">[\\s\\S]*?</div>`));
  return match ? match[0] : "";
}

function squareOrder(html) {
  return [...html.matchAll(/data-square="([a-h][1-8])"/g)].map((m) => m[1]);
}

test("parseRoute reconoce home, detalle y rutas desconocidas", () => {
  assert.deepEqual(logic.parseRoute(""), { view: "home" });
  assert.deepEqual(logic.parseRoute("#"), { view: "home" });
  assert.deepEqual(logic.parseRoute("#/"), { view: "home" });
  assert.deepEqual(logic.parseRoute("#/gambito/englund"), { view: "gambit", id: "englund" });
  assert.deepEqual(logic.parseRoute("#/gambito/"), { view: "not-found" });
  assert.deepEqual(logic.parseRoute("#/gambito/englund/extra"), { view: "not-found" });
  assert.deepEqual(logic.parseRoute("#/otra-cosa"), { view: "not-found" });
  assert.deepEqual(logic.parseRoute("#/gambito/%E0%A4%A"), { view: "not-found" });
});

test("getGambit encuentra por id y devuelve null si no existe", () => {
  const gambits = [{ id: "englund" }];
  assert.equal(logic.getGambit(gambits, "englund").id, "englund");
  assert.equal(logic.getGambit(gambits, "nope"), null);
  assert.equal(logic.getGambit([], "englund"), null);
  assert.equal(logic.getGambit(null, "englund"), null);
});

test("normalizeSearch ignora mayúsculas, acentos y espacios extremos", () => {
  assert.equal(logic.normalizeSearch("  Danés  TÁCTICO "), "danes tactico");
  assert.equal(logic.normalizeSearch("peón"), "peon");
  assert.equal(logic.normalizeSearch(null), "");
  assert.equal(logic.normalizeSearch(42), "42");
});

test("filterGambits busca solo por el nombre del gambit", () => {
  const gambits = [
    {
      id: "scotch",
      name: "Scotch Gambit",
      opening: "Apertura escocesa",
      side: "white",
      character: "arriesgado",
      summary: "Entrega el caballo en f7 para arrastrar al rey.",
    },
    {
      id: "scotch-v2",
      name: "Scotch Gambit V2",
      opening: "Apertura escocesa",
      side: "white",
      character: "tactico",
      summary: "Presión sobre f7 con alfil y dama.",
    },
    {
      id: "danes",
      name: "Danish Gambit",
      opening: "Apertura danesa",
      side: "white",
      character: "tactico",
      summary: "Sacrifica peones para abrir líneas.",
    },
    {
      id: "englund",
      name: "Englund Gambit",
      opening: "Apertura de peón de dama",
      side: "black",
      character: "arriesgado",
      summary: "Celada contra el peón de dama.",
    },
  ];
  const ids = (query) => logic.filterGambits(gambits, query).map((gambit) => gambit.id);

  assert.deepEqual(ids(""), ["scotch", "scotch-v2", "danes", "englund"]);
  assert.deepEqual(ids("   "), ["scotch", "scotch-v2", "danes", "englund"]);
  assert.deepEqual(ids("scotch"), ["scotch", "scotch-v2"]);
  assert.deepEqual(ids("V2"), ["scotch-v2"]);
  assert.deepEqual(ids("scotch v2"), ["scotch-v2"]);
  assert.deepEqual(ids("DANISH"), ["danes"]);
  assert.deepEqual(ids("gambit"), ["scotch", "scotch-v2", "danes", "englund"]);
  assert.deepEqual(ids("escocesa"), []);
  assert.deepEqual(ids("danesa"), []);
  assert.deepEqual(ids("negras"), []);
  assert.deepEqual(ids("arriesgado"), []);
  assert.deepEqual(ids("tactico"), []);
  assert.deepEqual(ids("caballo"), []);
  assert.deepEqual(ids("f7"), []);
  assert.deepEqual(ids("zzz"), []);
  assert.deepEqual(logic.filterGambits(null, "scotch"), []);
  assert.notEqual(logic.filterGambits(gambits, ""), gambits);
});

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
    { id: "englund", name: "Englund Gambit" },
    { id: "scotch", name: "Scotch Gambit" },
    { id: "scotch-v2", name: "Scotch Gambit V2" },
    { id: "danes", name: "Danish Gambit" },
  ];
  const ids = (options) => logic.filterCatalog(gambits, options).map((g) => g.id);
  assert.deepEqual(ids({}), ["englund", "scotch", "scotch-v2", "danes"]);
  assert.deepEqual(
    ids({ query: "", favoritesOnly: false, favorites: ["scotch"] }),
    ["englund", "scotch", "scotch-v2", "danes"]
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
    ids({ query: "gambit", favoritesOnly: true, favorites: ["scotch-v2", "englund"] }),
    ["englund", "scotch-v2"]
  );
  assert.deepEqual(ids({ query: "scotch", favoritesOnly: true, favorites: [] }), []);
  assert.deepEqual(ids({ query: "scotch", favoritesOnly: true, favorites: ["nope"] }), []);
  assert.deepEqual(ids({ query: "zzz", favoritesOnly: true, favorites: ["scotch"] }), []);
  assert.deepEqual(logic.filterCatalog(null, { favoritesOnly: true, favorites: ["scotch"] }), []);
});

test("formatMoveLabel numera blancas y negras", () => {
  assert.equal(logic.formatMoveLabel(1, "e4"), "1. e4");
  assert.equal(logic.formatMoveLabel(2, "e5"), "1... e5");
  assert.equal(logic.formatMoveLabel(7, "b4"), "4. b4");
  assert.equal(logic.formatMoveLabel(10, "Bb4+"), "5... Bb4+");
  assert.throws(() => logic.formatMoveLabel(0, "e4"));
  assert.throws(() => logic.formatMoveLabel(1.5, "e4"));
});

test("parseFen lee la posición inicial y rechaza FEN inválidos", () => {
  const rows = logic.parseFen(START_FEN);
  assert.equal(rows.length, 8);
  assert.ok(rows.every((row) => row.length === 8));
  assert.deepEqual(rows[0], ["r", "n", "b", "q", "k", "b", "n", "r"]);
  assert.deepEqual(rows[3], [null, null, null, null, null, null, null, null]);
  assert.deepEqual(rows[7], ["R", "N", "B", "Q", "K", "B", "N", "R"]);

  const invalid = [
    "",
    "8/8/8/8/8/8/8",
    "8/8/8/8/8/8/8/8/8",
    "9/8/8/8/8/8/8/8",
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNX",
    "4/8/8/8/8/8/8/8",
  ];
  for (const fen of invalid) {
    assert.throws(() => logic.parseFen(fen), `debería fallar: ${fen}`);
  }
});

test("boardMarkup pinta 64 casillas, piezas, resaltado y coordenadas", () => {
  const html = logic.boardMarkup({
    fen: AFTER_E4_FEN,
    orientation: "white",
    from: "e2",
    to: "e4",
    coordinates: true,
    label: "Posición tras 1. e4",
  });

  assert.ok(html.startsWith('<figure class="board-figure board-figure--main"'));
  assert.ok(html.includes('aria-label="Posición tras 1. e4"'));
  assert.ok(html.includes('<div class="board board--main" data-orientation="white">'));
  assert.ok(html.includes("<figcaption>Vista desde las blancas</figcaption>"));
  assert.equal(count(html, /class="square /g), 64);
  assert.equal(count(html, /class="square square--light(?:\s|")/g), 32);
  assert.equal(count(html, /class="square square--dark(?:\s|")/g), 32);
  assert.equal(count(html, /class="piece /g), 32);
  assert.ok(squareTag(html, "e2").includes("is-from"));
  assert.ok(squareTag(html, "e4").includes("is-to"));
  assert.equal(count(html, / is-from/g), 1);
  assert.equal(count(html, / is-to/g), 1);
  assert.ok(squareTag(html, "e4").includes("piece--white"));
  assert.ok(squareTag(html, "e7").includes("piece--black"));
  assert.ok(squareTag(html, "d1").includes("piece--white"));
  assert.ok(squareTag(html, "d8").includes("piece--black"));
  assert.ok(html.includes('href="#piece-p"'));
  assert.equal(count(html, /coord coord--file/g), 8);
  assert.equal(count(html, /coord coord--rank/g), 8);

  const order = squareOrder(html);
  assert.equal(order.length, 64);
  assert.equal(order[0], "a8");
  assert.equal(order[7], "h8");
  assert.equal(order[8], "a7");
  assert.equal(order[56], "a1");
  assert.equal(order[63], "h1");
});

test("boardMarkup orienta las negras abajo y coloca bien las coordenadas", () => {
  const html = logic.boardMarkup({
    fen: START_FEN,
    orientation: "black",
    coordinates: true,
    label: "Vista negra",
  });
  const order = squareOrder(html);
  assert.equal(order[0], "h1");
  assert.equal(order[7], "a1");
  assert.equal(order[8], "h2");
  assert.equal(order[56], "h8");
  assert.equal(order[63], "a8");
  assert.ok(html.includes('<figcaption>Vista desde las negras</figcaption>'));
  assert.ok(html.includes('data-orientation="black"'));
  assert.ok(squareTag(html, "h1").includes("piece--white"));
  assert.ok(squareTag(html, "h8").includes("piece--black"));
  assert.equal(count(html, /coord coord--file/g), 8);
  assert.equal(count(html, /coord coord--rank/g), 8);
});

test("boardMarkup mini no lleva coordenadas ni pie, y escapa etiquetas", () => {
  const html = logic.boardMarkup({
    fen: START_FEN,
    orientation: "white",
    from: "e2",
    to: "e4",
    mini: true,
    coordinates: true,
    label: 'Final "raro" <x> & \'y\'',
  });
  assert.ok(html.startsWith('<figure class="board-figure board-figure--mini"'));
  assert.ok(html.includes('class="board board--mini"'));
  assert.ok(html.includes('role="img"'));
  assert.ok(html.includes('aria-label="Final &quot;raro&quot; &lt;x&gt; &amp; &#39;y&#39;"'));
  assert.ok(!html.includes("<figcaption"));
  assert.ok(!html.includes("coord coord--"));
  assert.equal(count(html, /class="square /g), 64);
  assert.equal(count(html, /class="piece /g), 32);
  assert.equal(count(html, / is-from/g), 1);
  assert.equal(count(html, / is-to/g), 1);
});

test("describeStep calcula estado, etiqueta, nota y resaltado con límites", () => {
  assert.deepEqual(logic.describeStep(GAMBIT, 0), {
    step: 0,
    total: 3,
    status: "Paso 0 de 3",
    current: "Posición inicial",
    note: null,
    boardLabel: "Posición inicial",
    from: null,
    to: null,
  });

  assert.deepEqual(logic.describeStep(GAMBIT, 1), {
    step: 1,
    total: 3,
    status: "Paso 1 de 3",
    current: "1. e4",
    note: "controla el centro",
    boardLabel: "Posición tras 1. e4",
    from: "e2",
    to: "e4",
  });

  const second = logic.describeStep(GAMBIT, 2);
  assert.equal(second.current, "1... e5");
  assert.equal(second.note, null);
  assert.equal(second.boardLabel, "Posición tras 1... e5");

  assert.equal(logic.describeStep(GAMBIT, -5).step, 0);
  assert.equal(logic.describeStep(GAMBIT, 99).step, 3);
  assert.equal(logic.describeStep(GAMBIT, 99).current, "2. Nf3");
});

test("gambitOutcome identifica Jaque y Ventaja en la posición final", () => {
  const whiteUpQueen = "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const blackUpQueen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1";
  const whiteUpPawn = "rnbqkbnr/pppp1ppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const make = (side, steps) => ({ id: "mini", name: "Mini", side, steps });

  assert.equal(logic.materialBalance(START_FEN, "white"), 0);
  assert.equal(logic.materialBalance(whiteUpQueen, "white"), 9);
  assert.equal(logic.materialBalance(blackUpQueen, "black"), 9);
  assert.equal(logic.gambitOutcome(GAMBIT), null);
  assert.deepEqual(
    logic.gambitOutcome(
      make("white", [
        { san: null, fen: START_FEN },
        { san: "Qxf7#", fen: START_FEN },
      ])
    ),
    { key: "check", label: "Jaque" }
  );
  assert.deepEqual(
    logic.gambitOutcome(
      make("white", [
        { san: null, fen: START_FEN },
        { san: "Qxd8", fen: whiteUpQueen },
      ])
    ),
    { key: "advantage", label: "Ventaja" }
  );
  assert.deepEqual(
    logic.gambitOutcome(
      make("black", [
        { san: null, fen: START_FEN },
        { san: "Qxa1", fen: blackUpQueen },
      ])
    ),
    { key: "advantage", label: "Ventaja" }
  );
  assert.equal(
    logic.gambitOutcome(
      make("white", [
        { san: null, fen: START_FEN },
        { san: "Qxd8", fen: whiteUpPawn },
      ])
    ),
    null
  );
});

test("groupMoves agrupa por jugadas completas y numera", () => {
  assert.deepEqual(logic.groupMoves(GAMBIT), [
    {
      number: 1,
      white: { step: 1, san: "e4", label: "1. e4", ariaLabel: "Jugada 1, blancas: e4" },
      black: { step: 2, san: "e5", label: "1... e5", ariaLabel: "Jugada 1, negras: e5" },
    },
    {
      number: 2,
      white: { step: 3, san: "Nf3", label: "2. Nf3", ariaLabel: "Jugada 2, blancas: Nf3" },
      black: null,
    },
  ]);
});

test("positionCards etiqueta el inicio y cada paso con su nota", () => {
  assert.deepEqual(logic.positionCards(GAMBIT), [
    { step: 0, label: "Inicio", note: null, from: null, to: null },
    { step: 1, label: "1. e4", note: "controla el centro", from: "e2", to: "e4" },
    { step: 2, label: "1... e5", note: null, from: "e7", to: "e5" },
    { step: 3, label: "2. Nf3", note: null, from: "g1", to: "f3" },
  ]);
});

test("escapeHtml neutraliza los caracteres peligrosos", () => {
  assert.equal(logic.escapeHtml(`<a href="x">'&`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
  assert.equal(logic.escapeHtml(null), "");
  assert.equal(logic.escapeHtml(42), "42");
});

test("moveLabelForStep usa Inicio y la notación de cada paso", () => {
  assert.equal(logic.moveLabelForStep(GAMBIT, 0), "Posición inicial");
  assert.equal(logic.moveLabelForStep(GAMBIT, 1), "1. e4");
  assert.equal(logic.moveLabelForStep(GAMBIT, 2), "1... e5");
});

test("los 10 gambits generados producen tableros válidos en todos sus pasos", () => {
  const code = fs.readFileSync(path.join(__dirname, "..", "gambits.js"), "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  const gambits = sandbox.window.GAMBITS;

  assert.equal(gambits.length, 10);
  assert.deepEqual(
    Array.from(gambits, (gambit) => gambit.id),
    ["englund", "englund-v2", "dama", "danes", "stafford", "stafford-v2", "tennison", "scotch", "scotch-v2", "alien"]
  );
  assert.deepEqual(
    Array.from(gambits, (gambit) => gambit.name),
    [
      "Englund Gambit",
      "Englund Gambit V2",
      "Queen's Gambit",
      "Danish Gambit",
      "Stafford Gambit",
      "Stafford Gambit V2",
      "Tennison Gambit",
      "Scotch Gambit",
      "Scotch Gambit V2",
      "Alien Gambit",
    ]
  );
  assert.deepEqual(
    Array.from(gambits, (gambit) => gambit.steps.length - 1),
    [12, 16, 17, 15, 16, 18, 11, 21, 15, 25]
  );
  assert.deepEqual(
    Array.from(gambits, (gambit) => gambit.steps[gambit.steps.length - 1].san),
    ["Bxf2#", "Qxc2", "Qe6#", "Qxd8", "Bg4#", "Qxd1", "Bf7#", "Qb5#", "Be6#", "Qxg6#"]
  );
  assert.deepEqual(
    Array.from(gambits, (gambit) => logic.gambitOutcome(gambit).label),
    ["Jaque", "Ventaja", "Jaque", "Ventaja", "Jaque", "Ventaja", "Jaque", "Jaque", "Jaque", "Jaque"]
  );
  assert.deepEqual(
    Object.fromEntries(
      gambits
        .filter((gambit) => gambit.videoUrl)
        .map((gambit) => [gambit.id, gambit.videoUrl])
    ),
    {
      dama: "https://www.tiktok.com/@durkschess/video/7532090364186905863",
      englund: "https://www.tiktok.com/@chesswithdurks/video/7505744064524946695",
      "englund-v2": "https://www.tiktok.com/@durkschess/video/7667538224599911687",
      scotch: "https://www.tiktok.com/@sadistictushi/video/7503311367387106567",
      stafford: "https://www.tiktok.com/@chessmakta/video/7423242208200887570",
      "stafford-v2": "https://www.tiktok.com/@officialhappychess/video/7546624094586916129",
      tennison: "https://www.tiktok.com/@kaiser_chess/video/7669409098479176982",
      alien: "https://www.tiktok.com/@bookersgambit/video/7551492288619334924",
    }
  );
  for (const gambit of gambits) {
    for (let step = 0; step < gambit.steps.length; step += 1) {
      const info = logic.describeStep(gambit, step);
      const html = logic.boardMarkup({
        fen: gambit.steps[step].fen,
        orientation: gambit.side,
        from: info.from,
        to: info.to,
        label: info.boardLabel,
      });
      assert.equal(count(html, /class="square /g), 64, `${gambit.id} paso ${step}`);
      assert.equal(count(html, /class="piece /g) > 0, true, `${gambit.id} paso ${step}`);
      assert.equal(count(html, / is-from/g), step === 0 ? 0 : 1, `${gambit.id} paso ${step}`);
      assert.equal(count(html, / is-to/g), step === 0 ? 0 : 1, `${gambit.id} paso ${step}`);
      if (gambit.side === "black") {
        const order = squareOrder(html);
        assert.equal(order[0], "h1", `${gambit.id} orientación negras`);
      }
    }

    const finalHtml = logic.boardMarkup({
      fen: gambit.steps[gambit.steps.length - 1].fen,
      orientation: gambit.side,
      mini: true,
      label: "Final",
    });
    assert.equal(count(finalHtml, /class="square /g), 64);
    assert.ok(!finalHtml.includes("figcaption"));
  }
});
