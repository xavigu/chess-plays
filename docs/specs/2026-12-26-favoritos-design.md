# Diseño — Favoritos y filtro «Solo favoritos»

Fecha: 2026-12-26
Estado: aprobado (2026-12-26)

## Intención y por qué

Poder marcar gambits como favoritos para localizarlos rápido en el catálogo, sin perder
la página estática ni el funcionamiento con `file://`. Las estrellas indican qué gambits
son favoritos y el filtro permite ver solo esos, combinado con el buscador existente.

## Objetivos

- Marcar y desmarcar un gambit como favorito desde la tarjeta de la home y desde la
  cabecera del detalle.
- Mostrar una estrella junto al nombre: hueca si no es favorito, rellena si lo es.
- Guardar los favoritos en el navegador y recuperarlos al recargar o reabrir la página.
- Añadir un botón «Solo favoritos» que filtre el catálogo y se combine con la búsqueda
  por nombre.
- Mantener accesibilidad, foco visible, objetivos táctiles de 44 px, responsive y la
  ausencia de dependencias en tiempo de ejecución.

## No objetivos

- No hay cuentas, sincronización entre dispositivos ni backend.
- No se añaden filtros por etiquetas, ordenación por favoritos ni contador de favoritos.
- No se guardan el filtro activo ni la búsqueda al recargar; el filtro se conserva en
  memoria al navegar entre home y detalle, igual que la búsqueda.
- No cambia el catálogo, los datos ni `gambits.js`.

## Restricciones

- Scripts clásicos sin módulos ES ni `fetch`; debe funcionar con doble clic (`file://`).
- Sin dependencias en tiempo de ejecución, sin recursos externos y sin build.
- Copia de interfaz en español; comentarios de código en inglés.
- Los datos que se insertan en HTML pasan por `escapeHtml`.
- No se hacen commits sin permiso explícito.

## Enfoques considerados

- **Persistencia**: `localStorage` con lista de IDs en `gambits:favorites:v1`. Alternativas
  descartadas: URL (no debe ensuciar rutas compartidas y se pierde al quitar el hash),
  solo memoria (no sobrevive al recargar) y backend (rompe el uso local/offline).
- **Tarjeta**: `<article>` con el nombre como enlace estirado sobre la tarjeta y el botón
  de estrella como hermano por encima. Alternativa descartada: botón dentro del `<a>`
  actual, que es HTML inválido y provoca navegaciones accidentales.
- **Lógica**: helpers puros nuevos en `logic.js` y consumo desde `app.js`. Alternativa
  descartada: mezclar parseo y filtrado con el DOM, que impide probarlos con Node.

## Diseño

### Datos y persistencia

- Clave de `localStorage`: `gambits:favorites:v1`; valor: array JSON de IDs de gambits.
- Al cargar se validan los IDs contra el catálogo actual, se eliminan duplicados, valores
  no cadena y datos corruptos o desconocidos.
- Si leer o escribir `localStorage` lanza una excepción (modo privado, origen opaco de
  `file://`, cuota), la app sigue funcionando con los favoritos en memoria durante la
  sesión.
- El filtro activo y la búsqueda viven solo en el estado en memoria de `app.js`.

### Portada

- Cada tarjeta pasa a ser `<article class="gambit-card" data-gambit-id="…">` con:
  - tablero, cuerpo y metadatos actuales;
  - fila de título `.gambit-card__heading` con el nombre (enlace `.gambit-card__link`) y
    el botón de estrella `.favorite-toggle`;
  - el enlace del nombre usa el patrón de enlace estirado (`::after` absoluto) para que
    toda la tarjeta siga abriendo el detalle, salvo el botón de estrella, que queda por
    encima.
- El botón de estrella es un `<button type="button">` de 44×44 px, con
  `data-action="toggle-favorite"`, `data-gambit-id`, `aria-pressed`,
  `aria-label="Favorito: <nombre>"` constante y `title` dinámico («Añadir a favoritos» /
  «Quitar de favoritos»). El icono es SVG inline: estrella hueca sin favorito y rellena
  en ámbar con borde oscuro cuando está marcada, sin depender solo del color.
- Debajo del buscador hay un botón `.filter-toggle` con icono de estrella y texto «Solo
  favoritos», `data-action="toggle-favorites-only"`, `aria-pressed` y
  `aria-controls="catalog"`.

### Detalle

- La cabecera envuelve el `<h1>` y el botón de estrella en `.detail__title-row`; el botón
  es el mismo componente y refleja el estado guardado.

### Filtrado y estados

- El filtro se aplica con `filterCatalog(gambits, { query, favoritesOnly, favorites })`:
  búsqueda por nombre existente y, si `favoritesOnly` está activo, pertenencia a
  favoritos; se conserva el orden del catálogo.
- El contador sigue siendo `Mostrando X de 9 gambits`.
- Sin resultados:
  - sin favoritos y con el filtro activo: «Todavía no hay gambits favoritos. Pulsa la
    estrella de cualquier gambit para añadirlo aquí.»;
  - con filtro activo y búsqueda sin coincidencias: «No hay gambits favoritos que
    coincidan con «…».»;
  - solo búsqueda sin coincidencias: mensaje actual «No hay gambits que coincidan con
    «…».».
- Al marcar o desmarcar se actualiza el estado del botón sin volver a pintar la vista,
  para conservar scroll y foco. Si al desmarcar una tarjeta con el filtro activo esa
  tarjeta se oculta y tenía el foco, el foco pasa al botón «Solo favoritos».
- El botón «Solo favoritos» se conserva al entrar y volver del detalle dentro de la misma
  sesión; al recargar vuelve a inactivo.

### Lógica pura (`logic.js`)

- `parseFavorites(raw, validIds) -> string[]`: acepta string JSON o array; devuelve IDs
  válidos, únicos y no vacíos que pertenezcan a `validIds` (si se proporciona).
- `toggleFavorite(favorites, id) -> string[]`: devuelve una lista nueva con el ID añadido
  o quitado, sin mutar la original; ignora IDs inválidos.
- `isFavorite(favorites, id) -> boolean`.
- `filterCatalog(gambits, options) -> object[]`: filtro combinado; acepta `favorites`
  como array o `Set`.

### Pruebas

- Unitarias Node: parseo con JSON válido, corrupto, no array, duplicados, desconocidos y
  entradas no cadena; alternancia sin mutación; `filterCatalog` con y sin filtro, solo
  búsqueda, solo favoritos, ambos, sin coincidencias y orden del catálogo.
- Smoke Playwright: estrellas y filtro presentes; clic en estrella no navega; estado y
  `localStorage` tras marcar/desmarcar en home y detalle; persistencia tras recarga;
  filtro combinado con búsqueda, mensajes vacíos, foco al ocultar tarjeta; fallback con
  almacenamiento corrupto o bloqueado; objetivos táctiles y ausencia de desbordamiento
  en móvil.
- La suite de humo no se puede ejecutar en este entorno Linux; se actualiza y se valida
  su sintaxis, dejando constancia de que la ejecución real en navegador queda pendiente.

### Documentación

- Actualizar `README.md`, `AGENTS.md` y `docs/specs/2026-12-25-gambits-design.md`, que
  hoy excluye los favoritos.
