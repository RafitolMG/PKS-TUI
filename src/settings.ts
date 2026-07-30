import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { LANGS, type Lang } from './i18n';

const DIR = join(
  process.env.XDG_CONFIG_HOME || join(homedir(), '.config'),
  'pks-tui',
);
const FILE = join(DIR, 'settings.json');

// Idioma preferido. Si no hay preferencia guardada, se parte del español (el
// idioma de origen de la app) salvo que el sistema sea explícitamente inglés.
function systemLang(): Lang {
  return (process.env.LANG ?? process.env.LC_ALL ?? '').toLowerCase().startsWith('en')
    ? 'en'
    : 'es';
}

export function loadLang(): Lang {
  try {
    const data = JSON.parse(readFileSync(FILE, 'utf8')) as { lang?: string };
    if (data.lang && LANGS.includes(data.lang as Lang)) {
      return data.lang as Lang;
    }
  } catch {
    // sin preferencia guardada
  }
  return systemLang();
}

export function saveLang(lang: Lang): void {
  try {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(FILE, JSON.stringify({ lang }));
  } catch {
    // no bloqueamos por no poder persistir
  }
}
