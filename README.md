# PKS-TUI

Una TUI (interfaz de terminal) para **Pokémon Showdown**, en TypeScript con
[Ink](https://github.com/vadimdemedes/ink) y el ecosistema
[`@pkmn`](https://github.com/pkmn).

Conecta al servidor oficial: buscar partida, retar y aceptar retos, chatear y
jugar con un tablero completo y un registro legible de la batalla. La interfaz
se organiza en paneles y se adapta al tamaño del terminal.

## Requisitos

- **Node.js ≥ 20** (`node -v`).

## Instalación

```bash
npm install
```

## Ejecutar

```bash
npm run dev
```

Por defecto se conecta al **servidor oficial** (`wss://sim3.psim.us`). Entras
como invitado; desde la pantalla de inicio puedes **Iniciar sesión** con tu
cuenta (usuario + contraseña). La sesión se guarda en
`~/.config/pks-tui/session.json`, se renueva sola al reabrir, y puedes **Cerrar
sesión** desde la misma pantalla.

## Instalar como comando (`pks-tui`)

Para poder escribir `pks-tui` en cualquier terminal (como `alacritty` o
cualquier otro programa del sistema) hay que compilar la TUI a un ejecutable y
ponerlo en el `PATH`.

```bash
npm install     # dependencias (compila el bundle vía `prepare`)
npm run build   # genera dist/pks-tui.mjs (bundle con shebang de Node)
```

- **Solo para tu usuario** (sin `sudo`), enlazando el proyecto:

  ```bash
  npm link        # crea el comando `pks-tui` apuntando a este repo
  pks-tui         # ¡ya arranca desde cualquier sitio!
  npm unlink -g pks-tui   # para quitarlo
  ```

- **Todo el sistema, Arch Linux (AUR/pacman):** hay un
  [`PKGBUILD`](packaging/PKGBUILD) listo. Compila e instala con:

  ```bash
  cd packaging
  makepkg -si     # compila el bundle e instala el comando en /usr/bin/pks-tui
  ```

  El paquete deja el bundle y sus dependencias en `/usr/lib/pks-tui` y un
  lanzador en `/usr/bin/pks-tui`. Para desinstalar: `sudo pacman -R pks-tui-git`.

El ejecutable corre con **Node** a secas (sin `tsx`): `npm run build` empaqueta
todo el código fuente en un único `dist/pks-tui.mjs` y deja las dependencias
(`ink`, `react`, `@pkmn/*`…) en `node_modules`.

Controles: **↑↓** elegir · **Enter** aceptar · **Tab** escribir · **←→** cambiar
de sala · **Ctrl+W** cerrar sala · **Ctrl+C** salir · **?** ayuda. En batalla,
**Ctrl+T** activa el timer y **t/m/d** arman una mecánica antes de atacar.

## En la batalla

El tablero se divide en tres paneles: **rival**, **tú** y **acciones**. De cada
Pokémon activo ves sus tipos, objeto, habilidad y teratipo, la vida en
porcentaje, los estados y los boosts. La velocidad del rival se muestra como un
rango (calculado igual que en Showdown); la tuya, exacta.

Cada movimiento indica su efectividad contra el rival (**2×**, **½×**, **0×**…)
y cada cambio muestra la build del Pokémon. De cada especie se ven además sus
**stats base** (los de wikidex: PS/At/Def/AtEsp/DefEsp/Vel). Puedes teralizar,
megaevolucionar o dinamaxizar con su tecla, y al terminar se ve el cambio de
ELO. Pulsa **?** para la leyenda de símbolos y colores.

Al elegir una jugada **no se envía de inmediato**: primero la ves ("Vas a usar:
…") y **Enter** la confirma, o **Esc** la cambia. Una vez enviada, el tablero
muestra que espera al rival.

En **dobles** el tablero muestra los dos Pokémon activos por bando (①②) y la
acción se elige hueco a hueco: para cada activo eliges movimiento o cambio, y si
el movimiento apunta a uno solo, un submenú te deja escoger objetivo (con su
efectividad). El resumen muestra lo elegido en cada hueco por su nombre; **Esc**
retrocede al hueco anterior para cambiarlo, y al final una pantalla te deja
**revisar y confirmar** antes de enviar los dos movimientos juntos.

### Probar el login sin la TUI

```bash
PS_USERNAME=usuario PS_PASSWORD=contraseña npm run login-test
```

### Desarrollo con un servidor local

Con `--no-security` te saltas el login (invitado):

```bash
git clone https://github.com/smogon/pokemon-showdown
cd pokemon-showdown && npm install
./pokemon-showdown start --no-security
```

Y en el proyecto, apuntando al local:

```bash
npm run dev:local   # = PKS_SERVER_URL=ws://localhost:8000/showdown/websocket
npm run spar        # bot de sparring para tener rival (local)
```

### Variables de entorno

| Variable         | Por defecto                             | Para qué                     |
| ---------------- | --------------------------------------- | ---------------------------- |
| `PKS_SERVER_URL` | `wss://sim3.psim.us/showdown/websocket` | A qué servidor conectar      |
| `PKS_USERNAME`   | `PKS<aleatorio>`                        | Nombre de invitado           |
| `PKS_PASSWORD`   | —                                       | Login automático al arrancar |
| `PKS_AUTOJOIN`   | `lobby`                                 | Salas a las que unirse       |

## Estructura

```
src/
  index.tsx          # arranque: crea la conexión y monta la app de Ink
  config.ts          # servidor, usuario y variables de entorno
  net/
    connection.ts    # WebSocket + autenticación; emite eventos de línea/estado
    login.ts         # login y renovación contra el servidor oficial (@pkmn/login)
    session.ts       # guarda y renueva la sesión en ~/.config/pks-tui
  protocol/
    message.ts       # parseo de líneas del protocolo y enrutado por sala
    formats.ts       # lista de formatos para la pantalla de inicio
  battle/
    battle.ts        # estado de la batalla con @pkmn/client + vista para la UI
  ui/
    App.tsx          # layout, navegación, entrada de texto y salas
    BattleBoard.tsx  # tablero de la batalla (rival, tú, acciones); singles y dobles
    Home.tsx         # pantalla de inicio: buscar, retar, sesión
    ChatLog.tsx      # registro de las salas de chat
    theme.tsx        # colores, símbolos y componentes comunes
scripts/
  build.mjs          # empaqueta el ejecutable dist/pks-tui.mjs (esbuild)
packaging/
  PKGBUILD           # paquete AUR/pacman (comando pks-tui en /usr/bin)
```

## Comandos

| Comando             | Qué hace                                     |
| ------------------- | -------------------------------------------- |
| `npm run dev`       | Arranca la TUI (desarrollo, con `tsx`)       |
| `npm run watch`     | Arranca la TUI recargando al guardar         |
| `npm run dev:local` | Arranca apuntando a un servidor local        |
| `npm run build`     | Empaqueta el ejecutable `dist/pks-tui.mjs`   |
| `npm start`         | Ejecuta el bundle ya compilado (con `node`)  |
| `npm run spar`      | Bot de sparring (rival en local)             |
| `npm run login-test`| Prueba el login sin la TUI                   |
| `npm run typecheck` | Comprueba tipos sin ejecutar (`tsc`)         |
| `npm test`          | Suite de pruebas (unit, integración, render, e2e) |
| `npm run test:e2e`  | Solo el e2e contra el motor de simulación    |

## Pruebas

```bash
npm test
```

La suite (con [vitest](https://vitest.dev)) cubre cuatro niveles:

- **Unitarias** del protocolo (`tests/protocol.test.ts`): parseo de líneas,
  enrutado por sala, formatos, `stripHtml`, `parseRequest`.
- **Integración** (`tests/battle.test.ts`): alimenta líneas reales del protocolo
  al `Battle` de `@pkmn/client` y comprueba que `snapshot` produce la vista de
  dobles correcta (dos activos, stats base del dex, mecánicas) y que las
  acciones/objetivos son coherentes.
- **Interfaz** (`tests/board.test.tsx`): renderiza `BattleBoard` con
  `ink-testing-library` al ancho real (52) y verifica el contenido y que no se
  recortan datos, en singles, dobles y submenú de objetivo.
- **E2E** (`tests/e2e.test.ts`): con el motor de `@pkmn/sim` juega batallas
  **reales** de dobles y singles donde el bando propio se decide con la misma
  tubería que la TUI. Que la partida termine **sin una sola elección inválida**
  demuestra que los `/choose` (objetivos ±1/±2, cambios y el formato combinado)
  son correctos frente al motor.

## Licencia

Publicado bajo **GPL-3.0-or-later** (ver [LICENSE](LICENSE)).

Proyecto fan sin ánimo de lucro. No está afiliado ni respaldado por Nintendo,
Game Freak ni The Pokémon Company. «Pokémon» y los nombres relacionados son
marcas de sus respectivos propietarios.
