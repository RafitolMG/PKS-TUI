// Una línea del protocolo tiene el formato |tipo|arg1|arg2|...
export interface ParsedMessage {
  type: string;
  body: string;
  raw: string;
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
