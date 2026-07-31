// Colorea (y en español traduce) las líneas del registro que produce @pkmn/view:
// supereficaz, crítico, debilitado, estados, clima… En inglés conserva el texto
// original. Lo que no reconocemos se muestra tal cual, sin color.

import type { Lang } from '../i18n';

export interface StyledLine {
  text: string;
  color?: string;
  bold?: boolean;
  dim?: boolean;
}

// "The opposing Garchomp" -> "Garchomp rival"; el resto se deja igual.
function subj(s: string): string {
  const m = /^[Tt]he opposing (.+)$/.exec(s);
  return m ? `${m[1]} rival` : s;
}

const STAT: Record<string, string> = {
  Attack: 'el Ataque',
  Defense: 'la Defensa',
  'Sp. Atk': 'el At. Esp.',
  'Sp. Def': 'la Def. Esp.',
  Speed: 'la Velocidad',
  accuracy: 'la Precisión',
  evasiveness: 'la Evasión',
  Special: 'el Especial',
  stats: 'las estadísticas',
};

const ROSE: Record<string, string> = {
  rose: 'subió',
  'rose sharply': 'subió mucho',
  'rose drastically': 'subió muchísimo',
  fell: 'bajó',
  'fell harshly': 'bajó mucho',
  'fell severely': 'bajó muchísimo',
};

type Rule = { re: RegExp; fmt: (m: RegExpExecArray) => StyledLine };

const RULES: Rule[] = [
  // --- Efectividad y críticos ---
  {
    re: /^It's super effective(?: on (.+))?!$/,
    fmt: (m) => ({
      text: m[1] ? `¡Supereficaz contra ${subj(m[1])}!` : '¡Supereficaz!',
      color: 'green',
      bold: true,
    }),
  },
  {
    re: /^It's extremely effective(?: on (.+))?!$/,
    fmt: (m) => ({
      text: m[1] ? `¡Extremadamente eficaz contra ${subj(m[1])}!` : '¡Extremadamente eficaz!',
      color: 'green',
      bold: true,
    }),
  },
  {
    re: /^It's not very effective(?: on (.+))?[.]{1,3}$/,
    fmt: (m) => ({
      text: m[1] ? `Poco eficaz contra ${subj(m[1])}…` : 'Poco eficaz…',
      dim: true,
    }),
  },
  {
    re: /^It's mostly ineffective(?: on (.+))?[.]{1,3}$/,
    fmt: (m) => ({
      text: m[1] ? `Casi nada eficaz contra ${subj(m[1])}…` : 'Casi nada eficaz…',
      dim: true,
    }),
  },
  {
    re: /^A critical hit(?: on (.+))?!$/,
    fmt: (m) => ({
      text: m[1] ? `¡Golpe crítico a ${subj(m[1])}!` : '¡Golpe crítico!',
      color: 'redBright',
      bold: true,
    }),
  },
  { re: /^It doesn't affect (.+)\.\.\.$/, fmt: (m) => ({ text: `No afecta a ${subj(m[1])}…`, dim: true }) },
  { re: /^It had no effect!$/, fmt: () => ({ text: 'No tuvo efecto.', dim: true }) },
  { re: /^(.+) is unaffected!$/, fmt: (m) => ({ text: `A ${subj(m[1])} no le afecta.`, dim: true }) },
  { re: /^It's a one-hit KO!$/, fmt: () => ({ text: '¡KO de un solo golpe!', color: 'redBright', bold: true }) },

  // --- Fallos ---
  { re: /^(.+) avoided the attack!$/, fmt: (m) => ({ text: `¡${subj(m[1])} evitó el ataque!`, dim: true }) },
  { re: /^(.+)'s attack missed!$/, fmt: (m) => ({ text: `¡El ataque de ${subj(m[1])} falló!`, dim: true }) },
  { re: /^But it failed!$/, fmt: () => ({ text: '¡Pero falló!', dim: true }) },
  { re: /^But there was no target\.\.\.$/, fmt: () => ({ text: 'Pero no había objetivo…', dim: true }) },

  // --- Debilitados ---
  { re: /^(.+) fainted!$/, fmt: (m) => ({ text: `¡${subj(m[1])} se debilitó!`, color: 'red', bold: true }) },

  // --- Daño y curación ---
  {
    re: /^\((.+) lost (\d+% (?:of its health|HP))!\)$/,
    fmt: (m) => ({ text: `${subj(m[1])} perdió ${m[2].replace(/ of its health| HP/, '')} de vida.`, color: 'red' }),
  },
  { re: /^\((.+) was hurt!\)$/, fmt: (m) => ({ text: `${subj(m[1])} recibió daño.`, color: 'red' }) },
  { re: /^(.+) had its HP restored\.$/, fmt: (m) => ({ text: `${subj(m[1])} recuperó PS.`, color: 'green' }) },

  // --- Cambios de estadística ---
  {
    re: /^(.+)'s (.+) (rose sharply|rose drastically|rose|fell harshly|fell severely|fell)!$/,
    fmt: (m) => ({
      text: `A ${subj(m[1])} le ${ROSE[m[3]] ?? m[3]} ${STAT[m[2]] ?? m[2]}.`,
      color: m[3].startsWith('rose') ? 'green' : 'yellow',
    }),
  },
  {
    re: /^(.+)'s (.+) won't go any (higher|lower)!$/,
    fmt: (m) => ({ text: `A ${subj(m[1])} no le puede ${m[3] === 'higher' ? 'subir' : 'bajar'} más ${STAT[m[2]] ?? m[2]}.`, dim: true }),
  },

  // --- Estados alterados ---
  { re: /^(.+) is paralyzed! It (?:may be unable to move|can't move)!$/, fmt: (m) => ({ text: `${subj(m[1])} está paralizado.`, color: 'yellow' }) },
  { re: /^(.+) was paralyzed!.*$/, fmt: (m) => ({ text: `¡${subj(m[1])} fue paralizado!`, color: 'yellow' }) },
  { re: /^(.+) was burned!$/, fmt: (m) => ({ text: `¡${subj(m[1])} sufre quemaduras!`, color: 'red' }) },
  { re: /^(.+) was hurt by its burn!$/, fmt: (m) => ({ text: `${subj(m[1])} se resiente de su quemadura.`, color: 'red' }) },
  { re: /^(.+) was frozen solid!$/, fmt: (m) => ({ text: `¡${subj(m[1])} se congeló!`, color: 'cyan' }) },
  { re: /^(.+) is frozen solid!$/, fmt: (m) => ({ text: `${subj(m[1])} está congelado.`, color: 'cyan' }) },
  { re: /^(.+) thawed out!$/, fmt: (m) => ({ text: `${subj(m[1])} se descongeló.`, color: 'cyan' }) },
  { re: /^(.+) fell asleep!$/, fmt: (m) => ({ text: `${subj(m[1])} se durmió.`, color: 'blue' }) },
  { re: /^(.+) is fast asleep\.$/, fmt: (m) => ({ text: `${subj(m[1])} sigue dormido.`, color: 'blue' }) },
  { re: /^(.+) woke up!$/, fmt: (m) => ({ text: `¡${subj(m[1])} se despertó!`, color: 'blue' }) },
  { re: /^(.+) was poisoned!$/, fmt: (m) => ({ text: `¡${subj(m[1])} fue envenenado!`, color: 'magenta' }) },
  { re: /^(.+) was badly poisoned!$/, fmt: (m) => ({ text: `¡${subj(m[1])} fue gravemente envenenado!`, color: 'magenta' }) },
  { re: /^(.+) is hurt by poison!$/, fmt: (m) => ({ text: `${subj(m[1])} se resiente del veneno.`, color: 'magenta' }) },
  { re: /^(.+) became confused!$/, fmt: (m) => ({ text: `¡${subj(m[1])} se confundió!`, color: 'yellow' }) },
  { re: /^(.+) is confused!$/, fmt: (m) => ({ text: `${subj(m[1])} está confuso.`, color: 'yellow' }) },
  { re: /^(.+) hurt itself in its confusion!$/, fmt: (m) => ({ text: `${subj(m[1])} se hirió por la confusión.`, color: 'red' }) },
  { re: /^(.+) flinched and couldn't move!$/, fmt: (m) => ({ text: `${subj(m[1])} se amedrentó y no pudo moverse.`, dim: true }) },

  // --- Clima ---
  { re: /^The sunlight turned harsh!$/, fmt: () => ({ text: '¡El sol brilla con fuerza!', color: 'yellow' }) },
  { re: /^It started to rain!$/, fmt: () => ({ text: '¡Empezó a llover!', color: 'blue' }) },
  { re: /^A sandstorm kicked up!$/, fmt: () => ({ text: '¡Se desató una tormenta de arena!', color: 'yellow' }) },
  { re: /^It started to snow!$/, fmt: () => ({ text: '¡Empezó a nevar!', color: 'cyan' }) },
  { re: /^It began to hail!$/, fmt: () => ({ text: '¡Empezó a granizar!', color: 'cyan' }) },

  // --- Acciones ---
  { re: /^Battle started between (.+) and (.+)!$/, fmt: (m) => ({ text: `Comienza el combate: ${m[1]} vs ${m[2]}.`, dim: true }) },
  { re: /^== Turn (\d+) ==$/, fmt: (m) => ({ text: `══ Turno ${m[1]} ══`, color: 'cyan', bold: true }) },
  { re: /^Go! (.+)!$/, fmt: (m) => ({ text: `¡Adelante, ${m[1]}!`, color: 'cyan' }) },
  { re: /^(.+) sent out (.+)!$/, fmt: (m) => ({ text: `${m[1]} saca a ${m[2]}.`, color: 'red' }) },
  { re: /^(.+) used (.+)!$/, fmt: (m) => ({ text: `${subj(m[1])} usó ${m[2]}.` }) },
];

export function styleLogLine(raw: string, lang: Lang): StyledLine {
  for (const r of RULES) {
    const m = r.re.exec(raw);
    if (m) {
      const styled = r.fmt(m);
      // En inglés conservamos el texto original, pero con el mismo color.
      return lang === 'es' ? styled : { ...styled, text: raw };
    }
  }
  return { text: raw };
}
