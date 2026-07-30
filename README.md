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

Controles: **↑↓** elegir · **Enter** aceptar · **Tab** escribir · **←→** cambiar
de sala · **Ctrl+W** cerrar sala · **Ctrl+C** salir · **?** ayuda. En batalla,
**Ctrl+T** activa el timer y **t/m/d** arman una mecánica antes de atacar.

## En la batalla

El tablero se divide en tres paneles: **rival**, **tú** y **acciones**. De cada
Pokémon activo ves sus tipos, objeto, habilidad y teratipo, la vida en
porcentaje, los estados y los boosts. La velocidad del rival se muestra como un
rango (calculado igual que en Showdown); la tuya, exacta.

Cada movimiento indica su efectividad contra el rival (**2×**, **½×**, **0×**…)
y cada cambio muestra la build del Pokémon. Puedes teralizar, megaevolucionar o
dinamaxizar con su tecla, y al terminar se ve el cambio de ELO. Pulsa **?** para
la leyenda de símbolos y colores.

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
    BattleBoard.tsx  # tablero de la batalla (rival, tú, acciones)
    Home.tsx         # pantalla de inicio: buscar, retar, sesión
    ChatLog.tsx      # registro de las salas de chat
    theme.tsx        # colores, símbolos y componentes comunes
```

## Comandos

| Comando             | Qué hace                             |
| ------------------- | ------------------------------------ |
| `npm run dev`       | Arranca la TUI                       |
| `npm run watch`     | Arranca la TUI recargando al guardar |
| `npm run dev:local` | Arranca apuntando a un servidor local|
| `npm run spar`      | Bot de sparring (rival en local)     |
| `npm run login-test`| Prueba el login sin la TUI           |
| `npm run typecheck` | Comprueba tipos sin ejecutar (`tsc`) |

## Licencia

Publicado bajo **GPL-3.0-or-later** (ver [LICENSE](LICENSE)).

Proyecto fan sin ánimo de lucro. No está afiliado ni respaldado por Nintendo,
Game Freak ni The Pokémon Company. «Pokémon» y los nombres relacionados son
marcas de sus respectivos propietarios.
