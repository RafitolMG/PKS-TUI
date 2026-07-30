# PKS-TUI

Una TUI (interfaz de terminal) para **Pokémon Showdown**, en TypeScript con
[Ink](https://github.com/vadimdemedes/ink) y el ecosistema
[`@pkmn`](https://github.com/pkmn).

Conecta al servidor oficial: buscar partida, retar/aceptar retos, y jugar con
un tablero (vida, velocidad, boosts, hazards, clima, equipos revelados…) y un
registro de batalla legible. La interfaz se adapta al tamaño del terminal.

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
de sala · **Ctrl+W** cerrar sala · **Ctrl+C** salir. En batalla, **Ctrl+T** para
el timer.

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
  index.tsx        # arranque: crea la conexión y monta la app de Ink
  config.ts        # configuración (servidor, usuario)
  net/
    connection.ts  # WebSocket + protocolo (sin UI); emite eventos
  ui/
    App.tsx        # interfaz Ink: estado de conexión + log de mensajes
```

Capas previstas al escalar a cliente completo (aún no creadas):
`protocol/` (parseo con `@pkmn/protocol`), `battle/` (estado con
`@pkmn/client`), `store/` (estado global), `data/` (Pokédex con `@pkmn/data`).

## Comandos

| Comando             | Qué hace                             |
| ------------------- | ------------------------------------ |
| `npm run dev`       | Arranca la TUI                       |
| `npm run watch`     | Arranca la TUI recargando al guardar |
| `npm run typecheck` | Comprueba tipos sin ejecutar (`tsc`) |

## Siguientes fases

3. Parsear el protocolo con `@pkmn/protocol` y enrutar por salas.
4. Entrar en una batalla (`gen9randombattle`) y pintar el estado con `@pkmn/client`.
5. Elegir movimientos con las flechas y enviar `/choose`.
6. Pulir (colores por tipo, barras de vida).
7. Conectar al servidor oficial con login real (`@pkmn/login`).
8. Escalar: menú, constructor de equipos, chat, ladder.

## Licencia

Publicado bajo **GPL-3.0-or-later** (ver [LICENSE](LICENSE)).

Proyecto fan sin ánimo de lucro. No está afiliado ni respaldado por Nintendo,
Game Freak ni The Pokémon Company. «Pokémon» y los nombres relacionados son
marcas de sus respectivos propietarios.
