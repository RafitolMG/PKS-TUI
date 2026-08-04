import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { Generations } from '@pkmn/data';
import { Dex } from '@pkmn/dex';
import { Team, type Data, type PokemonSet } from '@pkmn/sets';

const gen9 = new Generations(Dex).get(9);
// El `Generation` de @pkmn/data hace de `Data` para @pkmn/sets (importar,
// empaquetar y exportar). La única diferencia de forma es `num` vs `gen`, que
// @pkmn/sets no necesita para lo que hacemos aquí.
const data = gen9 as unknown as Data;

// Error legible para enseñar al usuario por qué no se pudo leer su equipo.
export class TeamError extends Error {}

// Un Pokémon del equipo, con nombres legibles (no ids) para pintarlo en la TUI.
export interface ParsedMon {
  species: string;
  item?: string;
  ability?: string;
  teraType?: string;
  moves: string[];
}

// Resultado de leer un equipo pegado en formato de exportación de Showdown.
export interface ParsedTeam {
  packed: string; // listo para `/utm`
  mons: ParsedMon[];
  export: string; // texto canónico, re-exportado
  suggestedName: string; // del encabezado del equipo o del primer Pokémon
  format?: string; // id del formato si el encabezado lo trae
}

// Un equipo guardado en disco. `packed` es la fuente única: lo de mostrar se
// deriva de él con `unpackMons`, para que no haya dos copias que se desincronicen.
export interface StoredTeam {
  id: string;
  name: string;
  format: string; // id de formato (p. ej. gen9ou); '' si se desconoce
  packed: string;
  createdAt: string;
}

function emptyToUndef(value: string | undefined): string | undefined {
  return value ? value : undefined;
}

function toMon(set: Partial<PokemonSet<string>>): ParsedMon {
  return {
    species: set.species ?? '',
    item: emptyToUndef(set.item),
    ability: emptyToUndef(set.ability),
    teraType: emptyToUndef(set.teraType),
    moves: (set.moves ?? []).filter(Boolean),
  };
}

// Lee un equipo pegado como texto (el "export" de Showdown). Lanza `TeamError`
// con un motivo claro si no se puede leer, tiene demasiados Pokémon o alguna
// especie no existe en el dex. La legalidad completa del formato la comprueba
// el servidor; aquí solo cazamos errores obvios antes de enviar.
export function parseTeam(text: string): ParsedTeam {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new TeamError('Pega el equipo exportado desde Showdown.');
  }
  const team = Team.import(trimmed, data);
  if (!team || team.team.length === 0) {
    throw new TeamError('No se pudo leer el equipo. Revisa el texto de exportación.');
  }
  if (team.team.length > 6) {
    throw new TeamError(
      `Un equipo tiene como máximo 6 Pokémon (encontrados ${team.team.length}).`,
    );
  }
  const unknown = team.team
    .map((set) => set.species ?? '')
    .filter((species) => species && !gen9.species.get(species));
  if (unknown.length > 0) {
    throw new TeamError(`Especie desconocida: ${unknown.join(', ')}.`);
  }
  return {
    packed: team.pack(),
    mons: team.team.map(toMon),
    export: team.export(data),
    suggestedName: team.name || team.team[0]?.species || 'Equipo',
    format: team.format || undefined,
  };
}

// Los Pokémon de un equipo empaquetado, para pintarlo sin volver a pedir el texto.
export function unpackMons(packed: string): ParsedMon[] {
  const team = Team.unpack(packed, data);
  return team ? team.team.map(toMon) : [];
}

// El equipo empaquetado de vuelta a texto de Showdown (para copiarlo o compartirlo).
export function exportText(packed: string): string {
  const team = Team.unpack(packed, data);
  return team ? team.export(data) : '';
}

function teamsFile(): string {
  const dir = join(
    process.env.XDG_CONFIG_HOME || join(homedir(), '.config'),
    'pks-tui',
  );
  return join(dir, 'teams.json');
}

export function loadTeams(): StoredTeam[] {
  try {
    const parsed = JSON.parse(readFileSync(teamsFile(), 'utf8')) as {
      teams?: StoredTeam[];
    };
    return Array.isArray(parsed.teams) ? parsed.teams : [];
  } catch {
    return [];
  }
}

function persist(teams: StoredTeam[]): void {
  try {
    const file = teamsFile();
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(file, JSON.stringify({ teams }, null, 2));
  } catch {
    // No bloqueamos la app por no poder guardar.
  }
}

export function getTeam(id: string): StoredTeam | undefined {
  return loadTeams().find((team) => team.id === id);
}

export function teamsForFormat(formatId: string): StoredTeam[] {
  return loadTeams().filter((team) => team.format === formatId);
}

function slug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'equipo'
  );
}

function uniqueId(name: string, existing: StoredTeam[]): string {
  const base = slug(name);
  const taken = new Set(existing.map((team) => team.id));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

export function addTeam(input: {
  name: string;
  format: string;
  packed: string;
}): StoredTeam {
  const teams = loadTeams();
  const stored: StoredTeam = {
    id: uniqueId(input.name, teams),
    name: input.name.trim() || 'Equipo',
    format: input.format,
    packed: input.packed,
    createdAt: new Date().toISOString(),
  };
  persist([...teams, stored]);
  return stored;
}

export function removeTeam(id: string): void {
  persist(loadTeams().filter((team) => team.id !== id));
}

// Los dos comandos para entrar en partida con equipo propio: primero se fija el
// equipo (`/utm <empaquetado>`) y luego se busca, reta o acepta. El servidor
// asocia el último `/utm` a la siguiente acción.
export function utmAndAction(
  intent: 'search' | 'challenge' | 'accept',
  formatId: string,
  packed: string,
  user?: string,
): [string, string] {
  const action =
    intent === 'search'
      ? `/search ${formatId}`
      : intent === 'challenge'
        ? `/challenge ${user}, ${formatId}`
        : `/accept ${user}`;
  return [`/utm ${packed}`, action];
}

export function renameTeam(id: string, name: string): void {
  persist(
    loadTeams().map((team) =>
      team.id === id ? { ...team, name: name.trim() || team.name } : team,
    ),
  );
}
