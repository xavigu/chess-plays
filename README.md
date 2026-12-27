# Gambits

Recopilatorio visual de 10 gambits de ajedrez para consultar de un vistazo cómo se juega cada uno: una home con buscador y fichas y, al entrar en una, el tablero grande que se recorre movimiento a movimiento con notas breves en las jugadas clave.

Incluye 9 gambits reales (5 de blancas y 4 de negras) y Queen's Gambit como caso especial. Cada gambit tiene una sola línea principal: conserva la apertura inicial y añade una continuación didáctica de *happy path* hasta un cierre claro, ya sea **jaque mate del bando del gambit** o una **ventaja material de al menos +3 tras una captura final**. Las líneas, de 9 a 60 movimientos, salen de `data/gambits.json` y se validan con `python-chess` antes de generar `gambits.js`.

## Uso

1. Abre `04-chess/index.html` con doble clic. No hace falta servidor, build, `npm install` ni conexión a red.
2. En la home, pulsa una ficha para abrir su detalle. La ficha entera es un enlace. Cada ficha muestra sus pills de bando y resultado de la línea: **Jaque** si termina en jaque mate del bando del gambit, o **Ventaja** si termina con al menos +3 de material para ese bando. Ya no se muestran las categorías de tipo (arriesgado, táctico, etc.).
   - La estrella junto al nombre marca el gambit como favorito. Pulsarla cambia su estado sin abrir el detalle; la estrella rellena indica favorito y la hueca, no favorito.
   - Los favoritos se guardan solo en este navegador con la clave `gambits:favorites:v1`. Si `localStorage` está bloqueado o falla, siguen funcionando en memoria durante la sesión. Se ignoran datos corruptos, duplicados y ids desconocidos.
   - El botón **Solo favoritos** filtra la home junto con el buscador por nombre. El filtro se mantiene al entrar y volver de un detalle, pero vuelve a inactivo al recargar. Si no hay favoritos muestra «Todavía no hay gambits favoritos. Pulsa la estrella de cualquier gambit para añadirlo aquí.»; si hay favoritos pero ninguno coincide con una búsqueda, muestra «No hay gambits favoritos que coincidan con «<texto>».»
   - El buscador de la home filtra las fichas en vivo por el nombre del gambit, sin distinguir mayúsculas ni acentos. Varias palabras se combinan (por ejemplo, `scotch v2`). No busca por apertura, bando, carácter, resumen ni jugadas. El contador indica cuántas quedan visibles, un aviso sustituye a la rejilla si no hay coincidencias y el botón `×` del campo o `Escape` vacían la búsqueda. El botón de limpiar solo aparece cuando hay texto y devuelve el foco al campo.
   - La búsqueda se mantiene al entrar en un detalle y volver a la home; no se guarda en la URL ni al recargar.
3. En el detalle:
   - El visor arranca en el **paso 1** (tras el primer movimiento); se puede retroceder hasta «Posición inicial» (paso 0).
   - **Anterior** / **Siguiente** o las teclas `←` / `→` cambian de paso. `Inicio` va al paso 0 y `Fin` al último. No se interceptan con `Ctrl`, `Alt` o `Meta`, ni cuando el foco está en un campo de texto.
   - La **lista de jugadas** es clicable y marca la jugada actual. La nota solo aparece si ese paso tiene una.
   - **Ver todas las posiciones** despliega una rejilla con un tablero por paso (incluida la posición inicial). Pulsar una tarjeta lleva el visor a ese paso, lo desplaza a la vista y deja la rejilla abierta. Al cambiar de gambit o volver a entrar, la rejilla se colapsa y el visor vuelve al paso 1.
   - **← Todos los gambits** vuelve a la home. El botón Atrás del navegador también recupera la posición de scroll anterior de la home.
   - Los pasos no van en la URL. Las rutas son `#/` para la home y `#/gambito/<id>` para cada detalle; se pueden abrir directamente o recargar. Un hash o un `id` desconocido muestra «Gambito no encontrado» con enlace de vuelta.

El tablero se orienta con el bando del gambit abajo (blancas o negras), resalta el último movimiento (ninguno en la posición inicial) y usa coordenadas solo en el tablero grande. Las piezas son un set SVG propio incluido en `index.html`.

## Publicación en GitHub Pages

El repositorio remoto es [xavigu/chess-plays](https://github.com/xavigu/chess-plays). La raíz del repositorio contiene este proyecto (`index.html`, `style.css`, `logic.js`, `app.js` y `gambits.js`), así que GitHub Pages puede servir la rama `main` desde `(root)`.

Para activarlo: **Settings → Pages → Build and deployment → Deploy from a branch**, rama `main` y carpeta `(root)`. La URL pública será [xavigu.github.io/chess-plays](https://xavigu.github.io/chess-plays/). El fichero `.nojekyll` evita que GitHub Pages procese el sitio con Jekyll; las rutas son relativas y el enrutado por hash funciona al recargar o abrir un detalle directamente.

Las vistas previas al compartir el enlace usan etiquetas Open Graph y Twitter Card en `index.html`, con URL absoluta a la imagen `og-image.jpg` (1200×630, JPEG): la pieza de ajedrez de madera coronada sobre el fondo crema del sitio. Al ser rutas por hash, la vista previa es siempre la general del sitio y no cambia por gambit. Si cambia la URL pública o la imagen, actualiza las etiquetas `og:url`, `og:image` y `twitter:image` de `index.html`.

## Estructura de ficheros

| Fichero | Para qué |
|---|---|
| `index.html` | Única página: metadatos de vista previa (Open Graph/Twitter), cabecera, sprite SVG de piezas y contenedor `#main`. |
| `og-image.jpg` | Imagen de vista previa al compartir el enlace (1200×630, JPEG, generada a partir de la pieza de madera del usuario sobre el fondo crema del sitio). |
| `style.css` | Tema «cuaderno de club» (crema, verde bosque, ámbar), tablero, fichas, visor y responsive. |
| `logic.js` | Script clásico con funciones puras: FEN, rutas, búsqueda, favoritos, filtro combinado, etiquetas de jugadas, tablero HTML y pasos. Exporta `window.GambitLogic` y `module.exports` para pruebas con Node. |
| `app.js` | Enrutado por hash, favoritos y persistencia local, filtro «Solo favoritos», render de home/detalle/404/estado vacío, visor, teclado, rejilla y scroll. |
| `gambits.js` | **GENERADO**: `window.GAMBITS` con FEN, `from`/`to` y notas ya resueltos. No se edita a mano. |
| `data/gambits.json` | Fuente de verdad editable: SAN, notas, resúmenes, etiquetas. |
| `scripts/build_positions.py` | Valida las jugadas con `python-chess` y escribe `gambits.js`. |
| `scripts/verify_data.py` | Comprueba inventario, legalidad, longitudes y que `gambits.js` coincide con la fuente. |
| `requirements-dev.txt` | Fija `chess==1.11.2` para el entorno de desarrollo. |
| `tests/test_pipeline.py` | Pruebas Python del pipeline y de `verify_data.py`. |
| `tests/unit.test.cjs` | Pruebas Node de `logic.js` y coherencia de los 10 gambits generados. |
| `tests/smoke.cjs` | Suite de humo con Playwright (navegador real/headless) y capturas opcionales. |
| `docs/specs/` y `docs/superpowers/plans/` | Diseño aprobado y plan de implementación. |
| `.nojekyll` | Indica a GitHub Pages que sirva los ficheros estáticos sin procesarlos con Jekyll. |
| `.gitignore` | Ignora `.venv/`, `__pycache__/`, `*.pyc` y `tests/screenshots/`. |

`python-chess` se autorizó solo como dependencia de desarrollo. El `.venv/` usado para validar se eliminó al terminar; la página no lo necesita. No hay dependencias en tiempo de ejecución.

## Cómo editar o añadir un gambit

La fuente de verdad es `data/gambits.json`. No edites `gambits.js` a mano: se regenera y `verify_data.py` falla si no coincide exactamente.

Campos de cada gambit:

```json
{
  "id": "danes",
  "name": "Danish Gambit",
  "side": "white",
  "opening": "Apertura danesa",
  "character": "tactico",
  "level": null,
  "summary": "Las blancas sacrifican peones para desarrollar los alfiles en diagonales abiertas y lanzar un ataque veloz sobre el rey negro.",
  "videoUrl": "https://www.youtube.com/watch?v=...",
  "moves": [
    { "san": "e4" },
    { "san": "e5" },
    { "san": "d4" },
    { "san": "exd4" },
    { "san": "c3", "note": "El gambit: 3.c3 ofrece otro peón para desviar el peón de d4 y abrir la diagonal del alfil de f1." },
    { "san": "dxc3" },
    { "san": "Bc4", "note": "4.Bc4 apunta a f7 y permite enrocar pronto; las blancas compensan los peones con piezas muy activas." },
    { "san": "cxb2" },
    { "san": "Bxb2", "note": "5.Bxb2 coloca el alfil en la gran diagonal, apuntando a g7; las blancas quedan con dos peones menos pero con piezas muy activas." }
  ]
}
```

- `id`: minúsculas, dígitos y guiones (`^[a-z0-9-]+$`), único.
- `side`: `white` o `black`; es el bando que juega el gambit y el que queda abajo en el tablero.
- `character`: `clasico`, `tactico`, `arriesgado` o `especial`.
- `level`: `null`, `principiante` o `intermedio` (en esta versión todos son `null`).
- `summary`: texto no vacío, máximo 280 caracteres.
- `videoUrl`: opcional; URL absoluta `https://` de un vídeo. En el detalle aparece un enlace externo al final de la descripción.
- `moves`: lista no vacía de objetos con `san` legal y una `note` opcional (texto no vacío, máximo 240 caracteres). El script recorre las jugadas desde la posición inicial y falla si alguna es ilegal.

Reglas de contenido que aplica el proyecto y que conviene mantener al editar:

- Una sola línea principal por gambit, de **9 a 60 movimientos**: primero la apertura aceptada y después una continuación didáctica de *happy path* (el rival comete imprecisiones plausibles) hasta un cierre claro.
- El cierre debe ser **jaque mate dado por el bando del gambit** o una **ventaja material de al menos +3 puntos netos** para ese bando, terminando en una **captura** en el segundo caso.
- Entre **1 y 4 notas** por gambit, solo en las jugadas que explican el sacrificio, una defensa importante, el plan inmediato o el desenlace; nunca una nota por jugada.
- Resúmenes y notas en español, sin valoraciones de motor ni jerga innecesaria.
- Los nombres visibles de los gambits están en inglés (`Englund Gambit`, `Englund Gambit V2`, `Queen's Gambit`, `Danish Gambit`, `Stafford Gambit`, `Stafford Gambit V2`, `Tennison Gambit`, `Scotch Gambit`, `Scotch Gambit V2`, `Alien Gambit`); las aperturas, etiquetas, resúmenes y notas siguen en español.
- Contrastar la apertura con una referencia pública de aperturas antes de cambiarla. Las continuaciones hasta el mate o la ventaja son ejemplos didácticos, no teoría forzada.

Para **corregir** contenido de un gambit existente basta con editar `data/gambits.json`, regenerar y verificar. Para **añadir** o quitar un gambit hay que actualizar además el inventario esperado (`EXPECTED_IDS` en `scripts/build_positions.py`), las pruebas que fijan 10 gambits (`tests/unit.test.cjs`, `tests/smoke.cjs`) y la rejilla/inventario de este README y del diseño.

### Recrear el entorno de desarrollo

`.venv/` no forma parte del proyecto entregado. Para editar contenido hace falta recrearlo. En este entorno `ensurepip` no estaba disponible, así que se creó sin pip y se instaló la dependencia con el pip del sistema; estos son los comandos que funcionaron, desde `04-chess/`:

```bash
python3 -m venv --without-pip .venv
python3 -m pip --python .venv/bin/python install -r requirements-dev.txt
```

`requirements-dev.txt` contiene `chess==1.11.2` (el paquete real; el nombre `python-chess` puede resolver a un shim con versión ficticia).

### Regenerar y verificar los datos

```bash
.venv/bin/python scripts/build_positions.py
.venv/bin/python scripts/verify_data.py
```

Salida esperada de `verify_data.py` con el inventario actual:

```text
OK: 10 gambits, 166 movimientos, datos y gambits.js coherentes
```

`build_positions.py` escribe `gambits.js` con cabecera de fichero generado. `verify_data.py` valida inventario y orden de ids, jugadas legales, FEN, número de movimientos (9–60), número de notas (1–4), longitudes, que la posición final sea jaque mate del bando del gambit o ventaja material de al menos +3 con captura final, y la coincidencia exacta de `gambits.js` con lo generado desde el JSON.

### Pruebas Python

```bash
.venv/bin/python -m unittest discover -s tests -p 'test_*.py' -v
```

Cubren la generación, la validación de SAN, los errores de inventario y de formato, los cierres válidos (mate o ventaja con captura final) y que `verify_data.py` detecte fuente ilegal, cierre inválido o `gambits.js` desactualizado.

## Pruebas de la interfaz

### Pruebas unitarias de la lógica (Node)

Las funciones puras de `logic.js` y la coherencia de los 10 gambits generados se prueban sin navegador. En este entorno Linux no hay `node` en `PATH`; se usó el binario de VS Code Remote Containers:

```bash
NODE=/home/javier/.vscode-remote-containers/bin/7debcd0e2acdea1c52de81bf9ee1620444407dda/node
"$NODE" --test tests/unit.test.cjs
for f in logic.js app.js gambits.js tests/unit.test.cjs tests/smoke.cjs; do
  "$NODE" --check "$f" || exit 1
done
```

El bucle es necesario porque `node --check` con varios ficheros solo comprueba el primero. En una máquina con Node en `PATH`, el equivalente es `node --test tests/unit.test.cjs`. Las pruebas cubren análisis de FEN, rutas, normalización y filtrado del buscador por nombre (mayúsculas, varias palabras y campos no buscables), parseo y alternancia de favoritos, filtro combinado con búsqueda, etiquetas de jugadas, resultado de cada gambit («Jaque» o «Ventaja»), agrupación de movimientos, tarjetas de posición, marcado del tablero (orientación, coordenadas, resaltado), escape de HTML y que los 10 gambits produzcan tableros válidos en todos sus pasos.

### Suite de humo con navegador (Playwright)

Pensada para ejecutarse en Windows con el Node de Windows y el `playwright-core` ya instalado en `01-game/node_modules` (se reutiliza desde ahí; no se instala nada en `04-chess`). Desde `04-chess/`:

```bash
"/mnt/c/Program Files/nodejs/node.exe" tests/smoke.cjs
"/mnt/c/Program Files/nodejs/node.exe" tests/smoke.cjs --screenshots
```

La suite abre `index.html` con `file://` y comprueba home (10 fichas, orden, enlaces, miniaturas, sprite, pills de resultado «Jaque» y «Ventaja», estrellas y filtro «Solo favoritos»), buscador combinado, favoritos persistentes y fallback ante almacenamiento corrupto o bloqueado, detalle (Danés, Englund, Dama y Scotch; orientación negra, siguiente/anterior, teclado, límites, notas, foco en Siguiente, enlace directo y recarga), rejilla de posiciones, rutas inválidas, atrás/adelante con restauración de scroll en móvil, ausencia de desbordamiento horizontal y estados vacíos. Con `--screenshots` guarda en `tests/screenshots/` (ignorada por git y no entregada) las capturas `home-desktop.png`, `detail-desktop.png`, `positions-desktop.png`, `home-mobile.png`, `detail-mobile.png` y `positions-mobile.png` para revisarlas a ojo.

> **Estado en este entorno:** la suite de humo y las capturas **no se han ejecutado**. El `node.exe` de Windows falla aquí con `Exec format error` (no hay interoperabilidad WSL) y no había ningún Chromium de Linux instalado; se ofreció descargar uno y el usuario prefirió saltarse el smoke. `tests/smoke.cjs` está escrito y pasa el bucle de `node --check`, pero sus selectores, eventos, foco, scroll y estilos solo se han revisado por lectura de código. Queda pendiente ejecutarlo en Windows (o abrir la página en un navegador real) y revisar las capturas antes de dar el comportamiento DOM y visual por verificado.

Prueba manual mínima pendiente: abrir `index.html` con doble clic, marcar favoritos en la home y el detalle, activar «Solo favoritos» y combinarlo con el buscador, vaciar la búsqueda con `×`/`Escape`, recorrer un gambit de blancas y otro de negras, probar teclado y la rejilla en móvil y escritorio, revisar que las piezas, las estrellas, las notas y las pills encajan bien.

## Inventario y fuentes consultadas

Orden actual en `data/gambits.json` y en la home:

| # | id | Gambit | Bando | Apertura | Carácter | Movs. | Notas | Línea principal |
|---|---|---|---|---|---|---|---|---|
| 1 | `englund` | Englund Gambit | Negras | Apertura de peón de dama | arriesgado | 12 | 2 | `1.d4 e5 2.dxe5 f6 3.exf6 Nxf6 4.Bg5 Bc5 5.Nf3 Ne4 6.Bxd8 Bxf2#` |
| 2 | `englund-v2` | Englund Gambit V2 | Negras | Apertura de peón de dama | arriesgado | 16 | 4 | `1.d4 e5 2.dxe5 Nc6 3.Nf3 Qe7 4.Bf4 Qb4+ 5.Bd2 Qxb2 6.Nc3 Nb4 7.Rb1 Nxc2+ 8.Qxc2 Qxc2` |
| 3 | `dama` | Queen's Gambit | Blancas | Gambito de Dama aceptado | especial | 17 | 2 | `1.d4 d5 2.c4 dxc4 3.e4 e5 4.Nf3 exd4 5.Bxc4 Nc6 6.O-O Bg4 7.Qb3 Bxf3 8.Bxf7 Kd7 9.Qe6#` |
| 4 | `danes` | Danish Gambit | Blancas | Apertura danesa | táctico | 15 | 4 | `1.e4 e5 2.d4 exd4 3.c3 dxc3 4.Bc4 cxb2 5.Bxb2 d5 6.Bxd5 Nf6 7.Bxf7+ Kxf7 8.Qxd8` |
| 5 | `stafford` | Stafford Gambit | Negras | Defensa Petrov | arriesgado | 16 | 3 | `1.e4 e5 2.Nf3 Nf6 3.Nxe5 Nc6 4.Nxc6 dxc6 5.d3 Bc5 6.Bg5 Nxe4 7.Bxd8 Bxf2+ 8.Ke2 Bg4#` |
| 6 | `stafford-v2` | Stafford Gambit V2 | Negras | Defensa Petrov | arriesgado | 18 | 1 | `1.e4 e5 2.Nf3 Nf6 3.Nxe5 Nc6 4.Nxc6 dxc6 5.e5 Ne4 6.d3 Bc5 7.dxe4 Bxf2+ 8.Ke2 Bg4+ 9.Kxf2 Qxd1` |
| 7 | `tennison` | Tennison Gambit | Blancas | Defensa escandinava | arriesgado | 11 | 3 | `1.e4 d5 2.Nf3 dxe4 3.Ne5 f6 4.Qh5+ g6 5.Bc4 gxh5 6.Bf7#` |
| 8 | `scotch` | Scotch Gambit | Blancas | Apertura escocesa | arriesgado | 21 | 4 | `1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Ng5 h6 5.Nxf7 Kxf7 6.Bc4+ Ke8 7.Qh5+ Ke7 8.Qf7+ Kd6 9.Bf4+ Kc5 10.Qd5+ Kb6 11.Qb5#` |
| 9 | `scotch-v2` | Scotch Gambit V2 | Blancas | Apertura escocesa | táctico | 15 | 3 | `1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Bc4 Be7 5.c3 dxc3 6.Qd5 d6 7.Qxf7+ Kd7 8.Be6#` |
| 10 | `alien` | Alien Gambit | Blancas | Defensa Caro-Kann | arriesgado | 25 | 3 | `1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Nf6 5.Ng5 h6 6.Nxf7 Kxf7 7.Nf3 Bg4 8.Ne5+ Kg8 9.Bc4+ Kh7 10.Qd3+ Ne4 11.Qxe4+ Bf5 12.Qxf5+ g6 13.Qxg6#` |

Cierres actuales: Englund Gambit, Queen's Gambit, Stafford, Tennison, Scotch Gambit, Scotch Gambit V2 y Alien Gambit terminan en jaque mate; Englund Gambit V2 gana la dama tras el cambio de caballo por dos peones (+7); Danish gana la dama (+6). Stafford Gambit V2 termina ganando la dama (+3). Las continuaciones son líneas didácticas de *happy path*, no teoría forzada.

Queen's Gambit lleva la etiqueta «Caso especial» y una aclaración visible en su detalle: no es un sacrificio real de peón, porque el peón de c4 se recupera. Las aperturas, resúmenes y notas iniciales se contrastaron con los siguientes artículos de Wikipedia en inglés (extractos obtenidos con la API de Wikipedia y usados como referencia; no son una fuente de verdad automática):

- [Englund Gambit](https://en.wikipedia.org/wiki/Englund_Gambit)
- [Queen's Gambit](https://en.wikipedia.org/wiki/Queen%27s_Gambit)
- [Danish Gambit](https://en.wikipedia.org/wiki/Danish_Gambit)

Las tres líneas nuevas se contrastaron con referencias públicas de aperturas; la secuencia del Tennison fue confirmada además por el usuario a partir del vídeo de TikTok:

- Stafford Gambit: [Chess Assist](https://chessassist.us/guides/stafford-gambit)
- Alien Gambit: [vídeo de TikTok aportado por el usuario](https://www.tiktok.com/@bookersgambit/video/7551492288619334924)
- Tennison Gambit: [Chess.com](https://www.chess.com/openings/Reti-Opening-Tennison-Gambit), [Chess Doctrine](https://chessdoctrine.com/chess-openings/flank/tennison-gambit), [MyChessLab](https://mychesslab.uk/gambits/tennison-gambit)
- Scotch Gambit: [Chessvia](https://www.chessvia.ai/openings/scotch-gambit), [Chess DNA](https://chessdna.app/traps/scotch-gambit-trap.html), [Chessreps](https://www.chessreps.com/openings/scotch-gambit), [Chess It Up](https://chessitup.com/openings/scotch-game)

Las líneas siguen siendo contenido editable y sujeto a revisión del usuario.

## Niveles pendientes

El campo `level` existe y está validado por el pipeline (`null`, `principiante` o `intermedio`), y la interfaz ya tiene las etiquetas y el estilo de la etiqueta `.tag--level`, pero en esta versión los 10 gambits tienen `level: null`, así que no se muestra ninguna etiqueta de nivel. Clasificarlos por dificultad y decidir si hace falta un filtro queda para una versión siguiente.

## Decisiones de diseño y limitaciones

- **Estático y offline**: HTML, CSS y JavaScript clásicos; sin módulos ES, sin `fetch`, sin build, sin dependencias en ejecución y sin recursos externos. Se abre con `file://`.
- **Router por hash**: `#/`, `#/gambito/<id>` y rutas desconocidas. El paso concreto del visor no va en la URL a propósito.
- **Datos generados**: el navegador no conoce reglas de ajedrez; solo pinta FEN y resalta `from`/`to` calculados por `python-chess`. `gambits.js` nunca se edita a mano.
- **Lógica separada**: `logic.js` concentra las funciones puras para poder probarlas con Node sin navegador; `app.js` solo conecta el DOM.
- **Tablero**: HTML/CSS de 8×8, orientado al bando del gambit, con piezas SVG propias en un sprite inline y sin glifos Unicode. El resaltado ámbar y su borde interior se mantienen legibles sobre ambos colores de casilla.
- **Accesibilidad**: foco visible, controles y botones de jugada de al menos 44 px, `aria-label` en tableros y controles, `aria-current="step"` en la jugada y tarjeta actuales, `aria-expanded` en el botón de la rejilla, panel de paso con `aria-live="polite"`, foco en `#main` tras cada ruta y movimiento reducido respetado (`prefers-reduced-motion`).
- **Un solo tema claro**; los colores y contrastes están fijados en `style.css`.
- **Una línea principal por gambit**, sin árboles de variantes, evaluación de motor, reproducción automática, filtros por etiquetas ni cuentas. La home incluye búsqueda en vivo y favoritos locales. La línea incluye una continuación didáctica hasta jaque mate o ventaja material clara. No hay backend, sincronización ni publicación de favoritos.
- **Inventario fijo de 10**: `EXPECTED_IDS` en `scripts/build_positions.py` define el orden esperado (`englund`, `englund-v2`, `dama`, `danes`, `stafford`, `stafford-v2`, `tennison`, `scotch`, `scotch-v2`, `alien`) y `verify_data.py` lo comprueba; añadir gambits requiere actualizar también ese inventario y las pruebas, como se indica arriba.
- **Verificación pendiente**: datos, pipeline, lógica pura y sintaxis están verificados; el comportamiento real del DOM (eventos, foco, scroll, CSS, SVG en pantalla) y las capturas siguen pendientes de una pasada en navegador real o de ejecutar `tests/smoke.cjs` en Windows.

## Verificación realizada

Comandos ejecutados durante la implementación (desde `04-chess/`):

| Comprobación | Resultado |
|---|---|
| `.venv/bin/python scripts/verify_data.py` | `OK: 10 gambits, 166 movimientos, datos y gambits.js coherentes` |
| `.venv/bin/python -m unittest discover -s tests -p 'test_*.py' -v` | 14 pruebas OK |
| `"$NODE" --test tests/unit.test.cjs` (Node de Linux indicado arriba) | 19 pruebas, 19 pass, 0 fail |
| Bucle `"$NODE" --check "$f"` sobre `logic.js`, `app.js`, `gambits.js`, `tests/unit.test.cjs`, `tests/smoke.cjs` | Sintaxis OK en los cinco |
| `python3 -m pip --python .venv/bin/python install chess==1.11.2` (instalación inicial registrada) | `Successfully installed chess-1.11.2` |
| `python3 -m pip --python .venv/bin/python install -r requirements-dev.txt` (comprobación posterior) | `Requirement already satisfied: chess==1.11.2` |
| `tests/smoke.cjs` con Playwright | **No ejecutado** en este entorno (ver arriba) |
| Capturas `--screenshots` | **No generadas** en este entorno; revisión visual pendiente |
| Prueba manual con doble clic | **Pendiente** del usuario |

`.venv/`, los `__pycache__/` y el espacio de trabajo temporal de la implementación se eliminaron al cerrar; no son parte de la entrega.
