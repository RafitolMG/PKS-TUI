import { Battle, type Pokemon } from '@pkmn/client';
import { Generations } from '@pkmn/data';
import { Dex } from '@pkmn/dex';
import { LogFormatter } from '@pkmn/view';
import { t, type Lang } from '../i18n';

const gens = new Generations(Dex);
const gen9 = gens.get(9);

export function createBattle(): Battle {
  return new Battle(gens);
}

export interface MonView {
  name: string;
  level: number;
  hp: number;
  maxhp: number;
  status?: string;
  fainted: boolean;
  speed?: number;
  speedRange?: { min: number; max: number };
  boosts?: string;
  tera?: string;
  item?: string;
  ability?: string;
  types: string[];
}

export interface MoveView {
  name: string;
  pp: number;
  maxpp: number;
  disabled: boolean;
  // Multiplicador de efectividad de tipo contra el rival (0, 0.25, 0.5, 1, 2, 4).
  effect?: number;
  type?: string;
  category?: string; // Físico | Especial | Estado
  power?: number; // potencia base; ausente si es de estado o variable
  accuracy?: number; // precisión; ausente = infalible
  priority?: number;
  desc?: string;
}

export interface TeamMon {
  index: number;
  name: string;
  hp: number;
  maxhp: number;
  status?: string;
  fainted: boolean;
  active: boolean;
  speed?: number;
  moves: string[];
  item?: string;
  ability?: string;
  tera?: string;
  types: string[];
}

export interface RevealedMon {
  name: string;
  fainted: boolean;
  // Solo mi equipo: true si el rival ya ha visto a este Pokémon.
  seen?: boolean;
}

interface SideView {
  name: string;
  active?: MonView;
  conditions: string[];
  revealed: RevealedMon[];
  unknown: number;
  rating?: string;
}

// Mecánica de batalla que puedo activar este turno (tera/mega/dynamax…).
export interface Gimmick {
  key: string; // tecla para armarla
  keyword: string; // sufijo para "/choose move N <keyword>"
  label: string;
}

export interface BattleView {
  turn: number;
  me: SideView;
  foe: SideView;
  field: { weather?: string; terrain?: string; rooms: string[] };
  moves: MoveView[];
  team: TeamMon[];
  waiting: boolean;
  forceSwitch: boolean;
  canSwitch: boolean;
  teamPreview: boolean;
  singles: boolean;
  gimmicks: Gimmick[];
  rated: boolean;
}

interface RequestPokemon {
  ident?: string;
  details?: string;
  condition?: string;
  active?: boolean;
  stats?: { atk: number; def: number; spa: number; spd: number; spe: number };
  moves?: string[];
  item?: string;
  ability?: string;
  baseAbility?: string;
  teraType?: string;
}

interface RequestLike {
  wait?: boolean;
  teamPreview?: boolean;
  forceSwitch?: unknown;
  active?: Array<{
    trapped?: boolean;
    maybeTrapped?: boolean;
    moves?: Array<{ move: string; pp?: number; maxpp?: number; disabled?: boolean }>;
    canTerastallize?: string;
    canMegaEvo?: boolean;
    canDynamax?: boolean;
    canUltraBurst?: boolean;
  }>;
  side?: { id?: string; pokemon?: RequestPokemon[] };
}

export function parseRequest(json: string): RequestLike | undefined {
  if (!json) return undefined;
  try {
    return JSON.parse(json) as RequestLike;
  } catch {
    return undefined;
  }
}

const BOOST_LABEL: Record<Lang, Record<string, string>> = {
  es: { atk: 'At', def: 'Def', spa: 'AtEsp', spd: 'DefEsp', spe: 'Vel', accuracy: 'Prec', evasion: 'Evas' },
  en: { atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe', accuracy: 'Acc', evasion: 'Eva' },
};

const STAT_ORDER = ['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion'];

const CATEGORY_LABEL: Record<Lang, Record<string, string>> = {
  es: { Physical: 'Físico', Special: 'Especial', Status: 'Estado' },
  en: { Physical: 'Physical', Special: 'Special', Status: 'Status' },
};

function fmtBoosts(boosts: Partial<Record<string, number>>, lang: Lang): string {
  const parts: string[] = [];
  for (const stat of STAT_ORDER) {
    const stage = boosts[stat];
    if (!stage) continue;
    parts.push(`${BOOST_LABEL[lang][stat] ?? stat} ${stage > 0 ? '+' : ''}${stage}`);
  }
  return parts.join(' ');
}

function speciesOf(details: string): string {
  return details.split(',')[0]?.trim() ?? details;
}

function baseSpeed(name: string): number | undefined {
  return gen9.species.get(name)?.baseStats.spe;
}

// Tipos base de una especie (para el banquillo, donde solo tengo el nombre).
function speciesTypes(name: string): string[] {
  return [...(gen9.species.get(name)?.types ?? [])];
}

function moveName(id: string): string {
  return gen9.moves.get(id)?.name ?? id;
}

// Objeto/habilidad llegan como id (minúsculas, sin espacios); los mostramos con
// su nombre legible. Devuelve undefined si el dato aún no se conoce.
function itemName(id?: string): string | undefined {
  return id ? (gen9.items.get(id)?.name ?? id) : undefined;
}

function abilityName(id?: string): string | undefined {
  return id ? (gen9.abilities.get(id)?.name ?? id) : undefined;
}

// Tipos actuales del Pokémon (el getter ya contempla teralización); [] si no
// se conoce la especie.
function monTypes(p: Pokemon): string[] {
  try {
    return [...p.types];
  } catch {
    return [];
  }
}

// Réplica del getSpeedRange del cliente de Showdown: rango de velocidad real
// posible del rival, del mínimo (0 IV/EV, naturaleza -) al máximo (31 IV, 252
// EV = +94, naturaleza +). En tiers "Random" la naturaleza es neutra (×1), no
// ±10%, así que el rango sale más estrecho (idéntico a lo que ves en Showdown).
function speedRange(
  name: string,
  level: number,
  tier: string,
  nature?: string,
): { min: number; max: number } | undefined {
  const base = baseSpeed(name);
  if (base == null) return undefined;
  const tr = Math.trunc;
  let minMult = 0.9;
  let maxMult = 1.1;
  if (tier.includes('Random')) {
    minMult = 1;
    maxMult = 1;
  }
  // Si la naturaleza es conocida, acota el multiplicador correspondiente.
  if (nature) {
    const nat = gen9.natures.get(nature);
    if (nat?.minus === 'spe') maxMult = 0.9;
    else if (nat?.plus === 'spe') minMult = 1.1;
    else {
      minMult = 1;
      maxMult = 1;
    }
  }
  return {
    min: tr(tr((2 * base * level) / 100 + 5) * minMult),
    max: tr(tr(((2 * base + 94) * level) / 100 + 5) * maxMult),
  };
}

function parseCondition(cond: string): {
  hp: number;
  maxhp: number;
  status?: string;
  fainted: boolean;
} {
  const [left, status] = cond.split(' ');
  if (status === 'fnt' || left === '0') {
    return { hp: 0, maxhp: 0, fainted: true };
  }
  const [hp, maxhp] = (left ?? '').split('/').map((n) => Number(n));
  return { hp: hp || 0, maxhp: maxhp || 0, status, fainted: false };
}

function monView(p: Pokemon | null, lang: Lang): MonView | undefined {
  if (!p) return undefined;
  return {
    name: p.speciesForme,
    level: p.level,
    hp: p.hp,
    maxhp: p.maxhp,
    status: p.status,
    fainted: p.fainted,
    boosts: fmtBoosts(p.boosts, lang),
    tera: p.terastallized,
    item: itemName(p.item),
    ability: abilityName(p.ability) ?? abilityName(p.baseAbility),
    types: monTypes(p),
  };
}

const WEATHER_LABEL: Record<Lang, Record<string, string>> = {
  es: {
    Sun: 'Sol',
    Rain: 'Lluvia',
    Sand: 'Arena',
    Hail: 'Granizo',
    Snow: 'Nieve',
    'Harsh Sunshine': 'Sol intenso',
    'Heavy Rain': 'Diluvio',
    'Strong Winds': 'Vientos',
  },
  en: {
    Sun: 'Sun',
    Rain: 'Rain',
    Sand: 'Sand',
    Hail: 'Hail',
    Snow: 'Snow',
    'Harsh Sunshine': 'Harsh Sun',
    'Heavy Rain': 'Heavy Rain',
    'Strong Winds': 'Strong Winds',
  },
};
const TERRAIN_LABEL: Record<Lang, Record<string, string>> = {
  es: { Electric: 'T. Eléctrico', Grassy: 'T. Planta', Psychic: 'T. Psíquico', Misty: 'T. Niebla' },
  en: { Electric: 'Electric', Grassy: 'Grassy', Psychic: 'Psychic', Misty: 'Misty' },
};
const PSEUDO_LABEL: Record<Lang, Record<string, string>> = {
  es: { trickroom: 'Espacio Raro', gravity: 'Gravedad', magicroom: 'Zona Mágica', wonderroom: 'Zona Extraña' },
  en: { trickroom: 'Trick Room', gravity: 'Gravity', magicroom: 'Magic Room', wonderroom: 'Wonder Room' },
};
const COND_LABEL: Record<Lang, Record<string, string>> = {
  es: {
    stealthrock: 'Roca',
    spikes: 'Púas',
    toxicspikes: 'P.Tóxicas',
    stickyweb: 'Red',
    reflect: 'Reflejo',
    lightscreen: 'Pantalla',
    auroraveil: 'Velo Aurora',
    tailwind: 'V.Afín',
    safeguard: 'Salvaguardia',
    mist: 'Niebla',
  },
  en: {
    stealthrock: 'Rocks',
    spikes: 'Spikes',
    toxicspikes: 'T.Spikes',
    stickyweb: 'Web',
    reflect: 'Reflect',
    lightscreen: 'Screen',
    auroraveil: 'Aurora Veil',
    tailwind: 'Tailwind',
    safeguard: 'Safeguard',
    mist: 'Mist',
  },
};

function sideCond(side: Battle['p1'], lang: Lang): string[] {
  const out: string[] = [];
  for (const [id, c] of Object.entries(side.sideConditions)) {
    const label = COND_LABEL[lang][id];
    if (!label) continue;
    const lvl = c.level ?? 1;
    out.push(lvl > 1 ? `${label} x${lvl}` : label);
  }
  return out;
}

export function snapshot(
  battle: Battle,
  myId: string | undefined,
  request: RequestLike | undefined,
  lang: Lang,
): BattleView {
  const me = myId === 'p2' ? battle.p2 : battle.p1;
  const foe = myId === 'p2' ? battle.p1 : battle.p2;

  const reqTeam = request?.side?.pokemon ?? [];
  const team: TeamMon[] = reqTeam.map((p, i) => {
    const c = parseCondition(p.condition ?? '');
    const name = speciesOf(p.details ?? '');
    return {
      index: i + 1,
      name,
      hp: c.hp,
      maxhp: c.maxhp,
      status: c.status,
      fainted: c.fainted,
      active: Boolean(p.active),
      speed: p.stats?.spe,
      moves: (p.moves ?? []).map(moveName),
      item: itemName(p.item),
      ability: abilityName(p.ability) ?? abilityName(p.baseAbility),
      tera: p.teraType,
      types: speciesTypes(name),
    };
  });

  // De mi Pokémon activo conozco la build entera por el request; la uso para
  // rellenar velocidad, objeto y habilidad aunque aún no se hayan revelado.
  const meReq = reqTeam.find((p) => p.active);
  const meMon = monView(me.active[0], lang);
  if (meMon) {
    meMon.speed = meReq?.stats?.spe;
    meMon.item = itemName(meReq?.item) ?? meMon.item;
    meMon.ability =
      abilityName(meReq?.ability) ?? abilityName(meReq?.baseAbility) ?? meMon.ability;
  }
  const foeMon = monView(foe.active[0], lang);
  if (foeMon) {
    foeMon.speedRange = speedRange(
      foeMon.name,
      foeMon.level,
      battle.tier,
      foe.active[0]?.nature,
    );
  }

  // Efectividad de cada movimiento (de ataque) contra los tipos del rival.
  const foePoke = foe.active[0];
  const moves: MoveView[] = (request?.active?.[0]?.moves ?? []).map((m) => {
    const mv = gen9.moves.get(m.move);
    let effect: number | undefined;
    if (foePoke && mv && mv.category !== 'Status') {
      effect = gen9.types.totalEffectiveness(mv.type, foePoke.types);
    }
    return {
      name: m.move,
      pp: m.pp ?? 0,
      maxpp: m.maxpp ?? 0,
      disabled: Boolean(m.disabled),
      effect,
      type: mv?.type,
      category: mv ? (CATEGORY_LABEL[lang][mv.category] ?? mv.category) : undefined,
      power: mv && mv.category !== 'Status' && mv.basePower > 0 ? mv.basePower : undefined,
      accuracy: mv && mv.accuracy !== true ? mv.accuracy : undefined,
      priority: mv?.priority,
      desc: mv ? mv.shortDesc || mv.desc || undefined : undefined,
    };
  });

  const fs = request?.forceSwitch;
  const forceSwitch = Array.isArray(fs) ? fs.some(Boolean) : Boolean(fs);
  const act = request?.active?.[0];
  const trapped = Boolean(act?.trapped);
  const teamPreview = Boolean(request?.teamPreview);

  // Mecánicas que puedo activar este turno: se aplican como sufijo del /choose.
  const gimmicks: Gimmick[] = [];
  if (act?.canTerastallize)
    gimmicks.push({ key: 't', keyword: 'terastallize', label: `Tera ${act.canTerastallize}` });
  if (act?.canMegaEvo) gimmicks.push({ key: 'm', keyword: 'mega', label: 'Mega' });
  if (act?.canUltraBurst)
    gimmicks.push({ key: 'u', keyword: 'ultra', label: 'Ultra Burst' });
  if (act?.canDynamax) gimmicks.push({ key: 'd', keyword: 'dynamax', label: 'Dynamax' });

  // Mi equipo lo conozco entero (del request); del rival solo lo revelado.
  // me.team solo lista los que saqué al campo: eso es lo que el rival ha visto.
  const meSeen = new Set(me.team.map((p) => p.speciesForme));
  const meRevealed: RevealedMon[] = team.map((tm) => ({
    name: tm.name,
    fainted: tm.fainted,
    seen: meSeen.has(tm.name),
  }));
  const foeRevealed: RevealedMon[] = foe.team.map((p) => ({
    name: p.speciesForme,
    fainted: p.fainted,
  }));
  const foeUnknown = Math.max(0, foe.totalPokemon - foe.team.length);

  const f = battle.field;
  return {
    turn: battle.turn,
    me: {
      name: me.name || 'Tú',
      active: meMon,
      conditions: sideCond(me, lang),
      revealed: meRevealed,
      unknown: 0,
      rating: me.rating || undefined,
    },
    foe: {
      name: foe.name || 'Rival',
      active: foeMon,
      conditions: sideCond(foe, lang),
      revealed: foeRevealed,
      unknown: foeUnknown,
      rating: foe.rating || undefined,
    },
    field: {
      weather: f.weather ? (WEATHER_LABEL[lang][f.weather] ?? f.weather) : undefined,
      terrain: f.terrain ? (TERRAIN_LABEL[lang][f.terrain] ?? f.terrain) : undefined,
      rooms: Object.keys(f.pseudoWeather).map((id) => PSEUDO_LABEL[lang][id] ?? id),
    },
    moves,
    team,
    waiting:
      !request ||
      Boolean(request.wait) ||
      (!request.active && !forceSwitch && !teamPreview),
    forceSwitch,
    canSwitch: forceSwitch || (!!request?.active && !trapped),
    teamPreview,
    singles: battle.gameType === 'singles',
    gimmicks,
    rated: Boolean(battle.rated),
  };
}

export interface Action {
  kind: 'move' | 'switch' | 'search' | 'toggle' | 'challenge' | 'login' | 'logout' | 'lang';
  name: string;
  detail: string;
  command: string;
  disabled: boolean;
  moves?: string[];
  item?: string;
  ability?: string;
  tera?: string;
  types?: string[];
  status?: string;
  effect?: number;
  type?: string;
  category?: string;
  power?: number;
  accuracy?: number;
  priority?: number;
  desc?: string;
}

// Menú unificado: primero los movimientos, luego los cambios disponibles.
export function buildActions(view: BattleView, lang: Lang): Action[] {
  if (view.teamPreview) {
    return [
      {
        kind: 'move',
        name: t(lang).startDefault,
        detail: '',
        command: '/choose default',
        disabled: false,
      },
    ];
  }
  const actions: Action[] = [];
  view.moves.forEach((m, i) => {
    actions.push({
      kind: 'move',
      name: m.name,
      detail: `${m.pp}/${m.maxpp}`,
      command: `/choose move ${i + 1}`,
      disabled: m.disabled,
      effect: m.effect,
      type: m.type,
      category: m.category,
      power: m.power,
      accuracy: m.accuracy,
      priority: m.priority,
      desc: m.desc,
    });
  });
  if (view.canSwitch) {
    for (const t of view.team) {
      if (t.active || t.fainted) continue;
      actions.push({
        kind: 'switch',
        name: t.name,
        detail: t.speed != null ? `${t.hp}/${t.maxhp} v${t.speed}` : `${t.hp}/${t.maxhp}`,
        command: `/choose switch ${t.index}`,
        disabled: false,
        moves: t.moves,
        item: t.item,
        ability: t.ability,
        tera: t.tera,
        types: t.types,
        status: t.status,
      });
    }
  }
  return actions;
}

// Los mensajes |raw| (p.ej. el cambio de ELO al final) son HTML; los pasamos a
// texto plano para poder mostrarlos en el registro de la batalla.
export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&rarr;/g, '→')
    .replace(/&nbsp;/g, ' ')
    .replace(/&(?:apos|#0?39);/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

// --- Log de batalla legible (vía @pkmn/view) ---

export function createFormatter(battle: Battle, myId?: string): LogFormatter {
  return new LogFormatter((myId ?? 'p1') as LogFormatter['perspective'], battle);
}

export function setPerspective(formatter: LogFormatter, myId: string): void {
  formatter.perspective = myId as LogFormatter['perspective'];
}

function parseProtocol(line: string): {
  args: string[];
  kwArgs: Record<string, string>;
} {
  const args: string[] = [];
  const kwArgs: Record<string, string> = {};
  for (const part of line.slice(1).split('|')) {
    const m = /^\[([a-z]+)\]\s?(.*)$/.exec(part);
    if (m && args.length > 0) kwArgs[m[1]!] = m[2]!;
    else args.push(part);
  }
  return { args, kwArgs };
}

// Convierte una línea del protocolo en texto claro estilo Showdown, usando el
// Battle como tracker. Devuelve las líneas resultantes (vacío si no hay texto).
export function formatLogLine(formatter: LogFormatter, line: string): string[] {
  if (!line.startsWith('|')) return [];
  const { args, kwArgs } = parseProtocol(line);
  const ft = formatter.formatText.bind(formatter) as (a: unknown, k: unknown) => string;
  let text = '';
  try {
    text = ft(args, kwArgs);
  } catch {
    return [];
  }
  return text
    .split('\n')
    .map((l) =>
      l
        .replace(/\*\*/g, '') // marcas de negrita
        .replace(/\|\|[^|]*\|\|([^|]*)\|\|/g, '$1') // ||hp exacto||porcentaje|| -> porcentaje
        .replace(/\|\|/g, '')
        .trim(),
    )
    .filter((l) => l.length > 0);
}
