# PKS-TUI

Una TUI (interfaz de terminal) para **Pokémon Showdown**, escrita en TypeScript
con [Ink](https://github.com/vadimdemedes/ink) y el ecosistema
[`@pkmn`](https://github.com/pkmn).

> Estado actual: **Fases 1–2**. El esqueleto arranca, se conecta a un servidor
> de Showdown por WebSocket y muestra en pantalla los mensajes que llegan.

## Requisitos

- **Node.js ≥ 20** (compruébalo con `node -v`).
- Un servidor de Pokémon Showdown al que conectarse (ver más abajo).

## Instalación

```bash
npm install
```

## Arrancar un servidor de Showdown en local (recomendado para desarrollar)

Con `--no-security` te saltas todo el login: te conectas como invitado sin
cuentas ni contraseñas.

```bash
git clone https://github.com/smogon/pokemon-showdown
cd pokemon-showdown
npm install
./pokemon-showdown start --no-security
```

Por defecto queda escuchando en `ws://localhost:8000/showdown/websocket`, que es
justo a donde apunta esta app.

## Ejecutar la TUI

En otra terminal, dentro de este proyecto:

```bash
npm run dev
```

Deberías ver la cabecera pasar a **● conectado** y el panel llenarse con los
mensajes del servidor. Pulsa **`q`** para salir.

### Configuración (variables de entorno)

| Variable         | Por defecto                              | Para qué                 |
| ---------------- | ---------------------------------------- | ------------------------ |
| `PKS_SERVER_URL` | `ws://localhost:8000/showdown/websocket` | A qué servidor conectar  |
| `PKS_USERNAME`   | `PKS<aleatorio>`                         | Nombre de usuario (/trn) |

```bash
PKS_USERNAME=Rafa npm run dev
```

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
