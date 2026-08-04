import { Battle, type Pokemon } from '@pkmn/client';
import { Generations, type TypeName } from '@pkmn/data';
import { Dex } from '@pkmn/dex';
import { LogFormatter } from '@pkmn/view';
import { t, type Lang } from '../i18n';

const gens = new Generations(Dex);
const gen9 = gens.get(9);

export function createBattle(): Battle {
  return new Battle(gens);
}

// Stats base de la especie (los de wikidex): públicos, sin IVs/EVs.
export interface BaseStats {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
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
  baseStats?: BaseStats;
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
  // Categoría de objetivo del movimiento (normal, adjacentFoe, self…). En
  // dobles decide si hay que elegir a quién apuntar. Ausente en singles.
  target?: string;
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
  baseStats?: BaseStats;
}

export interface RevealedMon {
  name: string;
  fainted: boolean;
  // Solo mi equipo: true si el rival ya ha visto a este Pokémon.
  seen?: boolean;
}

interface SideView {
  name: string;
  // Pokémon activos por hueco: 1 en singles, 2 en dobles. Un hueco puede estar
  // vacío (undefined) si el bando tiene menos Pokémon que huecos.
  active: (MonView | undefined)[];
  conditions: string[];
  revealed: RevealedMon[];
  unknown: number;
  rating?: string;
}

// Un objetivo posible de un movimiento en dobles.
export interface TargetOption {
  label: string; // nombre del Pokémon objetivo
  loc: number; // posición: +1/+2 = rival, -1/-2 = tu bando
  effect?: number; // efectividad del movimiento contra ESE objetivo
  fainted: boolean;
}

// Decisión pendiente de un hueco activo en dobles.
export interface SlotRequest {
  moves: MoveView[];
  gimmicks: Gimmick[];
  forceSwitch: boolean; // este hueco debe cambiar (relevo tras debilitarse)
  trapped: boolean; // no puede cambiar, pero elige movimiento
  pass: boolean; // el hueco no decide nada: contribuye "pass" al /choose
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
  // Team preview: cuántos Pokémon hay que llevar (undefined = todos).
  pickTeamSize?: number;
  singles: boolean;
  gimmicks: Gimmick[];
  rated: boolean;
  // Dobles: decisiones por hueco (vacío en singles, que usa `moves`/`gimmicks`).
  doubles: boolean;
  slots: SlotRequest[];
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
  // Cuántos Pokémon se llevan de la vista previa (VGC lleva 4 de 6). Ausente =
  // se llevan todos.
  maxChosenTeamSize?: number;
  forceSwitch?: unknown;
  active?: Array<{
    trapped?: boolean;
    maybeTrapped?: boolean;
    moves?: Array<{
      move: string;
      pp?: number;
      maxpp?: number;
      disabled?: boolean;
      target?: string;
    }>;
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

// Stats base de la especie (públicos, como en wikidex). undefined si aún no se
// conoce la especie (p. ej. un rival sin revelar).
function baseStatsOf(name: string): BaseStats | undefined {
  const bs = gen9.species.get(name)?.baseStats;
  if (!bs) return undefined;
  return { hp: bs.hp, atk: bs.atk, def: bs.def, spa: bs.spa, spd: bs.spd, spe: bs.spe };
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

// Réplica de getSpeedRange del cliente de Showdown: rango de velocidad posible
// del rival, del mínimo (0 IV/EV, naturaleza -) al máximo (31 IV + EVs,
// naturaleza +). En tiers "Random" no hay variación de naturaleza (×1) y los EVs
// son menores: el offset del máximo es 52 (31 IV + 21) en vez de 94 (31 + 63).
export function speedRange(
  name: string,
  level: number,
  tier: string,
): { min: number; max: number } | undefined {
  const base = baseSpeed(name);
  if (base == null) return undefined;
  const tr = Math.trunc;
  const isRandom = tier.includes('Random') && tier.includes('Battle');
  const minNature = isRandom ? 1 : 0.9;
  const maxNature = isRandom ? 1 : 1.1;
  const maxOffset = isRandom ? 52 : 94;
  return {
    min: tr(tr((2 * base * level) / 100 + 5) * minNature),
    max: tr(tr(((2 * base + maxOffset) * level) / 100 + 5) * maxNature),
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
    baseStats: baseStatsOf(p.speciesForme),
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

type ReqMove = { move: string; pp?: number; maxpp?: number; disabled?: boolean; target?: string };

// Efectividad contra foePoke (undefined si es de estado o no hay rival). En
// dobles depende del objetivo, así que se pasa undefined y se calcula aparte.
function buildMoveView(m: ReqMove, foePoke: Pokemon | null | undefined, lang: Lang): MoveView {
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
    // El objetivo lo dicta el request, NO el dex: los movimientos bloqueados o
    // de carga (Rayo Solar, Vuelo…) llegan sin `target` y entonces no se elige
    // objetivo (el motor lo rechazaría, ya está fijado del turno anterior).
    target: m.target,
  };
}

// Mecánicas activables de un hueco (tera/mega/ultra/dynamax), como sufijo del
// /choose. Cada una con su tecla para armarla.
function slotGimmicks(act: NonNullable<RequestLike['active']>[number] | undefined): Gimmick[] {
  const g: Gimmick[] = [];
  if (act?.canTerastallize)
    g.push({ key: 't', keyword: 'terastallize', label: `Tera ${act.canTerastallize}` });
  if (act?.canMegaEvo) g.push({ key: 'm', keyword: 'mega', label: 'Mega' });
  if (act?.canUltraBurst) g.push({ key: 'u', keyword: 'ultra', label: 'Ultra Burst' });
  if (act?.canDynamax) g.push({ key: 'd', keyword: 'dynamax', label: 'Dynamax' });
  return g;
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
      baseStats: baseStatsOf(name),
    };
  });

  // De mis Pokémon activos conozco la build entera por el request; la uso para
  // rellenar velocidad, objeto y habilidad aunque aún no se hayan revelado. En
  // dobles hay dos activos, uno por hueco.
  const meActiveReqs = reqTeam.filter((p) => p.active);
  const meActive: (MonView | undefined)[] = me.active.map((p, i) => {
    const mon = monView(p ?? null, lang);
    if (mon) {
      const r = meActiveReqs[i];
      mon.speed = r?.stats?.spe ?? mon.speed;
      mon.item = itemName(r?.item) ?? mon.item;
      mon.ability = abilityName(r?.ability) ?? abilityName(r?.baseAbility) ?? mon.ability;
    }
    return mon;
  });
  const foeActive: (MonView | undefined)[] = foe.active.map((p) => {
    const mon = monView(p ?? null, lang);
    if (mon) {
      mon.speedRange = speedRange(mon.name, mon.level, battle.tier);
    }
    return mon;
  });

  // Menú de acciones de singles: los movimientos del único activo, con su
  // efectividad contra el rival. En dobles esto se sustituye por `slots`.
  const foePoke = foe.active[0];
  const moves: MoveView[] = (request?.active?.[0]?.moves ?? []).map((m) =>
    buildMoveView(m, foePoke, lang),
  );

  const fs = request?.forceSwitch;
  const forceSwitch = Array.isArray(fs) ? fs.some(Boolean) : Boolean(fs);
  const act = request?.active?.[0];
  const trapped = Boolean(act?.trapped);
  const teamPreview = Boolean(request?.teamPreview);
  const singles = battle.gameType === 'singles';

  // Mecánicas que puedo activar este turno (singles): sufijo del /choose.
  const gimmicks = slotGimmicks(act);

  // Dobles: una decisión por hueco activo. Del request de movimientos salen los
  // movimientos y mecánicas de cada hueco; del de relevo (forceSwitch como
  // array), qué huecos deben cambiar. Los huecos que no deciden pasan ("pass").
  const slots: SlotRequest[] = [];
  if (request?.active) {
    request.active.forEach((a, i) => {
      // Un hueco con el activo debilitado y sin relevo posible sigue listando
      // sus movimientos en el request, pero NO puede actuar: debe pasar. Si no,
      // el motor rechaza el turno ("más elecciones que Pokémon sanos").
      const activeMon = meActiveReqs[i];
      const fainted = activeMon ? parseCondition(activeMon.condition ?? '').fainted : false;
      if (!a?.moves || fainted) {
        slots.push({ moves: [], gimmicks: [], forceSwitch: false, trapped: false, pass: true });
        return;
      }
      slots.push({
        moves: a.moves.map((m) => buildMoveView(m, undefined, lang)),
        gimmicks: slotGimmicks(a),
        forceSwitch: false,
        trapped: Boolean(a.trapped),
        pass: false,
      });
    });
  } else if (Array.isArray(fs)) {
    for (const needs of fs) {
      const must = Boolean(needs);
      slots.push({ moves: [], gimmicks: [], forceSwitch: must, trapped: false, pass: !must });
    }
  }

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
      active: meActive,
      conditions: sideCond(me, lang),
      revealed: meRevealed,
      unknown: 0,
      rating: me.rating || undefined,
    },
    foe: {
      name: foe.name || 'Rival',
      active: foeActive,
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
    pickTeamSize: teamPreview ? request?.maxChosenTeamSize : undefined,
    singles,
    gimmicks,
    rated: Boolean(battle.rated),
    doubles: !singles,
    slots,
  };
}

export interface Action {
  kind: 'move' | 'switch' | 'search' | 'toggle' | 'challenge' | 'login' | 'logout' | 'lang' | 'target' | 'teams' | 'pm' | 'notify' | 'join';
  name: string;
  detail: string;
  command: string;
  disabled: boolean;
  moves?: string[];
  item?: string;
  ability?: string;
  tera?: string;
  types?: string[];
  baseStats?: BaseStats;
  status?: string;
  effect?: number;
  type?: string;
  category?: string;
  power?: number;
  accuracy?: number;
  priority?: number;
  desc?: string;
  target?: string;
  // Dobles: trozo de elección de este hueco (`move 1`, `switch 3`, con objetivo
  // ya añadido si aplica). El /choose final une los de cada hueco con comas.
  choice?: string;
  // Dobles: el movimiento necesita elegir objetivo antes de confirmarse.
  needsTarget?: boolean;
  // Inicio: un formato que necesita equipo. Al elegirlo se abre el selector de
  // equipos en vez de enviar un comando directo.
  pick?: {
    intent: 'search' | 'challenge' | 'accept';
    formatId: string;
    formatName: string;
    user?: string;
  };
  // Inicio: opción del selector de equipos (el equipo guardado a usar).
  teamId?: string;
}

// Menú unificado: primero los movimientos, luego los cambios disponibles.
export function buildActions(view: BattleView, lang: Lang): Action[] {
  if (view.teamPreview) {
    return buildTeamPreviewActions(view, [], lang);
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
        baseStats: t.baseStats,
        status: t.status,
      });
    }
  }
  return actions;
}

// --- Team preview: elegir el orden de salida ---

// Completa un orden parcial con el resto de Pokémon en su orden original, hasta
// el número que hay que llevar (pickSize). Índices 1-based, sin repetir.
export function completeTeamOrder(
  order: number[],
  teamLen: number,
  pickSize: number,
): number[] {
  const result: number[] = [];
  for (const n of order) {
    if (n >= 1 && n <= teamLen && !result.includes(n)) result.push(n);
  }
  for (let i = 1; i <= teamLen && result.length < pickSize; i++) {
    if (!result.includes(i)) result.push(i);
  }
  return result.slice(0, pickSize);
}

// El comando /choose del orden de team preview (los índices como dígitos: un
// equipo tiene como mucho 6, así que van seguidos sin separador).
export function teamPreviewCommand(
  order: number[],
  teamLen: number,
  pickSize: number,
): string {
  return `/choose team ${completeTeamOrder(order, teamLen, pickSize).join('')}`;
}

// Acciones de la vista previa: un botón para enviar el orden actual (completado
// con el resto) y cada Pokémon aún no elegido como opción para añadir al orden.
export function buildTeamPreviewActions(
  view: BattleView,
  order: number[],
  lang: Lang,
): Action[] {
  const L = t(lang);
  const actions: Action[] = [
    {
      kind: 'move',
      name: order.length ? L.teamSend : L.startDefault,
      detail: '',
      command: 'teamsend',
      disabled: false,
    },
  ];
  for (const tm of view.team) {
    if (order.includes(tm.index)) continue;
    actions.push({
      kind: 'switch',
      name: tm.name,
      detail: tm.speed != null ? `${tm.hp}/${tm.maxhp} v${tm.speed}` : `${tm.hp}/${tm.maxhp}`,
      command: `teampick ${tm.index}`,
      disabled: false,
      moves: tm.moves,
      item: tm.item,
      ability: tm.ability,
      tera: tm.tera,
      types: tm.types,
      baseStats: tm.baseStats,
      status: tm.status,
    });
  }
  return actions;
}

// --- Dobles: elección hueco a hueco ---

// Movimientos que necesitan que el jugador elija a quién apuntan (el resto
// afectan a un área fija: a sí mismo, a todos los rivales, al bando…).
const CHOOSE_TARGET = new Set([
  'normal',
  'any',
  'adjacentFoe',
  'adjacentAlly',
  'adjacentAllyOrSelf',
]);

export function moveNeedsTarget(target?: string): boolean {
  return target ? CHOOSE_TARGET.has(target) : false;
}

// Objetivos válidos (vivos) de un movimiento en dobles. Posiciones: rival +1/+2,
// tu bando -1/-2. Ataques a un rival; apoyos al aliado (o a uno mismo).
export function moveTargets(view: BattleView, slotIdx: number, target?: string): TargetOption[] {
  const opts: TargetOption[] = [];
  const hitsFoe = target === 'normal' || target === 'any' || target === 'adjacentFoe';
  const hitsAlly = target === 'adjacentAlly' || target === 'adjacentAllyOrSelf';
  const hitsSelf = target === 'adjacentAllyOrSelf';
  if (hitsFoe) {
    view.foe.active.forEach((m, j) => {
      if (m && !m.fainted) opts.push({ label: m.name, loc: j + 1, fainted: false });
    });
  }
  if (hitsAlly) {
    view.me.active.forEach((m, j) => {
      if (!m || m.fainted) return;
      if (j === slotIdx && !hitsSelf) return; // el propio hueco solo si el mov. lo permite
      opts.push({ label: m.name, loc: -(j + 1), fainted: false });
    });
  }
  return opts;
}

// Acciones de un hueco: sus movimientos (o solo cambios si es relevo forzado),
// excluyendo el banquillo ya usado por el otro hueco este turno.
export function buildSlotActions(
  view: BattleView,
  slotIdx: number,
  usedSwitch: Set<number>,
  lang: Lang,
): Action[] {
  const slot = view.slots[slotIdx];
  if (!slot) return [];
  const actions: Action[] = [];
  if (!slot.forceSwitch) {
    slot.moves.forEach((m, i) => {
      actions.push({
        kind: 'move',
        name: m.name,
        detail: `${m.pp}/${m.maxpp}`,
        command: '',
        choice: `move ${i + 1}`,
        needsTarget: moveNeedsTarget(m.target),
        disabled: m.disabled,
        type: m.type,
        category: m.category,
        power: m.power,
        accuracy: m.accuracy,
        priority: m.priority,
        desc: m.desc,
        target: m.target,
      });
    });
  }
  if (slot.forceSwitch || !slot.trapped) {
    for (const tm of view.team) {
      if (tm.active || tm.fainted) continue;
      actions.push({
        kind: 'switch',
        name: tm.name,
        detail: tm.speed != null ? `${tm.hp}/${tm.maxhp} v${tm.speed}` : `${tm.hp}/${tm.maxhp}`,
        command: '',
        choice: `switch ${tm.index}`,
        disabled: usedSwitch.has(tm.index),
        moves: tm.moves,
        item: tm.item,
        ability: tm.ability,
        tera: tm.tera,
        types: tm.types,
        baseStats: tm.baseStats,
        status: tm.status,
      });
    }
  }
  return actions;
}

// Objetivos de un movimiento ya elegido: cada opción trae el `move N loc`
// completo y la efectividad contra ese objetivo.
export function buildTargetActions(
  view: BattleView,
  slotIdx: number,
  move: Action,
  lang: Lang,
): Action[] {
  const L = t(lang);
  const mv = gen9.moves.get(move.name);
  return moveTargets(view, slotIdx, move.target).map((tgt) => {
    const targetTypes =
      tgt.loc > 0 ? view.foe.active[tgt.loc - 1]?.types : view.me.active[-tgt.loc - 1]?.types;
    let effect: number | undefined;
    if (mv && mv.category !== 'Status' && targetTypes) {
      effect = gen9.types.totalEffectiveness(mv.type, targetTypes as TypeName[]);
    }
    return {
      kind: 'target',
      name: tgt.label,
      detail: tgt.loc > 0 ? L.targetFoe : L.targetAlly,
      command: '',
      choice: `${move.choice} ${tgt.loc}`,
      disabled: false,
      effect,
      type: move.type,
    };
  });
}

// Une las elecciones de cada hueco en un único comando /choose para el turno.
export function combineChoice(perSlot: (string | null)[]): string {
  return `/choose ${perSlot.map((c) => c ?? 'pass').join(', ')}`;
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
