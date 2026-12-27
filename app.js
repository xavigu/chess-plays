/* DOM wiring for the Gambits single-page app. All chess/route helpers live in logic.js. */
(function () {
  "use strict";

  const {
    SIDE_LABEL,
    LEVEL_LABEL,
    escapeHtml,
    parseRoute,
    getGambit,
    parseFavorites,
    toggleFavorite,
    isFavorite,
    filterCatalog,
    formatMoveLabel,
    gambitOutcome,
    describeStep,
    groupMoves,
    positionCards,
    renderBoard,
  } = window.GambitLogic;

  const HOME_TITLE = "Gambits — Recopilatorio visual de gambits de ajedrez";
  const NOT_FOUND_TITLE = "Gambito no encontrado — Gambits";
  const FAVORITES_KEY = "gambits:favorites:v1";
  const main = document.getElementById("main");

  const state = {
    view: null, // "home" | "gambit" | "not-found"
    gambitId: null,
    gambit: null,
    stepIndex: 0,
    showAll: false,
    searchQuery: "",
    favoritesOnly: false,
    favorites: loadFavorites(),
  };

  let homeScroll = 0;
  let scrollToken = 0;

  function getGambits() {
    return Array.isArray(window.GAMBITS) ? window.GAMBITS : [];
  }

  function loadFavorites() {
    try {
      const raw = window.localStorage.getItem(FAVORITES_KEY);
      if (raw == null) return [];
      const ids = getGambits().map((gambit) => gambit && gambit.id);
      return parseFavorites(raw, ids);
    } catch (err) {
      return [];
    }
  }

  // Persist favourites; storage may throw (private mode, opaque file:// origin, quota),
  // in which case favourites keep working in memory for this session.
  function persistFavorites() {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favorites));
    } catch (err) {
      /* in-memory only */
    }
  }

  function stepsOf(gambit) {
    return gambit && Array.isArray(gambit.steps) ? gambit.steps : [];
  }

  function movementText(count) {
    return `${count} ${count === 1 ? "movimiento" : "movimientos"}`;
  }

  function gambitCountText(count) {
    return `${count} ${count === 1 ? "gambit" : "gambits"}`;
  }

  function sideInfo(gambit) {
    const key = gambit.side === "black" ? "black" : "white";
    return { key, label: SIDE_LABEL[key] };
  }

  function levelInfo(level) {
    if (level && Object.prototype.hasOwnProperty.call(LEVEL_LABEL, level)) {
      return { key: level, label: LEVEL_LABEL[level] };
    }
    return null;
  }

  function tagsMarkup(gambit) {
    const side = sideInfo(gambit);
    const level = levelInfo(gambit.level);
    const outcome = gambitOutcome(gambit);
    const levelTag = level ? `<span class="tag tag--level">${escapeHtml(level.label)}</span>` : "";
    const outcomeTag = outcome
      ? `<span class="tag tag--outcome tag--outcome-${outcome.key}">${escapeHtml(outcome.label)}</span>`
      : "";
    return (
      `<span class="tag tag--side tag--side-${side.key}">${escapeHtml(side.label)}</span>` +
      levelTag +
      outcomeTag
    );
  }

  function starIconMarkup(className) {
    return (
      `<svg class="${escapeHtml(className)}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="1em" height="1em">` +
      `<path d="M12 2.5l2.9 6 6.6.9-4.8 4.5 1.1 6.6L12 17.4l-5.9 3.1 1.1-6.6L2.5 9.4l6.6-.9z" />` +
      `</svg>`
    );
  }

  function favoriteButtonMarkup(gambit) {
    const isFav = isFavorite(state.favorites, gambit.id);
    const title = isFav ? "Quitar de favoritos" : "Añadir a favoritos";
    return (
      `<button type="button" class="favorite-toggle" data-action="toggle-favorite" data-gambit-id="${escapeHtml(gambit.id)}" aria-pressed="${isFav ? "true" : "false"}" aria-label="Favorito: ${escapeHtml(gambit.name)}" title="${escapeHtml(title)}">` +
      `${starIconMarkup("favorite-toggle__icon")}` +
      `</button>`
    );
  }

  function updateFavoriteButton(button, gambitId) {
    if (!button) return;
    const gambit = getGambit(getGambits(), gambitId);
    const isFav = Boolean(gambit) && isFavorite(state.favorites, gambitId);
    button.setAttribute("aria-pressed", isFav ? "true" : "false");
    button.setAttribute("title", isFav ? "Quitar de favoritos" : "Añadir a favoritos");
  }

  function toggleFavoriteById(gambitId, button) {
    const gambit = getGambit(getGambits(), gambitId);
    if (!gambit) return;
    const card = button ? button.closest(".gambit-card") : null;
    const hadFocus = Boolean(button && document.activeElement === button);
    state.favorites = toggleFavorite(state.favorites, gambit.id);
    persistFavorites();
    document.querySelectorAll('[data-action="toggle-favorite"][data-gambit-id="' + escapeHtml(gambit.id) + '"]').forEach((el) => updateFavoriteButton(el, gambit.id));
    if (state.view === "home") {
      updateCatalog(state.searchQuery);
      if (state.favoritesOnly && hadFocus && card && card.hidden) {
        const filter = main.querySelector('[data-action="toggle-favorites-only"]');
        if (filter) filter.focus();
      }
    }
  }

  function renderHomeCard(gambit) {
    const steps = stepsOf(gambit);
    const last = steps[steps.length - 1];
    const side = sideInfo(gambit);
    const moves = Math.max(0, steps.length - 1);
    const finalMove = last ? formatMoveLabel(steps.length - 1, last.san) : "";
    const board = last
      ? renderBoard({
          fen: last.fen,
          orientation: side.key,
          from: last.from,
          to: last.to,
          mini: true,
          label: `Posición final del ${gambit.name} tras ${finalMove}`,
        })
      : "";

    return (
      `<article class="gambit-card" data-gambit-id="${escapeHtml(gambit.id)}">` +
      `<div class="gambit-card__board">${board}</div>` +
      `<div class="gambit-card__body">` +
      `<div class="gambit-card__heading">` +
      `<h2 class="gambit-card__name">` +
      `<a class="gambit-card__link" href="#/gambito/${encodeURIComponent(gambit.id)}">${escapeHtml(gambit.name)}</a>` +
      `</h2>` +
      `${favoriteButtonMarkup(gambit)}` +
      `</div>` +
      `<p class="gambit-card__meta">` +
      `<span>${escapeHtml(side.label)} · ${escapeHtml(gambit.opening)}</span>` +
      `<span class="gambit-card__count">${movementText(moves)}</span>` +
      `</p>` +
      `<div class="gambit-card__tags">${tagsMarkup(gambit)}</div>` +
      `<p class="gambit-card__summary">${escapeHtml(gambit.summary)}</p>` +
      `</div>` +
      `</article>`
    );
  }

  function updateCatalog(query) {
    if (state.view !== "home") return;
    const all = getGambits();
    const matchingIds = new Set(
      filterCatalog(all, {
        query,
        favoritesOnly: state.favoritesOnly,
        favorites: state.favorites,
      }).map((gambit) => gambit.id)
    );
    let visibleCount = 0;
    main.querySelectorAll("#catalog .gambit-card").forEach((card) => {
      const show = matchingIds.has(card.dataset.gambitId);
      card.hidden = !show;
      if (show) visibleCount += 1;
    });

    const status = document.getElementById("search-status");
    if (status) {
      status.textContent = `Mostrando ${visibleCount} de ${all.length} ${all.length === 1 ? "gambit" : "gambits"}`;
    }

    const empty = document.getElementById("search-empty");
    if (empty) {
      const trimmed = String(query == null ? "" : query).trim();
      const noResults = visibleCount === 0 && (trimmed !== "" || state.favoritesOnly);
      empty.hidden = !noResults;
      if (!noResults) {
        empty.textContent = "";
      } else if (state.favoritesOnly && state.favorites.length === 0) {
        empty.textContent = "Todavía no hay gambits favoritos. Pulsa la estrella de cualquier gambit para añadirlo aquí.";
      } else if (trimmed !== "" && state.favoritesOnly) {
        empty.textContent = `No hay gambits favoritos que coincidan con «${trimmed}».`;
      } else if (trimmed !== "") {
        empty.textContent = `No hay gambits que coincidan con «${trimmed}».`;
      }
    }

    const clear = main.querySelector('[data-action="clear-search"]');
    if (clear) {
      clear.hidden = String(query == null ? "" : query) === "";
    }

    const filter = main.querySelector('[data-action="toggle-favorites-only"]');
    if (filter) filter.setAttribute("aria-pressed", String(state.favoritesOnly));
  }

  function renderHome() {
    state.view = "home";
    state.gambitId = null;
    state.gambit = null;
    state.stepIndex = 0;
    state.showAll = false;
    document.title = HOME_TITLE;

    main.setAttribute("aria-labelledby", "home-title");
    const gambits = getGambits();
    if (!gambits.length) {
      main.innerHTML =
        `<section class="empty-state" role="status">` +
        `<p class="eyebrow">Catálogo vacío</p>` +
        `<h1 id="home-title">No hay gambits disponibles</h1>` +
        `<p>No se han cargado datos en <code>gambits.js</code>. Genera de nuevo el catálogo y recarga la página.</p>` +
        `</section>`;
      return;
    }

    const cards = gambits.map(renderHomeCard).join("");
    const countText = gambitCountText(gambits.length);
    main.innerHTML =
      `<section class="hero" aria-labelledby="home-title">` +
      `<p class="eyebrow">Ajedrez · cuaderno de aperturas</p>` +
      `<h1 id="home-title">Gambits de ajedrez</h1>` +
      `<p class="hero__lede">${escapeHtml(countText)} explicados paso a paso: la idea del sacrificio, la línea principal aceptada y las jugadas que merecen atención.</p>` +
      `</section>` +
      `<section class="catalog" aria-label="Catálogo de gambits">` +
      `<div class="catalog-search" role="search" aria-label="Buscar en el catálogo">` +
      `<label class="catalog-search__label" for="gambit-search">Buscar</label>` +
      `<div class="catalog-search__field">` +
      `<input id="gambit-search" class="catalog-search__input" type="search" name="q" placeholder="Nombre del gambit" autocomplete="off" spellcheck="false" value="${escapeHtml(state.searchQuery)}" aria-controls="catalog">` +
      `<button type="button" class="catalog-search__clear" data-action="clear-search" aria-label="Limpiar búsqueda" title="Limpiar búsqueda" hidden><span aria-hidden="true">×</span></button>` +
      `</div>` +
      `<p id="search-status" class="catalog-search__status" role="status" aria-live="polite"></p>` +
      `</div>` +
      `<div class="catalog-filters">` +
      `<button type="button" class="filter-toggle" data-action="toggle-favorites-only" aria-pressed="${state.favoritesOnly ? "true" : "false"}" aria-controls="catalog">` +
      `${starIconMarkup("filter-toggle__icon")}<span>Solo favoritos</span>` +
      `</button>` +
      `</div>` +
      `<div id="catalog" class="catalog-grid">${cards}</div>` +
      `<p id="search-empty" class="search-empty" hidden></p>` +
      `</section>`;
    updateCatalog(state.searchQuery);
  }

  function renderMoves(gambit) {
    return groupMoves(gambit)
      .map((pair) => {
        const white = `<button type="button" class="move-btn" data-step="${pair.white.step}" aria-label="${escapeHtml(pair.white.ariaLabel)}">${escapeHtml(pair.white.san)}</button>`;
        const black = pair.black
          ? `<button type="button" class="move-btn" data-step="${pair.black.step}" aria-label="${escapeHtml(pair.black.ariaLabel)}">${escapeHtml(pair.black.san)}</button>`
          : `<span class="move-empty" aria-hidden="true"></span>`;
        return `<div class="move-pair"><span class="move-number" aria-hidden="true">${pair.number}.</span>${white}${black}</div>`;
      })
      .join("");
  }

  function renderPositionCards(gambit) {
    const side = sideInfo(gambit);
    const steps = stepsOf(gambit);
    return positionCards(gambit)
      .map((card) => {
        const data = steps[card.step] || {};
        const boardLabel =
          card.step === 0
            ? `Posición inicial del ${gambit.name}`
            : `Posición tras ${card.label} en el ${gambit.name}`;
        const accessibleName =
          `${boardLabel} (vista desde las ${side.label.toLowerCase()})` +
          (card.note ? `. ${card.note}` : "");
        const board = renderBoard({
          fen: data.fen,
          orientation: side.key,
          from: card.from,
          to: card.to,
          mini: true,
          label: boardLabel,
        });
        const note = card.note ? `<span class="position-note">${escapeHtml(card.note)}</span>` : "";
        return (
          `<button type="button" class="position-card" data-step="${card.step}" aria-label="${escapeHtml(accessibleName)}">` +
          `<span class="position-card__board">${board}</span>` +
          `<span class="position-label">${escapeHtml(card.label)}</span>` +
          note +
          `</button>`
        );
      })
      .join("");
  }

  function renderDetail(gambit) {
    state.view = "gambit";
    state.gambitId = gambit.id;
    state.gambit = gambit;
    state.stepIndex = 1;
    state.showAll = false;
    document.title = `${gambit.name} — Gambits`;

    const steps = stepsOf(gambit);
    const moves = Math.max(0, steps.length - 1);
    const specialNote =
      gambit.id === "dama"
        ? `<p class="special-note"><strong>Caso especial:</strong> no es un sacrificio real de peón: el peón de c4 se recupera, aunque el nombre se conserva.</p>`
        : "";
    const videoLink = gambit.videoUrl
      ? `<p class="detail__video"><a class="detail__video-link" href="${escapeHtml(gambit.videoUrl)}" target="_blank" rel="noopener noreferrer">Vídeo explicativo de jugada <span aria-hidden="true">↗</span></a></p>`
      : "";

    main.setAttribute("aria-labelledby", "gambit-title");
    main.innerHTML =
      `<article class="detail" data-gambit-id="${escapeHtml(gambit.id)}">` +
      `<a class="back-link" href="#/"><span aria-hidden="true">←</span> Todos los gambits</a>` +
      `<header class="detail__header">` +
      `<div class="detail__title-row">` +
      `<h1 id="gambit-title">${escapeHtml(gambit.name)}</h1>` +
      `${favoriteButtonMarkup(gambit)}` +
      `</div>` +
      `<div class="tag-row">${tagsMarkup(gambit)}</div>` +
      `<p class="detail__meta">${escapeHtml(gambit.opening)} · <span id="gambit-movements">${movementText(moves)}</span></p>` +
      `<p id="gambit-summary" class="detail__summary">${escapeHtml(gambit.summary)}</p>` +
      `${videoLink}` +
      `${specialNote}` +
      `</header>` +
      `<section id="viewer" class="viewer" aria-label="Visor de la línea principal">` +
      `<div class="viewer__board-column">` +
      `<div id="board-slot" class="board-slot"></div>` +
      `<div class="viewer__controls">` +
      `<button type="button" class="btn btn--primary" data-action="prev" aria-label="Movimiento anterior"><span aria-hidden="true">←</span><span>Anterior</span></button>` +
      `<button type="button" class="btn btn--primary" data-action="next" aria-label="Movimiento siguiente"><span>Siguiente</span><span aria-hidden="true">→</span></button>` +
      `</div>` +
      `</div>` +
      `<div class="viewer__panel">` +
      `<div id="step-panel" class="step-panel" aria-live="polite">` +
      `<p id="step-status" class="step-panel__status"></p>` +
      `<p id="current-move" class="step-panel__move"></p>` +
      `<p id="move-note" class="step-panel__note" hidden></p>` +
      `</div>` +
      `<section class="moves" aria-labelledby="moves-title">` +
      `<h2 id="moves-title" class="section-title">Jugadas</h2>` +
      `<div id="moves" class="moves__list">${renderMoves(gambit)}</div>` +
      `</section>` +
      `</div>` +
      `</section>` +
      `<section class="positions" aria-labelledby="positions-title">` +
      `<div class="positions__head">` +
      `<h2 id="positions-title" class="section-title">Todas las posiciones</h2>` +
      `<button type="button" class="btn btn--secondary" data-action="toggle-all" aria-expanded="false" aria-controls="all-positions">Ver todas las posiciones</button>` +
      `</div>` +
      `<div id="all-positions" class="all-positions" hidden>` +
      `<div class="positions-grid">${renderPositionCards(gambit)}</div>` +
      `</div>` +
      `</section>` +
      `</article>`;

    setStep(moves >= 1 ? 1 : 0);
  }

  function renderNotFound() {
    state.view = "not-found";
    state.gambitId = null;
    state.gambit = null;
    state.stepIndex = 0;
    state.showAll = false;
    document.title = NOT_FOUND_TITLE;
    main.setAttribute("aria-labelledby", "not-found-title");
    main.innerHTML =
      `<section class="not-found" aria-labelledby="not-found-title">` +
      `<p class="eyebrow">Ruta sin partida</p>` +
      `<h1 id="not-found-title">Gambito no encontrado</h1>` +
      `<p>La dirección que has abierto no corresponde a ningún gambit de este recopilatorio.</p>` +
      `<a class="btn btn--primary" href="#/">Volver a todos los gambits</a>` +
      `</section>`;
  }

  function renderRoute(route) {
    if (route.view === "home") {
      renderHome();
      return;
    }
    if (route.view === "gambit") {
      const gambit = getGambit(getGambits(), route.id);
      if (gambit) {
        renderDetail(gambit);
        return;
      }
    }
    renderNotFound();
  }

  function setStep(index) {
    if (state.view !== "gambit" || !state.gambit) {
      return;
    }
    const info = describeStep(state.gambit, index);
    state.stepIndex = info.step;
    const step = stepsOf(state.gambit)[info.step];

    const boardSlot = document.getElementById("board-slot");
    if (boardSlot && step) {
      boardSlot.innerHTML = renderBoard({
        fen: step.fen,
        orientation: sideInfo(state.gambit).key,
        from: info.from,
        to: info.to,
        coordinates: true,
        label: info.boardLabel,
        id: "main-board",
      });
    }

    const status = document.getElementById("step-status");
    if (status) status.textContent = info.status;
    const current = document.getElementById("current-move");
    if (current) current.textContent = info.current;
    const note = document.getElementById("move-note");
    if (note) {
      note.textContent = info.note || "";
      note.hidden = !info.note;
    }

    const prev = main.querySelector('[data-action="prev"]');
    if (prev) prev.disabled = info.step === 0;
    const next = main.querySelector('[data-action="next"]');
    if (next) next.disabled = info.step === info.total;

    markCurrent("#moves [data-step]", info.step);
    markCurrent("#all-positions .position-card[data-step]", info.step);
  }

  function markCurrent(selector, step) {
    main.querySelectorAll(selector).forEach((button) => {
      if (Number(button.dataset.step) === step) {
        button.setAttribute("aria-current", "step");
      } else {
        button.removeAttribute("aria-current");
      }
    });
  }

  function setShowAll(open) {
    if (state.view !== "gambit") {
      return;
    }
    state.showAll = Boolean(open);
    const grid = document.getElementById("all-positions");
    if (grid) grid.hidden = !state.showAll;
    const toggle = main.querySelector('[data-action="toggle-all"]');
    if (toggle) {
      toggle.setAttribute("aria-expanded", String(state.showAll));
      toggle.textContent = state.showAll
        ? "Ocultar todas las posiciones"
        : "Ver todas las posiciones";
    }
  }

  function toggleAll() {
    setShowAll(!state.showAll);
  }

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function scrollViewerIntoView() {
    const viewer = document.getElementById("viewer");
    if (viewer && typeof viewer.scrollIntoView === "function") {
      viewer.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
    }
  }

  function handleRouteChange() {
    const route = parseRoute(window.location.hash);
    const previousView = state.view;
    if (previousView === "home") {
      homeScroll = window.scrollY;
    }

    const token = ++scrollToken;
    renderRoute(route);
    main.focus({ preventScroll: true });

    if (state.view === "home") {
      // Skip restoration on the very first render; restore after returning home.
      if (previousView !== null) {
        const target = homeScroll;
        window.requestAnimationFrame(() => {
          if (token !== scrollToken || state.view !== "home") return;
          window.scrollTo(0, target);
        });
      }
    } else {
      window.scrollTo(0, 0);
    }
  }

  main.addEventListener("input", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (state.view !== "home" || !target || target.id !== "gambit-search") return;
    state.searchQuery = target.value;
    updateCatalog(state.searchQuery);
  });

  main.addEventListener("keydown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (state.view !== "home" || !target || target.id !== "gambit-search") return;
    if (event.key !== "Escape" || !target.value) return;
    event.preventDefault();
    target.value = "";
    state.searchQuery = "";
    updateCatalog("");
  });

  main.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const actionButton = target.closest("[data-action]");
    if (actionButton && main.contains(actionButton)) {
      const action = actionButton.dataset.action;
      if (action === "prev") {
        setStep(state.stepIndex - 1);
        return;
      }
      if (action === "next") {
        setStep(state.stepIndex + 1);
        return;
      }
      if (action === "toggle-all") {
        toggleAll();
        return;
      }
      if (action === "clear-search") {
        const input = document.getElementById("gambit-search");
        if (input) {
          input.value = "";
          input.focus();
        }
        state.searchQuery = "";
        updateCatalog("");
        return;
      }
      if (action === "toggle-favorite") {
        toggleFavoriteById(actionButton.dataset.gambitId, actionButton);
        return;
      }
      if (action === "toggle-favorites-only") {
        state.favoritesOnly = !state.favoritesOnly;
        updateCatalog(state.searchQuery);
        return;
      }
    }

    if (state.view !== "gambit") return;

    const moveButton = target.closest("#moves [data-step]");
    if (moveButton && main.contains(moveButton)) {
      setStep(Number(moveButton.dataset.step));
      return;
    }

    const positionCard = target.closest("#all-positions .position-card[data-step]");
    if (positionCard && main.contains(positionCard)) {
      setStep(Number(positionCard.dataset.step));
      scrollViewerIntoView();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (state.view !== "gambit" || !state.gambit) return;
    if (event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const target = event.target;
    if (target && target.nodeType === 1) {
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) {
        return;
      }
    }

    let nextStep;
    if (event.key === "ArrowLeft") {
      nextStep = state.stepIndex - 1;
    } else if (event.key === "ArrowRight") {
      nextStep = state.stepIndex + 1;
    } else if (event.key === "Home") {
      nextStep = 0;
    } else if (event.key === "End") {
      nextStep = stepsOf(state.gambit).length - 1;
    } else {
      return;
    }

    event.preventDefault();
    setStep(nextStep);
  });

  // Clicking the brand while already on home scrolls back to the top, even when the
  // hash does not change (href="#/" on "#/").
  const brand = document.querySelector(".brand");
  if (brand) {
    brand.addEventListener("click", () => {
      if (state.view === "home") {
        scrollToken += 1;
        homeScroll = 0;
        window.scrollTo(0, 0);
      }
    });
  }

  // The app owns scroll position for both views (home restoration and top on detail).
  if ("scrollRestoration" in window.history) {
    window.history.scrollRestoration = "manual";
  }

  window.addEventListener("hashchange", handleRouteChange);
  handleRouteChange();
})();
