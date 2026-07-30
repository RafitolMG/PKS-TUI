import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export interface Session {
  username: string;
  sid: string;
}

const DIR = join(
  process.env.XDG_CONFIG_HOME || join(homedir(), '.config'),
  'pks-tui',
);
const FILE = join(DIR, 'session.json');

export function loadSession(): Session | undefined {
  try {
    const data = JSON.parse(readFileSync(FILE, 'utf8')) as Partial<Session>;
    if (typeof data.username === 'string' && typeof data.sid === 'string') {
      return { username: data.username, sid: data.sid };
    }
  } catch {
    // no hay sesión guardada
  }
  return undefined;
}

export function saveSession(session: Session): void {
  try {
    mkdirSync(DIR, { recursive: true });
    // 0600: solo el propietario puede leer el token de sesión
    writeFileSync(FILE, JSON.stringify(session), { mode: 0o600 });
  } catch {
    // no bloqueamos por no poder persistir
  }
}

export function clearSession(): void {
  try {
    rmSync(FILE, { force: true });
  } catch {
    // ignore
  }
}
