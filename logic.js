/* Pure helpers shared by the browser app and the Node unit tests. Classic script, no modules. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.GambitLogic = api;
  }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
  const PIECES = "pnbrqkPNBRQK";
  const SIDE_LABEL = Object.freeze({ white: "Blancas", black: "Negras" });
  const LEVEL_LABEL = Object.freeze({
    principiante: "Principiante",
    intermedio: "Intermedio",
  });
  const MATERIAL_VALUES = Object.freeze({
    p: 1,
    n: 3,
    b: 3,
    r: 5,
    q: 9,
    k: 0,
  });
  const ADVANTAGE_THRESHOLD = 3;

  function escapeHtml(value) {
    const text = value == null ? "" : String(value);
    const replacements = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return text.replace(/[&<>"']/g, (ch) => replacements[ch]);
  }

  function parseFen(fen) {
    if (typeof fen !== "string" || !fen.trim()) {
      throw new Error("FEN vacío");
    }
    const placement = fen.trim().split(/\s+/)[0];
    const ranks = placement.split("/");
    if (ranks.length !== 8) {
      throw new Error(`FEN inválido: ${ranks.length} filas`);
    }
    return ranks.map((rankText, rankIndex) => {
      const row = [];
      for (const ch of rankText) {
        if (ch >= "1" && ch <= "8") {
          for (let i = 0; i < Number(ch); i += 1) {
            row.push(null);
          }
        } else if (PIECES.includes(ch)) {
          row.push(ch);
        } else {
          throw new Error(`FEN inválido: carácter ${ch}`);
        }
      }
      if (row.length !== 8) {
        throw new Error(`FEN inválido: fila ${rankIndex + 1} con ${row.length} casillas`);
      }
      return row;
    });
  }

  function parseRoute(hash) {
    const value = typeof hash === "string" ? hash : "";
    if (value === "" || value === "#" || value === "#/") {
      return { view: "home" };
    }
    const match = /^#\/gambito\/([^/?#]+)$/.exec(value);
    if (!match) {
      return { view: "not-found" };
    }
    let id;
    try {
      id = decodeURIComponent(match[1]);
    } catch (err) {
      return { view: "not-found" };
    }
    if (!id) {
      return { view: "not-found" };
    }
    return { view: "gambit", id };
  }

  function getGambit(gambits, id) {
    if (!Array.isArray(gambits)) {
      return null;
    }
    return gambits.find((gambit) => gambit.id === id) || null;
  }

  function normalizeSearch(value) {
    return String(value == null ? "" : value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function filterGambits(gambits, query) {
    if (!Array.isArray(gambits)) {
      return [];
    }
    const tokens = normalizeSearch(query).split(/\s+/).filter(Boolean);
    if (!tokens.length) {
      return gambits.slice();
    }
    return gambits.filter((gambit) => {
      const title = normalizeSearch(gambit && gambit.name);
      return tokens.every((token) => title.includes(token));
    });
  }

  function parseFavorites(raw, validIds) {
    let value = raw;
    if (typeof raw === "string") {
      try {
        value = JSON.parse(raw);
      } catch (err) {
        return [];
      }
    }
    if (!Array.isArray(value)) {
      return [];
    }
    const allowed = validIds == null ? null : new Set(Array.from(validIds));
    const seen = new Set();
    const result = [];
    for (const item of value) {
      if (typeof item !== "string" || item === "") continue;
      if (seen.has(item)) continue;
      if (allowed && !allowed.has(item)) continue;
      seen.add(item);
      result.push(item);
    }
    return result;
  }

  function toggleFavorite(favorites, id) {
    const base = Array.isArray(favorites) ? favorites.slice() : [];
    if (typeof id !== "string" || id === "") {
      return base;
    }
    const index = base.indexOf(id);
    if (index === -1) {
      base.push(id);
      return base;
    }
    base.splice(index, 1);
    return base;
  }

  function isFavorite(favorites, id) {
    return Array.isArray(favorites) && favorites.includes(id);
  }

  function filterCatalog(gambits, options) {
    const opts = options || {};
    const matched = filterGambits(gambits, opts.query);
    if (!opts.favoritesOnly) {
      return matched;
    }
    const favorites = opts.favorites;
    const set =
      Array.isArray(favorites) || favorites instanceof Set ? new Set(Array.from(favorites)) : new Set();
    return matched.filter((gambit) => gambit && set.has(gambit.id));
  }

  function formatMoveLabel(plyIndex, san) {
    if (!Number.isInteger(plyIndex) || plyIndex < 1) {
      throw new RangeError("plyIndex debe ser un entero positivo");
    }
    const moveNumber = Math.ceil(plyIndex / 2);
    return `${moveNumber}${plyIndex % 2 === 1 ? "." : "..."} ${san}`;
  }

  function clampStep(index, total) {
    const value = Number(index);
    const max = Math.max(0, Math.trunc(Number(total) || 0));
    if (!Number.isFinite(value)) {
      return 0;
    }
    return Math.min(Math.max(Math.trunc(value), 0), max);
  }

  function moveLabelForStep(gambit, index) {
    if (index <= 0) {
      return "Posición inicial";
    }
    if (!gambit || !Array.isArray(gambit.steps) || index >= gambit.steps.length) {
      return "";
    }
    return formatMoveLabel(index, gambit.steps[index].san);
  }

  function materialBalance(fen, side) {
    const rows = parseFen(fen);
    let balance = 0;
    for (const row of rows) {
      for (const piece of row) {
        if (!piece) continue;
        const value = MATERIAL_VALUES[piece.toLowerCase()];
        balance += piece === piece.toUpperCase() ? value : -value;
      }
    }
    return side === "black" ? -balance : balance;
  }

  function gambitOutcome(gambit) {
    const steps = gambit && Array.isArray(gambit.steps) ? gambit.steps : [];
    const last = steps[steps.length - 1];
    if (!last) {
      return null;
    }
    const san = String(last.san || "");
    if (san.includes("#")) {
      return { key: "check", label: "Jaque" };
    }
    const gambitSide = gambit.side === "black" ? "black" : "white";
    if (materialBalance(last.fen, gambitSide) >= ADVANTAGE_THRESHOLD) {
      return { key: "advantage", label: "Ventaja" };
    }
    return null;
  }

  function describeStep(gambit, index) {
    const steps = gambit && Array.isArray(gambit.steps) ? gambit.steps : [];
    const total = Math.max(0, steps.length - 1);
    const step = clampStep(index, total);
    const data = steps[step];
    const current = step === 0 ? "Posición inicial" : formatMoveLabel(step, data.san);
    return {
      step,
      total,
      status: `Paso ${step} de ${total}`,
      current,
      note: step === 0 ? null : data.note || null,
      boardLabel: step === 0 ? "Posición inicial" : `Posición tras ${current}`,
      from: step === 0 ? null : data.from,
      to: step === 0 ? null : data.to,
    };
  }

  function groupMoves(gambit) {
    const steps = gambit && Array.isArray(gambit.steps) ? gambit.steps : [];
    const total = Math.max(0, steps.length - 1);
    const pairs = [];
    for (let step = 1; step <= total; step += 2) {
      const number = Math.ceil(step / 2);
      const whiteStep = steps[step];
      const pair = {
        number,
        white: {
          step,
          san: whiteStep.san,
          label: formatMoveLabel(step, whiteStep.san),
          ariaLabel: `Jugada ${number}, blancas: ${whiteStep.san}`,
        },
        black: null,
      };
      if (step + 1 <= total) {
        const blackStep = steps[step + 1];
        pair.black = {
          step: step + 1,
          san: blackStep.san,
          label: formatMoveLabel(step + 1, blackStep.san),
          ariaLabel: `Jugada ${number}, negras: ${blackStep.san}`,
        };
      }
      pairs.push(pair);
    }
    return pairs;
  }

  function positionCards(gambit) {
    const steps = gambit && Array.isArray(gambit.steps) ? gambit.steps : [];
    return steps.map((data, step) => ({
      step,
      label: step === 0 ? "Inicio" : formatMoveLabel(step, data.san),
      note: step === 0 ? null : data.note || null,
      from: step === 0 ? null : data.from,
      to: step === 0 ? null : data.to,
    }));
  }

  function boardCells(fen, orientation, from, to) {
    const ranks = parseFen(fen);
    const flipped = orientation === "black";
    const cells = [];
    for (let displayRow = 0; displayRow < 8; displayRow += 1) {
      for (let displayCol = 0; displayCol < 8; displayCol += 1) {
        const file = flipped ? 7 - displayCol : displayCol;
        const rank = flipped ? displayRow : 7 - displayRow;
        const square = FILES[file] + (rank + 1);
        cells.push({
          square,
          file,
          rank,
          piece: ranks[7 - rank][file],
          light: (file + rank) % 2 === 1,
          isFrom: square === from,
          isTo: square === to,
          showFile: displayRow === 7,
          showRank: displayCol === 0,
        });
      }
    }
    return cells;
  }

  function pieceMarkup(piece) {
    const color = piece === piece.toUpperCase() ? "white" : "black";
    const type = piece.toLowerCase();
    return (
      `<svg class="piece piece--${color}" viewBox="0 0 45 45" aria-hidden="true" focusable="false">` +
      `<use href="#piece-${type}"></use></svg>`
    );
  }

  function boardMarkup(options) {
    const opts = options || {};
    const side = opts.orientation === "black" ? "black" : "white";
    const mini = Boolean(opts.mini);
    const label = escapeHtml(opts.label == null ? "" : opts.label);
    const figureId = opts.id ? ` id="${escapeHtml(opts.id)}"` : "";
    const figureClass = mini ? "board-figure board-figure--mini" : "board-figure board-figure--main";
    const boardClass = mini ? "board board--mini" : "board board--main";
    const cells = boardCells(opts.fen, side, opts.from || null, opts.to || null);

    const squaresHtml = cells
      .map((cell) => {
        const classes = ["square", cell.light ? "square--light" : "square--dark"];
        if (cell.isFrom) classes.push("is-from");
        if (cell.isTo) classes.push("is-to");
        let inner = cell.piece ? pieceMarkup(cell.piece) : "";
        if (opts.coordinates && !mini) {
          if (cell.showFile) {
            inner += `<span class="coord coord--file" aria-hidden="true">${FILES[cell.file]}</span>`;
          }
          if (cell.showRank) {
            inner += `<span class="coord coord--rank" aria-hidden="true">${cell.rank + 1}</span>`;
          }
        }
        return `<div class="${classes.join(" ")}" data-square="${cell.square}">${inner}</div>`;
      })
      .join("");

    const defaultCaption = side === "black" ? "Vista desde las negras" : "Vista desde las blancas";
    const caption = mini || opts.caption === false
      ? ""
      : `<figcaption>${escapeHtml(opts.caption == null ? defaultCaption : opts.caption)}</figcaption>`;
    const role = mini ? ' role="img"' : "";
    return (
      `<figure class="${figureClass}"${figureId}${role} aria-label="${label}">` +
      `<div class="${boardClass}" data-orientation="${side}">${squaresHtml}</div>` +
      `${caption}</figure>`
    );
  }

  return {
    SIDE_LABEL,
    LEVEL_LABEL,
    escapeHtml,
    parseFen,
    parseRoute,
    getGambit,
    normalizeSearch,
    filterGambits,
    parseFavorites,
    toggleFavorite,
    isFavorite,
    filterCatalog,
    formatMoveLabel,
    clampStep,
    moveLabelForStep,
    materialBalance,
    gambitOutcome,
    describeStep,
    groupMoves,
    positionCards,
    boardCells,
    boardMarkup,
    renderBoard: boardMarkup,
  };
});
