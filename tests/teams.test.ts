import { beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  TeamError,
  addTeam,
  getTeam,
  loadTeams,
  exportText,
  parseTeam,
  removeTeam,
  renameTeam,
  teamsForFormat,
  unpackMons,
  utmAndAction,
} from '../src/teams/teams';

// Equipo de exportación real de Showdown, dos Pokémon.
const SAMPLE = `Great Tusk @ Booster Energy
Ability: Protosynthesis
Tera Type: Ground
EVs: 252 Atk / 4 Def / 252 Spe
Jolly Nature
- Headlong Rush
- Close Combat
- Ice Spinner
- Rapid Spin

Gholdengo @ Choice Scarf
Ability: Good as Gold
Tera Type: Steel
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Make It Rain
- Shadow Ball
- Trick
- Focus Blast`;

// Cada test escribe en su propio ~/.config aislado, no en el del usuario.
beforeEach(() => {
  process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), 'pks-teams-'));
});

describe('parseTeam', () => {
  it('lee un equipo de Showdown y lo empaqueta', () => {
    const parsed = parseTeam(SAMPLE);
    expect(parsed.mons).toHaveLength(2);
    expect(parsed.mons[0]).toMatchObject({
      species: 'Great Tusk',
      item: 'Booster Energy',
      ability: 'Protosynthesis',
      teraType: 'Ground',
    });
    expect(parsed.mons[0].moves).toEqual([
      'Headlong Rush',
      'Close Combat',
      'Ice Spinner',
      'Rapid Spin',
    ]);
    // El empaquetado es lo que se envía en `/utm`: objeto y movimientos como
    // ids sin espacios.
    expect(parsed.packed).toContain('BoosterEnergy');
    expect(parsed.packed).toContain('HeadlongRush');
    expect(parsed.export).toContain('Great Tusk');
    expect(parsed.suggestedName).toBe('Great Tusk');
  });

  it('rechaza texto vacío', () => {
    expect(() => parseTeam('   ')).toThrow(TeamError);
  });

  it('rechaza texto que no es un equipo', () => {
    expect(() => parseTeam('esto no es un equipo valido xyz')).toThrow(TeamError);
  });

  it('rechaza una especie desconocida', () => {
    const bogus = `Zzzfakemon @ Leftovers
Ability: Levitate
- Tackle`;
    expect(() => parseTeam(bogus)).toThrow(TeamError);
  });

  it('rechaza más de 6 Pokémon', () => {
    const one = `Pikachu\n- Thunderbolt\n\n`;
    expect(() => parseTeam(one.repeat(7))).toThrow(/6 Pokémon/);
  });
});

describe('unpackMons', () => {
  it('reconstruye los Pokémon desde el empaquetado', () => {
    const packed = parseTeam(SAMPLE).packed;
    const mons = unpackMons(packed);
    expect(mons.map((m) => m.species)).toEqual(['Great Tusk', 'Gholdengo']);
    expect(mons[1].item).toBe('Choice Scarf');
  });
});

describe('exportText', () => {
  it('reexporta el equipo a texto de Showdown', () => {
    const text = exportText(parseTeam(SAMPLE).packed);
    expect(text).toContain('Great Tusk @ Booster Energy');
    expect(text).toContain('Gholdengo @ Choice Scarf');
    // Y ese texto se vuelve a poder importar (ida y vuelta completa).
    expect(parseTeam(text).mons).toHaveLength(2);
  });
});

describe('persistencia', () => {
  it('guarda y recupera un equipo', () => {
    const { packed } = parseTeam(SAMPLE);
    const stored = addTeam({ name: 'Mi OU', format: 'gen9ou', packed });
    expect(stored.id).toBe('mi-ou');
    const all = loadTeams();
    expect(all).toHaveLength(1);
    expect(getTeam(stored.id)?.name).toBe('Mi OU');
    // El empaquetado guardado sigue siendo válido y reconstruye el equipo.
    expect(unpackMons(getTeam(stored.id)!.packed)).toHaveLength(2);
  });

  it('filtra por formato', () => {
    const { packed } = parseTeam(SAMPLE);
    addTeam({ name: 'A', format: 'gen9ou', packed });
    addTeam({ name: 'B', format: 'gen9uu', packed });
    expect(teamsForFormat('gen9ou').map((t) => t.name)).toEqual(['A']);
  });

  it('da ids únicos a equipos con el mismo nombre', () => {
    const { packed } = parseTeam(SAMPLE);
    const a = addTeam({ name: 'Equipo', format: 'gen9ou', packed });
    const b = addTeam({ name: 'Equipo', format: 'gen9ou', packed });
    expect(a.id).not.toBe(b.id);
  });

  it('renombra y borra', () => {
    const { packed } = parseTeam(SAMPLE);
    const stored = addTeam({ name: 'Viejo', format: 'gen9ou', packed });
    renameTeam(stored.id, 'Nuevo');
    expect(getTeam(stored.id)?.name).toBe('Nuevo');
    removeTeam(stored.id);
    expect(loadTeams()).toHaveLength(0);
  });
});

describe('utmAndAction', () => {
  it('buscar: fija el equipo y busca en el formato', () => {
    expect(utmAndAction('search', 'gen9ou', 'PACKED')).toEqual([
      '/utm PACKED',
      '/search gen9ou',
    ]);
  });

  it('retar: fija el equipo y reta al usuario', () => {
    expect(utmAndAction('challenge', 'gen9ou', 'PACKED', 'Rafa')).toEqual([
      '/utm PACKED',
      '/challenge Rafa, gen9ou',
    ]);
  });

  it('aceptar: fija el equipo y acepta al usuario', () => {
    expect(utmAndAction('accept', 'gen9ou', 'PACKED', 'Rafa')).toEqual([
      '/utm PACKED',
      '/accept Rafa',
    ]);
  });
});
