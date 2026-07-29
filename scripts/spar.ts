// Bot de sparring para desarrollo: se conecta al servidor, busca partida y
// juega solo (elige la jugada por defecto). Sirve para probar batallas sin
// necesitar un segundo jugador humano.
//
//   npm run spar                 (gen9randombattle por defecto)
//   npm run spar gen9ou
import { ShowdownConnection } from '../src/net/connection';
import { parseLine } from '../src/protocol/message';

const URL =
  process.env.PKS_SERVER_URL ?? 'ws://localhost:8000/showdown/websocket';
const FORMAT = process.argv[2] ?? 'gen9randombattle';

const conn = new ShowdownConnection({
  url: URL,
  username: 'Sparring' + Math.floor(Math.random() * 1000),
  autojoin: [],
});

let searching = false;

function search() {
  searching = true;
  conn.send(`/search ${FORMAT}`, '');
  console.log(`buscando ${FORMAT}…`);
}

conn.on('status', (s: string) => console.log('[estado]', s));

conn.on('line', (line: string, room: string) => {
  const msg = parseLine(line);

  if (msg.type === 'updateuser' && line.split('|')[3] === '1' && !searching) {
    search();
  }

  if (!room.startsWith('battle-')) return;

  if (msg.type === 'request' && !/"wait":true/.test(msg.body)) {
    conn.send('/choose default', room);
  }

  if (msg.type === 'win' || msg.type === 'tie') {
    console.log('[fin]', msg.body);
    conn.send('/leave', room);
    searching = false;
    setTimeout(search, 1500);
  }
});

conn.connect();
console.log('sparring bot →', URL);
