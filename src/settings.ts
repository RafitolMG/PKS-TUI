import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { LANGS, type Lang } from './i18n';

function file(): string {
  const dir = join(
    process.env.XDG_CONFIG_HOME || join(homedir(), '.config'),
    'pks-tui',
  );
  return join(dir, 'settings.json');
}

interface Settings {
  lang?: string;
  notify?: boolean;
}

function load(): Settings {
  try {
    return JSON.parse(readFileSync(file(), 'utf8')) as Settings;
  } catch {
    return {};
  }
}

// Guarda mezclando con lo ya persistido, para no pisar otras preferencias.
function save(patch: Settings): void {
  try {
    const f = file();
    mkdirSync(join(f, '..'), { recursive: true });
    writeFileSync(f, JSON.stringify({ ...load(), ...patch }));
  } catch {
    // no bloqueamos por no poder persistir
  }
}

// Idioma preferido. Si no hay preferencia guardada, se parte del español (el
// idioma de origen de la app) salvo que el sistema sea explícitamente inglés.
function systemLang(): Lang {
  return (process.env.LANG ?? process.env.LC_ALL ?? '').toLowerCase().startsWith('en')
    ? 'en'
    : 'es';
}

export function loadLang(): Lang {
  const lang = load().lang;
  return lang && LANGS.includes(lang as Lang) ? (lang as Lang) : systemLang();
}

export function saveLang(lang: Lang): void {
  save({ lang });
}

// Avisos con la campana del terminal. Activados por defecto.
export function loadNotify(): boolean {
  return load().notify ?? true;
}

export function saveNotify(notify: boolean): void {
  save({ notify });
}
