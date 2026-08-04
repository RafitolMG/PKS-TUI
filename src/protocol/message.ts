import { toID } from './formats';

// Una línea del protocolo tiene el formato |tipo|arg1|arg2|...
export interface ParsedMessage {
  type: string;
  body: string;
  raw: string;
}

// Quita el prefijo de rango (` `, `+`, `%`, `@`, `#`, `&`, `~`, `☆`, `★`) del
// nombre de un usuario.
export function stripRank(name: string): string {
  return name.replace(/^[☆★+%@#&~ ]+/, '');
}

// |pm|EMISOR|DESTINATARIO|mensaje (los nombres traen el rango como prefijo).
export function parsePm(body: string): { from: string; to: string; text: string } {
  const p = body.split('|');
  return { from: p[0] ?? '', to: p[1] ?? '', text: p.slice(2).join('|') };
}

// La sala de una conversación privada: su id se basa en el otro interlocutor
// (el que no soy yo), para que ida y vuelta caigan en la misma sala.
export function pmRoom(body: string, myName: string): { id: string; name: string } {
  const { from, to } = parsePm(body);
  const partner = toID(from) === toID(myName) ? to : from;
  return { id: `pm-${toID(partner)}`, name: stripRank(partner) };
}

export function parseLine(line: string): ParsedMessage {
  if (!line.startsWith('|')) {
    return { type: '', body: line, raw: line };
  }
  const parts = line.slice(1).split('|');
  const type = parts[0] ?? '';
  const body = parts.slice(1).join('|');
  return { type, body, raw: line };
}

const COLORS: Record<string, string> = {
  // chat / usuarios
  c: 'cyan',
  'c:': 'cyan',
  chat: 'cyan',
  pm: 'magenta',
  j: 'green',
  l: 'gray',
  n: 'gray',
  // batalla (mayor)
  move: 'yellow',
  switch: 'blue',
  drag: 'blue',
  faint: 'red',
  turn: 'whiteBright',
  win: 'greenBright',
  tie: 'gray',
  // batalla (menor)
  '-damage': 'red',
  '-heal': 'green',
  '-status': 'magenta',
  '-crit': 'yellowBright',
  '-supereffective': 'yellowBright',
  // errores
  error: 'red',
};

export function colorFor(type: string): string {
  return COLORS[type] ?? 'gray';
}

// La lobby es la sala por defecto: sus mensajes llegan sin prefijo '>sala',
// igual que los globales, así que hay que distinguirlos por el tipo.
const GLOBAL_TYPES = new Set([
  'popup',
  'pm',
  'usercount',
  'nametaken',
  'challstr',
  'updateuser',
  'formats',
  'updatesearch',
  'updategames',
  'updatechallenges',
  'queryresponse',
  'customgroups',
  'error',
]);

export function routeOf(type: string, room: string): string {
  if (room) return room;
  if (GLOBAL_TYPES.has(type)) return 'global';
  return 'lobby';
}
