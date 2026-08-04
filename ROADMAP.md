# Hoja de ruta de PKS-TUI

De **v0.2.0 «Combate Doble»** hacia una **v1.0 estable**. Las versiones llevan
nombre, igual que las ya publicadas. Cada una lista tareas con **criterio de
aceptación** (mismo estilo que la sección "Hecho" del [`TODO`](TODO)), los
módulos de `src/` que toca y cómo se cubre con la suite de pruebas.

## Cómo leer esto

- **Objetivo**: una frase.
- **Por qué ahora / qué desbloquea**: la dependencia con otras versiones.
- **Tareas**: cada viñeta es "hecho" cuando se cumple su criterio.
- **Arquitectura**: qué se toca o se crea en `src/`.
- **Riesgos y pruebas**: cómo se verifica (unit · integración · interfaz · e2e).

## Resumen y dependencias

| Versión | Nombre | Desbloquea | Depende de |
| ------- | ------ | ---------- | ---------- |
| **v0.3.0** | **«Equipos»** | Jugar OU y todo lo competitivo (no solo random) | — |
| **v0.4.0** | **«Sala y comunidad»** | PM, lista de usuarios, salas, notificaciones | — |
| **v0.5.0** | **«Espectador y repeticiones»** | Ver batallas ajenas y guardar/cargar replays | — |
| **v0.6.0** | **«Escalera»** | Ranking por formato y rating propio | v0.3 (equipos para ladderar) |
| **v0.7.0** | **«Robustez»** | Reconexión, rendirse, dobles avanzado, FFA | — |
| **v1.0.0** | **«Estable»** | Release firmada, docs completas, sin regresiones | todas |

**Orden recomendado**: v0.3 primero (es la que más abre el proyecto). Después,
elegir entre v0.4 (jugar en comunidad) y v0.5 (consumir contenido) según el
objetivo. v0.6 necesita equipos. v0.7 y v1.0 son de pulido y cierre.

---

## v0.3.0 «Equipos» ✅ (implementada)

> Objetivo: poder jugar cualquier formato con equipo propio, no solo los de
> equipo autogenerado (random).

Estado: **completada**. Módulo de equipos (`src/teams/`), cableado en
buscar/retar/aceptar, pantalla de gestión (`src/ui/TeamsScreen.tsx`) y
reordenar en team preview, con cobertura unit/interfaz/e2e (customgame con
team preview). Falta solo etiquetar la versión.

**Por qué ahora**: hoy toda partida envía `/utm null` (`src/ui/App.tsx:717`), así
que solo se juegan formatos *random*. Sin equipos, OU y el resto del metajuego
competitivo quedan fuera. Es el mayor desbloqueo del proyecto.

### Tareas

#### Importar y guardar equipos
- Se puede pegar un equipo en **formato de texto de Showdown** (el "export" que
  usa todo el mundo) y la app lo valida y lo guarda.
- El parseo y el empaquetado al formato que espera `/utm` se hacen con una
  librería del ecosistema (`@pkmn/sets`: `Teams.import` / `Teams.pack`), no a
  mano.
- Los equipos se guardan en `~/.config/pks-tui/teams.json` (junto a
  `settings.json`), con nombre, formato y fecha.
- Un equipo con especie/movimiento/objeto inválido para su formato se rechaza
  con un mensaje claro, no se guarda a medias.

#### Gestionar equipos (pantalla nueva)
- Desde el inicio se entra a **«Equipos»**: listar, ver, renombrar y borrar.
- Cada equipo muestra sus 6 Pokémon (especie, objeto, tera) al estilo del resto
  de la TUI, verificado a ancho real.
- Se puede **exportar** un equipo de vuelta a texto de Showdown (para pegarlo en
  el navegador o compartirlo).

#### Usar el equipo en partida
- Al **buscar** o **retar** en un formato que requiere equipo (`needsTeam`), la
  app pide **qué equipo** usar de los guardados para ese formato.
- Se envía `/utm <equipo empaquetado>` en vez de `/utm null`; los formatos
  random siguen mandando `/utm null` (sin regresión).
- Si no hay ningún equipo válido para el formato, la opción se ofrece deshabilitada
  con el motivo (igual que `detNeedTeam` hoy).

#### Reordenar en team preview (lead)
- En la fase de **team preview**, se puede **elegir el orden** de salida
  (quién es el lead) y confirmarlo con la elección `team ...` del protocolo
  (`/choose team 1234…`).
- El tablero ya distingue `teamPreview` (`src/battle/battle.ts:475`); falta la
  interacción de reordenar y el envío. Debe funcionar en singles y dobles.
- Este punto es también un **hueco de correctitud**: sin él, en formatos con team
  preview no se controla el lead.

### Arquitectura
- **Nuevo** `src/teams/` (o `src/battle/teams.ts`): importar/exportar/empaquetar
  y persistir en `~/.config`, reutilizando el patrón de `src/settings.ts`.
- **Nueva dependencia**: `@pkmn/sets` (parseo/empaquetado del formato Showdown).
- `src/ui/App.tsx`: nuevo estado y pantalla «Equipos»; el flujo de buscar/retar
  pregunta el equipo; sustituir el `/utm null` fijo por el empaquetado.
- `src/ui/` nuevo componente `TeamBuilder.tsx` (o `Teams.tsx`) para la gestión.
- `src/battle/battle.ts`: acción/estado para el orden de team preview; `src/i18n.ts`
  con las cadenas ES/EN nuevas.

### Riesgos y pruebas
- **Empaquetado incorrecto** → el servidor rechaza el equipo. Cubrir con un test
  de integración: texto Showdown → `pack` → comparar con el packed esperado.
- **Team preview**: extender el **e2e** (`tests/e2e.test.ts`) para jugar un
  formato con team preview y **elegir orden**, exigiendo cero elecciones
  inválidas frente al motor (como ya se hace con objetivos en dobles).
- **Render** de la pantalla de equipos: test con `ink-testing-library` al ancho
  real (52), verificando que no se recorta.

---

## v0.4.0 «Sala y comunidad» ✅ (implementada)

> Objetivo: usar la parte social de Showdown, no solo jugar.

Estado: **completada**. Mensajes privados como salas de conversación, lista de
usuarios por sala (con navegación para retar/MP), unirse a salas por nombre y
avisos con la campana del terminal (tu turno / reto / MP), configurables y
persistidos. Cubierto con tests unit, de render y de integración de la App.
Falta solo etiquetar la versión.

### Tareas
- **Mensajes privados (PM)**: recibir y enviar PM; cada conversación es una
  "sala" navegable con ←→ como las demás.
- **Lista de usuarios** por sala (`|users|` y `|join|`/`|leave|`), con contador y
  navegación para retar/PM a alguien de la lista.
- **Unirse a salas arbitrarias** por nombre además de las de `PKS_AUTOJOIN`.
- **Notificaciones**: campana del terminal (o parpadeo) en **tu turno**, **reto
  entrante** y **PM nuevo**; configurable (on/off) y persistida en `settings.json`.

### Arquitectura
- `src/protocol/message.ts`: enrutar `pm`, `users`, `join`, `leave`.
- `src/ui/App.tsx`: salas de PM y panel de usuarios; `src/ui/UserList.tsx` nuevo.
- `src/settings.ts`: preferencia de notificaciones.

### Riesgos y pruebas
- Unit del parseo de `|pm|`, `|users|`, `|join|`, `|leave|` en `protocol.test.ts`.
- Render del panel de usuarios a ancho real.

---

## v0.5.0 «Espectador y repeticiones»

> Objetivo: ver batallas de otros y guardar/revisar partidas.

**Por qué ahora**: alto valor y **bajo riesgo** — reutiliza el tablero y el
`LogFormatter` que ya existen.

### Tareas
- **Espectar**: unirse a una `battle-…` como observador; el tablero se muestra en
  modo solo-lectura (sin panel de acciones).
- **Batallas destacadas**: listar y entrar a batallas visibles del servidor.
- **Guardar replay**: al terminar, guardar el log de la batalla en
  `~/.config/pks-tui/replays/` (y/o `/savereplay`).
- **Cargar replay**: reproducir un replay guardado con el mismo tablero, con
  avance turno a turno.

### Arquitectura
- `src/battle/battle.ts`: modo espectador (sin `request` propio) — el `snapshot`
  ya deriva casi todo del `Battle`; falta el camino sin lado propio.
- `src/ui/BattleBoard.tsx`: ocultar acciones en modo lectura.
- `src/replays/` nuevo: guardar/cargar y reproducir logs.

### Riesgos y pruebas
- Integración: alimentar un log real de espectador al `Battle` y comprobar el
  `snapshot` sin `request`.
- Render del tablero en modo lectura.

---

## v0.6.0 «Escalera»

> Objetivo: cerrar el bucle competitivo con ranking y rating.

**Por qué ahora**: con equipos (v0.3) ya se puede ladderar; falta ver el
resultado agregado.

### Tareas
- **Rating propio** por formato (consulta al servidor), visible en el inicio.
- **Top de la escalera** por formato (tabla navegable).
- El **cambio de ELO** post-batalla que ya se muestra enlaza con el rating del
  formato correspondiente.

### Arquitectura
- `src/net/`: petición de ladder/rating (HTTP del servidor oficial o comando).
- `src/ui/`: pantalla de escalera; `src/i18n.ts` para las cadenas.

### Riesgos y pruebas
- Unit del parseo de la respuesta de ladder; render de la tabla a ancho real.

---

## v0.7.0 «Robustez»

> Objetivo: fiabilidad y casos límite antes del release estable.

### Tareas
- **Reconexión**: al caerse el WebSocket, reintentar con backoff y **reanudar** la
  batalla en curso sin perder estado.
- **Rendirse (forfeit)**: acción con confirmación (`/forfeit`) desde la batalla.
- **Errores visibles**: los `|error|`/rechazos del servidor se muestran en la UI,
  no solo se ignoran.
- **Dobles avanzado**: apuntar a un **aliado** con movimientos `normal` (hoy solo
  se ofrecen rivales), y soporte de **triples / multi / free-for-all**.

### Arquitectura
- `src/net/connection.ts`: lógica de reconexión y backoff.
- `src/battle/battle.ts`: objetivos aliados en `moveTargets`; tipos de partida
  extra en el `snapshot`.
- `src/ui/App.tsx`: acción de forfeit y superficie de errores.

### Riesgos y pruebas
- e2e extendido a FFA/triples exigiendo cero elecciones inválidas.
- Test de reconexión con un socket simulado que se cae y vuelve.

---

## v1.0.0 «Estable»

> Objetivo: primera versión estable, empaquetable desde tarball firmado.

### Tareas
- **Release etiquetada** `v1.0.0`; el PKGBUILD apunta al tarball estable, no a
  `HEAD`.
- **README y ROADMAP** al día con todo lo anterior; captura o asciinema del flujo
  completo.
- **Sin regresiones**: `npm run typecheck`, `npm run build` y `npm test` en verde
  en la matriz de CI.

---

## Mejoras de diseño / UX (transversales)

No son una versión; se reparten donde encajen.

- **Feature estrella — calculadora de daño inline**: al elegir movimiento, mostrar
  el rango de daño estimado contra el activo rival (p. ej. con `@smogon/calc`).
  Diferenciador enorme para una TUI competitiva; encaja con los datos que ya
  expone el tablero.
- **Primer arranque / onboarding**: mini pantalla con los controles antes del
  lobby (hoy solo `?`).
- **Accesibilidad**: respetar `NO_COLOR`, un tema *colorblind-safe*, y mantener la
  verificación de render a ancho real que ya usan los tests.
- **Barra de estado / breadcrumb** constante: sala activa, estado de conexión y
  rating, para no perder contexto.
- **Vista de detalle** de Pokémon/movimiento bajo demanda (el `desc` ya existe en
  `MoveView`; falta exponerlo en un panel).
- **Persistir preferencias**: formato favorito y último rival retado (hoy solo se
  guarda el idioma).

---

## Al final del roadmap (baja prioridad)

Ideas viables pero que van a la cola por su coste o poco retorno.

- **Editor de equipos dentro de la TUI**: hoy los equipos se **construyen en
  Showdown** (o cualquier editor que dé su formato de texto) y en PKS-TUI solo se
  importan/gestionan/exportan. Un editor de sets completo (elegir especie,
  movimientos, EVs, naturaleza, objeto, habilidad, con validación de learnsets y
  del formato) es mucho trabajo y además **construir equipos con el teclado en una
  terminal es incómodo**: el teambuilder web lo hace mejor. Se deja para el final.
  Si algún día se aborda, un primer paso barato serían retoques sobre un equipo ya
  importado (teratipo, objeto, naturaleza, quitar/reordenar Pokémon), que son
  listas cerradas y fáciles de validar; el editor de sets desde cero, después.
