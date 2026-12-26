# Diseño — Gambits (recopilatorio visual de gambits de ajedrez)

Fecha: 2026-12-25
Estado: aprobado (2026-12-25)
Actualización: 2026-12-26 — catálogo ampliado a 9 gambits (con Stafford, Tennison, dos versiones de Englund y dos versiones de Scotch), nombres visibles en inglés, líneas ampliadas con un cierre didáctico hasta jaque mate o ventaja material clara, buscador en vivo y favoritos locales. Especificación de favoritos: `docs/specs/2026-12-26-favoritos-design.md`.

## Intención y por qué

Página personal para consultar de un vistazo cómo se juega cada gambit: una lista en la
home y, al entrar en uno, la secuencia de posiciones del tablero con las jugadas que lo
forman. Lo importante son las imágenes; la explicación es opcional y solo aparece en las
jugadas cuya intención no se entiende sola.

No es un curso, ni un análisis de motor, ni una enciclopedia de aperturas. Más adelante se
decidirá qué gambits son los mejores para principiantes e intermedios y se completará su
nivel.

## Objetivos

- Home con un catálogo curado de 9 gambits: 8 gambits reales (5 de blancas y 3 de negras)
  y Queen's Gambit como caso especial.
- Cada ficha muestra nombre, bando, apertura, carácter y una miniatura del tablero en la
  posición final de la secuencia.
- La home incluye un buscador de texto en vivo que filtra las fichas por el nombre del
  gambit.
- Cada ficha y el detalle permiten marcar/desmarcar favoritos. Los favoritos persisten
  con `localStorage` y la home incluye el filtro combinado «Solo favoritos».
- Al pulsar una ficha se abre el gambit con un tablero grande que se recorre movimiento a
  movimiento: anterior/siguiente, teclado, lista de jugadas clicable y, en las jugadas
  clave, una nota breve.
- Botón «Ver todas las posiciones» que despliega la secuencia completa en una rejilla.
- Abrirse con doble clic (`file://`), sin servidor, sin build, sin `npm install` y sin red.
- Responsive (móvil y escritorio), accesible con teclado y con URLs compartibles.
- Añadir o corregir un gambit debe ser editar un JSON y regenerar un fichero.

## No objetivos

- No incluye árboles de variantes: una sola línea principal por gambit. Conserva la
  apertura aceptada y la prolonga con una continuación didáctica de *happy path* hasta un
  cierre claro: jaque mate del bando del gambit o ventaja material de al menos +3 tras una
  captura final (9–60 movimientos).
- No hay evaluación de motor ni partidas completas; la ventaja se comprueba solo por
  material.
- No hay reproducción automática, puzzles, cuentas ni sincronización de progreso.
- No hay filtros por etiquetas, ordenación por favoritos, paginación ni búsqueda por
  jugadas o variantes. Los favoritos son locales al navegador y el buscador/filtro de la
  home operan solo sobre el nombre y la pertenencia a favoritos.
- No se asignan niveles todavía: el campo existe y la interfaz lo mostrará cuando tenga
  valor, pero en esta versión queda vacío.
- No es una enciclopedia exhaustiva ni una app publicada; es de uso local.
- No usa imágenes, fuentes, CDN ni peticiones de red externas.

## Anti-objetivos (fallaría si…)

- Hay que instalar algo o levantar un servidor para verla.
- Una jugada es ilegal, la posición no se corresponde con la jugada o la secuencia está
  incompleta.
- En móvil el tablero se ve pequeño o la explicación tapa las jugadas.
- Hay que tocar el código de la interfaz para añadir un gambit.
- La página depende de una fuente del sistema para dibujar las piezas y se ven distintas
  (o como emojis) según la máquina.

## Restricciones

- Scripts clásicos (sin módulos ES) y sin `fetch`: la página debe funcionar desde `file://`.
- Interfaz en español; comentarios de código y mensajes de commit en inglés.
- Sin dependencias en tiempo de ejecución. Las posiciones (FEN) se generan antes y se
  incrustan en un `.js` que se carga con `<script>`.
- Las piezas se dibujan con SVG propios incluidos en el proyecto (ver «Tablero y piezas»).
- Para generar y validar las posiciones se usa `python-chess` en un entorno virtual local
  (`04-chess/.venv`), solo en desarrollo. Instalación autorizada por el usuario el
  2026-12-25. La página no lo necesita para abrirse, así que al terminar se elimina
  `.venv`; el README explica cómo recrearlo para editar gambits. La versión queda anotada
  en `requirements-dev.txt`.

## Enfoques considerados

### Cómo se construye

- **A. Un único `index.html` con todo dentro.** Muy simple de mover, pero mezcla datos,
  estilos y lógica y se vuelve difícil de mantener. Descartado.
- **B. Estático en varios ficheros, sin build (elegido).** HTML, CSS, JS y datos en ficheros
  separados, como en `02-tv`. Se abre con doble clic, se edita a mano y no hay dependencias
  en ejecución.
- **C. Vite + framework.** Mejor experiencia de desarrollo, pero añade `npm install`, build
  y una carpeta de artefactos para una página personal offline. Descartado.

### Cómo se muestra la secuencia

1. **Paso a paso (elegido).** Un tablero grande con anterior/siguiente, lista de jugadas
   clicable y notas solo en jugadas clave; «Ver todas las posiciones» despliega la tira
   completa. Mantiene el tablero legible y permite ver todo el gambit cuando se quiere.
2. **Tira de posiciones siempre visible.** Todos los tableros seguidos con scroll. Se ve
   todo de golpe, pero en móvil es larga y cuesta fijarse en una jugada concreta.
3. **Reproducción automática.** Avanza sola con play/pausa. Añade complejidad y es peor para
   estudiar una jugada puntual.

## Diseño

### Estructura del proyecto

```
04-chess/
├── index.html                     ← única página; esqueleto y contenedores
├── style.css
├── app.js                         ← router por hash, vistas, tablero, interacción
├── pieces.js                      ← símbolos SVG de las piezas (o sprite en index.html)
├── gambits.js                     ← GENERADO: window.GAMBITS con FEN, from/to y notas
├── data/
│   └── gambits.json               ← fuente de verdad editable a mano (SAN + notas)
├── scripts/
│   ├── build_positions.py         ← valida con python-chess y genera gambits.js
│   └── verify_data.py             ← comprobaciones del JSON y de lo generado
├── tests/
│   └── smoke.cjs                  ← prueba headless con Playwright (reusa 01-game)
├── docs/specs/2026-12-25-gambits-design.md
├── README.md                      ← cómo abrirla, editarla, regenerar y verificar
├── AGENTS.md
└── .gitignore                     ← .venv/, __pycache__/, capturas temporales
```

### Flujo de datos

```
data/gambits.json ──(scripts/build_positions.py + python-chess)──▶ gambits.js
                                                                      │
index.html + app.js + style.css + pieces.js ◀─────────────────────────┘  (solo navegador)
```

- `data/gambits.json` es lo único que se edita para añadir o corregir gambits.
- El script recorre los movimientos SAN desde la posición inicial, falla si alguno es
  ilegal y escribe `gambits.js` con `window.GAMBITS`.
- `app.js` no sabe de reglas de ajedrez ni de ajedrez en general: solo pinta FEN y resalta
  `from`/`to`. Esto elimina el riesgo de posiciones incoherentes en el navegador.

### Modelo de datos

Fuente (`data/gambits.json`):

```json
{
  "id": "halloween",
  "name": "Halloween Gambit",
  "side": "white",
  "opening": "Apertura de los cuatro caballos",
  "character": "arriesgado",
  "level": null,
  "summary": "Las blancas sacrifican un caballo en e5 para ganar tiempo con d4 y expulsar a los caballos negros; es un gambit espectacular pero dudoso ante buena defensa.",
  "moves": [
    { "san": "e4" },
    { "san": "e5" },
    { "san": "Nf3" },
    { "san": "Nc6" },
    { "san": "Nc3" },
    { "san": "Nf6" },
    { "san": "Nxe5", "note": "4.Nxe5 es la idea del gambit: sacrifica el caballo para atraer al caballo negro a e5 y ganar tiempo con d4." },
    { "san": "Nxe5" },
    { "san": "d4", "note": "5.d4 ataca al caballo de e5 y abre el centro; las blancas esperan recuperar material con la iniciativa." }
  ]
}
```

Generado (`gambits.js`):

```js
window.GAMBITS = [
  {
    id: "halloween",
    name: "Halloween Gambit",
    side: "white",              // "white" | "black": bando que juega el gambit
    opening: "Apertura de los cuatro caballos",
    character: "arriesgado",    // "clasico" | "tactico" | "arriesgado" | "especial"
    level: null,                // null | "principiante" | "intermedio" (se completará después)
    summary: "…",
    steps: [
      { san: null, fen: "rnbqkbnr/…", from: null, to: null, note: null }, // posición inicial
      { san: "e4", fen: "rnbqkbnr/…", from: "e2", to: "e4", note: null },
      // …
    ]
  }
];
```

Por brevedad, el ejemplo de fuente muestra solo el inicio de la línea; `moves` continúa
hasta el cierre.

- `steps[0]` es la posición inicial; `steps[i]` es la posición tras `moves[i - 1]`.
- `from` y `to` son casillas en coordenadas de ajedrez (`"e2"`, `"e4"`) y salen de
  `python-chess`, no se calculan en el navegador.
- `level` queda `null` en esta versión. Las etiquetas visibles se mapean en la interfaz
  (`clasico` → «Clásico», etc.).
- Las notas son opcionales y van en el movimiento a cuyo paso pertenecen.

### Inventario actual (9)

| # | Gambit | Bando | Apertura | Línea principal | Carácter |
|---|---|---|---|---|---|
| 1 | Halloween Gambit | Blancas | Apertura de los cuatro caballos | `1.e4 e5 2.Nf3 Nc6 3.Nc3 Nf6 4.Nxe5 Nxe5 5.d4 Ng6 6.e5 Ng8 7.Bc4 d6 8.Qf3 dxe5 9.Qxf7#` | arriesgado |
| 2 | Englund Gambit | Negras | Apertura de peón de dama | `1.d4 e5 2.dxe5 f6 3.exf6 Nxf6 4.Bg5 Bc5 5.Nf3 Ne4 6.Bxd8 Bxf2#` | arriesgado |
| 3 | Englund Gambit V2 | Negras | Apertura de peón de dama | `1.d4 e5 2.dxe5 Nc6 3.Nf3 Qe7 4.Bf4 Qb4+ 5.Bd2 Qxb2 6.Nc3 Nb4 7.Rb1 Nxc2+ 8.Qxc2 Qxc2` | arriesgado |
| 4 | Queen's Gambit | Blancas | Gambito de Dama aceptado | `1.d4 d5 2.c4 dxc4 3.Nf3 Nf6 4.e3 e6 5.Bxc4 c5 6.O-O b6 7.Qa4+ Nc6 8.Qxc6+ Qd7 9.Qxd7+ Bxd7` | especial |
| 5 | Danish Gambit | Blancas | Apertura danesa | `1.e4 e5 2.d4 exd4 3.c3 dxc3 4.Bc4 cxb2 5.Bxb2 d5 6.Bxd5 Nf6 7.Bxf7+ Kxf7 8.Qxd8` | táctico |
| 6 | Stafford Gambit | Negras | Defensa Petrov | `1.e4 e5 2.Nf3 Nf6 3.Nxe5 Nc6 4.Nxc6 dxc6 5.Nc3 Bc5 6.Bc4 Ng4 7.O-O Qh4 8.g3 Qxh2#` | arriesgado |
| 7 | Tennison Gambit | Blancas | Defensa escandinava | `1.e4 d5 2.Nf3 dxe4 3.Ne5 f6 4.Qh5+ g6 5.Bc4 gxh5 6.Bf7#` | arriesgado |
| 8 | Scotch Gambit | Blancas | Apertura escocesa | `1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Ng5 h6 5.Nxf7 Kxf7 6.Bc4+ Ke8 7.Qh5+ Ke7 8.Qf7+ Kd6 9.Bf4+ Kc5 10.Qd5+ Kb6 11.Qb5#` | arriesgado |
| 9 | Scotch Gambit V2 | Blancas | Apertura escocesa | `1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Bc4 Be7 5.c3 dxc3 6.Qd5 d6 7.Qxf7+ Kd7 8.Be6#` | táctico |

- Las líneas conservan la apertura aceptada y añaden una continuación didáctica de
  *happy path* hasta un cierre claro: jaque mate del bando del gambit o ventaja material
  de al menos +3 con captura final. Tienen entre 9 y 60 movimientos; cualquier ajuste se
  valida con `python-chess`.
- Cierres actuales: Halloween, Englund Gambit, Stafford, Tennison, Scotch Gambit y
  Scotch Gambit V2 dan jaque mate; Englund Gambit V2 gana la dama tras el cambio de
  caballo por dos peones (+7);
  Queen's Gambit cambia damas y queda con una pieza limpia de ventaja (+3); Danish gana
  la dama (+6).
- Orden en la home: el fijado en `EXPECTED_IDS` (`halloween`, `englund`, `englund-v2`,
  `dama`, `danes`, `stafford`, `tennison`, `scotch`, `scotch-v2`), que refleja el orden solicitado.
- Queen's Gambit lleva el carácter «especial» y una nota visible que aclara que no es
  un sacrificio real de peón: el peón de c4 se recupera.

### Home

- Cabecera con título, una frase que explique qué es el recopilatorio y nada más; sin menú.
- Rejilla responsive de 8 fichas (1 columna en móvil, 2 en tablet, 3 en escritorio).
- Cada ficha es un enlace completo (`<a href="#/gambito/halloween">`) con:
  - miniatura no interactiva del tablero en la posición final, orientada al bando del
    gambit y con el último movimiento resaltado;
  - nombre del gambit;
  - «Blancas · Apertura de los cuatro caballos» (o «Negras · …»);
  - etiqueta de nivel si algún día tiene valor;
  - etiqueta de resultado de la línea: **Jaque** si la posición final es jaque mate del
    bando del gambit, o **Ventaja** si le deja al menos +3 de material;
  - el número real de movimientos de la línea (por ejemplo, «17 movimientos»);
  - una estrella real de 44×44 px como hermana del enlace estirado del nombre, con
    `aria-pressed`, estado relleno/hueco y título dinámico.
- Hover y foco visibles; el nombre enlaza al detalle sin anidar elementos interactivos.
- Debajo del buscador hay «Solo favoritos», un botón de 44 px que combina el filtro local
  con la búsqueda. Se conservan los mensajes vacíos exactos y el filtro vuelve a inactivo
  al recargar.
- Encima de la rejilla hay un buscador con etiqueta «Buscar» y un botón de limpiar «×»
  dentro del campo, visible solo cuando hay texto.
  - Filtra en vivo al escribir, sin distinguir mayúsculas ni acentos, solo por el nombre
    del gambit. Varias palabras separadas por espacios se combinan con AND. No busca por
    apertura, bando, carácter, resumen, jugadas ni notación.
  - Las fichas que no coinciden se ocultan con `hidden`; el contador `role="status"`
    muestra `Mostrando X de 9 gambits`.
  - Si no hay coincidencias se muestra un aviso con el texto buscado. El botón de limpiar
    (44×44 px, `aria-label="Limpiar búsqueda"`) vacía el campo, restaura todas las fichas y
    devuelve el foco al input; `Escape` hace lo mismo y también se puede borrar a mano.
  - La búsqueda se conserva en memoria al entrar en un detalle y volver a la home; no se
    guarda en la URL ni al recargar.
- Sin filtros por etiquetas, paginación ni búsqueda en URL.

### Vista de detalle

Ruta `#/gambito/<id>`. Si el `id` no existe, se muestra un mensaje breve con enlace a la
home.

Contenido, en este orden:

1. Enlace «← Todos los gambits».
2. Cabecera: nombre y estrella de favorito en la misma fila, etiqueta de bando,
   apertura, número de movimientos y `summary` (una o dos frases sobre la idea del
   gambit). Si `character === "especial"`, la aclaración correspondiente.
3. Visor: tablero grande + panel de la jugada actual.
   - El panel muestra la notación del movimiento actual (o «Posición inicial» en el paso 0)
     y debajo la nota solo si ese paso tiene una; si no tiene, no deja un hueco grande.
   - Controles «Anterior» y «Siguiente» con iconos y texto accesible; deshabilitados en los
     extremos.
   - Lista de jugadas en notación algebraica estándar, agrupada por jugadas completas
     (`1. e4 e5 2. Nf3 …`); cada movimiento es un botón que salta a su paso y marca el
     actual. En el paso 0 no hay ninguno activo.
4. Botón «Ver todas las posiciones» con `aria-expanded`. Al desplegarse muestra una
   rejilla con un tablero pequeño por paso (incluida la posición inicial), su etiqueta
   («Inicio», «1.e4», «1...e5», …) y, si existe, la nota. Pulsar una tarjeta salta el visor
   principal a ese paso y lo desplaza a la vista; la rejilla sigue abierta.
5. Sin reproducción automática.

Comportamiento:

- Al entrar en un gambit, el visor arranca en el paso 1 (tras el primer movimiento); se
  puede retroceder hasta «Posición inicial» (paso 0). La miniatura de la home usa el último
  paso.
- Teclado en la vista de detalle: `←` anterior, `→` siguiente, `Inicio` paso 0, `Fin` último
  paso. No se interceptan si hay modificadores (`Ctrl`, `Alt`, `Meta`) ni si el foco está en
  un campo de texto.
- Al cerrar o cambiar de gambit se restablece el paso y se colapsa la rejilla de posiciones.
- Al volver a la home con el botón del navegador se recupera la posición de scroll.
- En escritorio, visor y panel van en dos columnas (tablero a la izquierda); en móvil se
  apilan: tablero, controles, panel, lista de jugadas, botón y rejilla.
- `document.title` incluye el nombre del gambit; al cambiar de vista se mueve el foco al
  encabezado principal para lectores de pantalla.

### Tablero y piezas

- Tablero de 8×8 en HTML/CSS; sin `<canvas>` ni imágenes externas.
- Piezas: set SVG propio y minimalista de 6 símbolos (peón, torre, caballo, alfil, dama,
  rey) en `pieces.js` o sprite SVG en `index.html`, con variante clara y oscura. Se usan
  tanto en el tablero grande como en miniaturas y rejilla. Nada de glifos Unicode ni de
  fuentes de piezas externas.
- Orientación: el bando del gambit queda abajo (blancas abajo en los de blancas; negras
  abajo, con columnas de h a a, en los de negras). La vista de detalle indica «Vista desde
  las blancas/negras».
- Resaltado del último movimiento: casillas de origen y destino con un tinte ámbar
  translúcido y un borde interior; en el paso 0 no hay resaltado.
- Coordenadas tenues en el tablero grande; las miniaturas no las llevan.
- Cada tablero es un `figure` con etiqueta accesible que describe la posición y el último
  movimiento; las piezas van ocultas a lectores de pantalla para no leer 32 veces «pieza».

### Navegación y URLs

- Router por hash: `#/` (o sin hash) → home; `#/gambito/<id>` → detalle.
- Cargar directamente una URL de detalle o recargar funciona.
- Atrás/adelante del navegador cambian de vista; entrar en un detalle hace scroll arriba.
- Los pasos del visor no van en la URL: no hace falta compartir una jugada concreta.

### Estilo visual

- Dirección: cuaderno de ajedrez de club, editorial y cálido. Fondo papel crema, verde
  bosque profundo como color principal, ámbar para el resaltado de jugadas y acentos.
- Títulos con serif del sistema (Georgia / `Iowan Old Style` / serif genérica); texto de
  interfaz con sans del sistema; notación de jugadas en monoespaciada del sistema. Sin
  fuentes web.
- Tarjetas con borde fino, esquinas suaves y sombra discreta; transiciones cortas y
  desactivadas con `prefers-reduced-motion`.
- Un solo tema (claro). El tablero usa dos tonos que contrastan claramente con las piezas
  claras y oscuras.
- Los colores concretos y el espaciado los fija el builder en `style.css`; deben cumplir
  contraste AA en texto e interfaz.

### Contenido y tono

- Notas en español, breves (una o dos frases), solo en las jugadas que explican algo que
  no se ve a simple vista: el sacrificio, una defensa importante, el plan inmediato o el
  desenlace. Entre 1 y 4 notas por gambit; nunca una nota en cada movimiento.
- `summary`: una o dos frases con la idea del gambit, sin jerga innecesaria y sin
  valoraciones de motor.
- La apertura de cada línea sigue teoría estándar contrastada con al menos una referencia
  pública (por ejemplo, Lichess Opening Explorer, Wikipedia o Chess.com), dejando las
  referencias en el README. Después se añade una continuación didáctica de *happy path*
  hasta jaque mate del bando del gambit o ventaja material de al menos +3 con captura
  final; esas continuaciones son ejemplos ilustrativos, no teoría forzada. La legalidad y
  el cierre se validan con `python-chess`.
- No se inventan nombres ni variantes. Los nombres visibles de los gambits están en
  inglés; las aperturas, etiquetas, resúmenes y notas siguen en español.

### Verificación

- `scripts/verify_data.py` (sin pytest, solo `python-chess` y librería estándar):
  - 9 gambits, ids únicos y válidos, campos obligatorios y valores permitidos;
  - cada SAN es legal desde la posición inicial y `from`/`to` coinciden con la jugada;
  - `gambits.js` coincide con lo generado desde `data/gambits.json`;
  - notas solo en movimientos existentes, con longitud razonable;
  - número de movimientos entre 9 y 60, notas entre 1 y 4;
  - posición final: jaque mate dado por el bando del gambit o ventaja material de al
    menos +3 para ese bando terminando en captura.
- `tests/smoke.cjs` con Chromium headless (Playwright ya instalado en
  `01-game/node_modules`, ejecutado con el binario de Node de Windows):
  - la home pinta 8 fichas y cada una enlaza a su gambit;
  - el buscador filtra solo por nombre sin distinguir mayúsculas, una apertura no produce
    coincidencias, actualiza el contador, muestra aviso sin resultados, tiene un botón de
    limpiar visible solo con texto que vacía la búsqueda y enfoca el campo (también en
    móvil), se vacía con `Escape`, persiste al volver del detalle y no desborda;
  - las estrellas marcan/desmarcan favoritos en home y detalle sin navegar, persisten tras
    recarga y usan `gambits:favorites:v1`; datos corruptos o bloqueados no rompen la app;
  - «Solo favoritos» combina con la búsqueda, conserva el foco al ocultar tarjetas y muestra
    los estados vacíos exactos; el filtro se reinicia al recargar;
  - clic en una ficha abre el detalle en el paso 1;
  - siguiente/anterior, teclado (`←`, `→`, `Inicio`, `Fin`) y salto desde la lista cambian
    el paso, la notación, el resaltado y las notas;
  - «Ver todas las posiciones» despliega `1 + movimientos` tableros y saltar desde uno
    actualiza el visor;
  - enlace directo, recarga, hash inválido y atrás/adelante;
  - sin errores de consola.
- Capturas de home y detalle en escritorio (1280×900) y móvil (390×844) revisadas a ojo
  antes de dar por terminado.
- Prueba manual final abriendo `index.html` con doble clic en un navegador real.
- Los tests unitarios de Node cubren `normalizeSearch` y `filterGambits` (solo nombre,
  acentos, mayúsculas, varias palabras y límites); no hay tests unitarios de DOM ni de CSS:
  el smoke cubre el comportamiento y las capturas cubren lo visual.

### Decisiones dejadas al builder

- Paleta exacta, tipografía y medidas; dibujo concreto de las piezas SVG.
- Estructura interna de `app.js` y `style.css`, y si `pieces.js` es un fichero aparte o un
  sprite inline.
- Texto exacto de los resúmenes y notas (respetando las reglas de contenido).
- Redacción de la aclaración de Queen's Gambit y de los mensajes de estado vacío/error.
- Detalles de accesibilidad no especificados aquí (roles, `aria-live` para el panel de
  jugada, orden de tabulación).

### Pendiente para versiones siguientes

- Asignar `level` (principiante/intermedio) a cada gambit y decidir cuáles son los mejores
  para cada nivel; entonces se mostrará la etiqueta y, si aporta, un filtro.
- Más gambits o variantes (por ejemplo, líneas rechazadas) si el recopilatorio crece.
- Publicación online si se quiere compartir.
