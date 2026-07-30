// Prueba de login contra el servidor oficial de Pokémon Showdown.
// Uso (en TU terminal, para no compartir la contraseña):
//   PS_USERNAME=tu_usuario PS_PASSWORD=tu_contraseña npm run login-test
import { ShowdownConnection } from '../src/net/connection';

const username = process.env.PS_USERNAME;
const password = process.env.PS_PASSWORD;
const url = process.env.PS_SERVER_URL ?? 'wss://sim3.psim.us/showdown/websocket';

function id(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

if (!username || !password) {
  console.error('Falta PS_USERNAME y/o PS_PASSWORD en el entorno.');
  console.error('Uso: PS_USERNAME=usuario PS_PASSWORD=pass npm run login-test');
  process.exit(1);
}

console.log(`Conectando a ${url} como ${username}…`);
const conn = new ShowdownConnection({ url, username, password, autojoin: [] });

conn.on('status', (s: string) => console.log('estado:', s));
conn.on('error', (e: Error) => console.log('✕ error:', e.message));
conn.on('line', (line: string) => {
  if (line.startsWith('|updateuser|')) {
    const parts = line.split('|');
    const name = (parts[2] ?? '').trim();
    if (parts[3] === '1' && id(name) === id(username)) {
      console.log(`✓ LOGIN CORRECTO como ${name}`);
      conn.close();
      process.exit(0);
    }
  }
  if (line.startsWith('|popup|')) console.log('popup:', line.slice(8, 200));
});

conn.connect();
setTimeout(() => {
  console.log('✕ Timeout: no se confirmó el login en 15s');
  conn.close();
  process.exit(1);
}, 15000);
