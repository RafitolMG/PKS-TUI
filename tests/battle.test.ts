import { describe, it, expect } from 'vitest';
import {
  buildSlotActions,
  buildTargetActions,
  combineChoice,
  completeTeamOrder,
  createBattle,
  moveNeedsTarget,
  moveTargets,
  parseRequest,
  snapshot,
  speedRange,
  teamPreviewCommand,
} from '../src/battle/battle';
import { doublesView } from './helpers/mockView';

// Réplica exacta de getSpeedRange del cliente de Showdown.
describe('speedRange', () => {
  // Dragapult, velocidad base 142.
  it('fuera de random: naturaleza ±10 % y offset 94 (31 IV + 252 EV)', () => {
    expect(speedRange('Dragapult', 100, '[Gen 9] OU')).toEqual({ min: 260, max: 421 });
  });

  it('random: naturaleza neutra (×1) y offset 52 (menos EVs) → máximo más bajo', () => {
    expect(speedRange('Dragapult', 100, '[Gen 9] Random Battle')).toEqual({ min: 289, max: 341 });
  });

  it('random dobles también cuenta como random', () => {
    expect(speedRange('Dragapult', 100, '[Gen 9] Random Doubles Battle')).toEqual({
      min: 289,
      max: 341,
    });
  });

  it('especie desconocida => sin rango', () => {
    expect(speedRange('NoExiste', 100, '[Gen 9] OU')).toBeUndefined();
  });
});

// --- Lógica pura de la elección en dobles, sobre una vista de mentira ---
describe('acciones de dobles (lógica pura)', () => {
  const view = doublesView();

  it('el hueco 0 lista sus movimientos y los cambios del banquillo', () => {
    const acts = buildSlotActions(view, 0, new Set(), 'es');
    expect(acts.filter((a) => a.kind === 'move').map((a) => a.name)).toEqual([
      'Thunderbolt',
      'Protect',
      'Helping Hand',
      'Earthquake',
    ]);
    expect(acts.filter((a) => a.kind === 'switch').map((a) => a.name)).toEqual([
      'Kingambit',
      'Amoonguss',
    ]);
  });

  it('clasifica qué movimientos necesitan objetivo', () => {
    expect(moveNeedsTarget('normal')).toBe(true);
    expect(moveNeedsTarget('adjacentFoe')).toBe(true);
    expect(moveNeedsTarget('self')).toBe(false);
    expect(moveNeedsTarget('allAdjacent')).toBe(false);
    expect(moveNeedsTarget('allAdjacentFoes')).toBe(false);
    expect(moveNeedsTarget(undefined)).toBe(false);
  });

  it('un ataque de objetivo único apunta a los rivales (loc +1/+2)', () => {
    const tbolt = buildSlotActions(view, 0, new Set(), 'es').find((a) => a.name === 'Thunderbolt')!;
    expect(tbolt.needsTarget).toBe(true);
    const tgts = buildTargetActions(view, 0, tbolt, 'es');
    expect(tgts.map((t) => t.choice)).toEqual(['move 1 1', 'move 1 2']);
    // Electric ×4 vs Gyarados (Agua/Volador), ×1 vs Heatran (Fuego/Acero).
    expect(tgts[0].effect).toBe(4);
    expect(tgts[1].effect).toBe(1);
  });

  it('un movimiento de apoyo al aliado apunta a tu bando (loc -2)', () => {
    const hh = buildSlotActions(view, 0, new Set(), 'es').find((a) => a.name === 'Helping Hand')!;
    expect(moveTargets(view, 0, hh.target).map((t) => t.loc)).toEqual([-2]);
  });

  it('no deja sacar dos veces al mismo Pokémon del banquillo', () => {
    const acts = buildSlotActions(view, 1, new Set([3]), 'es');
    expect(acts.find((a) => a.choice === 'switch 3')?.disabled).toBe(true);
    expect(acts.find((a) => a.choice === 'switch 4')?.disabled).toBe(false);
  });

  it('combineChoice une por comas y usa pass para los huecos sin acción', () => {
    expect(combineChoice(['move 1 1', 'switch 3'])).toBe('/choose move 1 1, switch 3');
    expect(combineChoice(['move 2', null])).toBe('/choose move 2, pass');
  });
});

// --- Integración: protocolo real -> Battle de @pkmn/client -> snapshot ---
describe('snapshot desde el protocolo (integración)', () => {
  const lines = [
    '|player|p1|P1|1|',
    '|player|p2|P2|2|',
    '|teamsize|p1|4',
    '|teamsize|p2|4',
    '|gametype|doubles',
    '|gen|9',
    '|tier|[Gen 9] Doubles OU',
    '|start',
    '|switch|p1a: Zapdos|Zapdos, L50, M|100/100',
    '|switch|p1b: Landorus|Landorus-Therian, L50, M|100/100',
    '|switch|p2a: Gyarados|Gyarados, L50, F|100/100',
    '|switch|p2b: Heatran|Heatran, L50|100/100',
    '|turn|1',
  ];
  const request = parseRequest(
    JSON.stringify({
      active: [
        {
          moves: [
            { move: 'Thunderbolt', id: 'thunderbolt', pp: 24, maxpp: 24, target: 'normal', disabled: false },
            { move: 'Protect', id: 'protect', pp: 16, maxpp: 16, target: 'self', disabled: false },
          ],
          canTerastallize: 'Electric',
        },
        {
          moves: [
            { move: 'Earthquake', id: 'earthquake', pp: 16, maxpp: 16, target: 'allAdjacent', disabled: false },
          ],
        },
      ],
      side: {
        id: 'p1',
        name: 'P1',
        pokemon: [
          { ident: 'p1: Zapdos', details: 'Zapdos, L50, M', condition: '100/100', active: true, stats: { atk: 100, def: 100, spa: 100, spd: 100, spe: 150 }, moves: ['thunderbolt', 'protect'], item: 'leftovers', ability: 'static' },
          { ident: 'p1: Landorus-Therian', details: 'Landorus-Therian, L50, M', condition: '100/100', active: true, stats: { atk: 150, def: 100, spa: 100, spd: 100, spe: 120 }, moves: ['earthquake'], item: 'choicescarf', ability: 'intimidate' },
          { ident: 'p1: Kingambit', details: 'Kingambit, L50', condition: '100/100', active: false, stats: { atk: 130, def: 100, spa: 60, spd: 90, spe: 50 }, moves: ['ironhead'], item: 'blackglasses', ability: 'supremeoverlord' },
          { ident: 'p1: Amoonguss', details: 'Amoonguss, L50', condition: '100/100', active: false, stats: { atk: 60, def: 90, spa: 90, spd: 110, spe: 30 }, moves: ['spore'], item: 'sitrusberry', ability: 'regenerator' },
        ],
      },
    }),
  );

  const battle = createBattle();
  for (const l of lines) battle.add(l);
  const view = snapshot(battle, 'p1', request, 'es');

  it('detecta dobles y dos activos por bando', () => {
    expect(view.doubles).toBe(true);
    expect(view.singles).toBe(false);
    expect(view.me.active.map((m) => m?.name)).toEqual(['Zapdos', 'Landorus-Therian']);
    expect(view.foe.active.map((m) => m?.name)).toEqual(['Gyarados', 'Heatran']);
    expect(view.slots).toHaveLength(2);
  });

  it('trae los stats base del dex (no IVs/EVs)', () => {
    // Zapdos: 90/90/85/125/90/100. Comprobamos velocidad base y At. Esp.
    expect(view.me.active[0]?.baseStats?.spe).toBe(100);
    expect(view.me.active[0]?.baseStats?.spa).toBe(125);
    expect(view.foe.active[0]?.baseStats).toBeDefined(); // Gyarados, info pública
  });

  it('la mecánica del hueco 0 (Tera) sale como acción armable', () => {
    expect(view.slots[0].gimmicks.map((g) => g.keyword)).toContain('terastallize');
    expect(view.slots[1].gimmicks).toHaveLength(0);
  });

  it('construye acciones legales para el primer hueco', () => {
    const acts = buildSlotActions(view, 0, new Set(), 'es');
    expect(acts.find((a) => a.name === 'Thunderbolt')?.needsTarget).toBe(true);
    expect(acts.find((a) => a.name === 'Protect')?.needsTarget).toBe(false);
    expect(acts.filter((a) => a.kind === 'switch').map((a) => a.name)).toEqual([
      'Kingambit',
      'Amoonguss',
    ]);
  });
});

// Regresión del bug que cazó el e2e: en dobles, un hueco cuyo activo está
// debilitado y sin relevo sigue listando sus movimientos en el request, pero
// debe pasar (si no, el motor rechaza el turno).
describe('hueco con el activo debilitado pasa (regresión)', () => {
  const request = parseRequest(
    JSON.stringify({
      active: [
        { moves: [{ move: 'Tackle', id: 'tackle', pp: 10, maxpp: 10, target: 'normal' }] },
        { moves: [{ move: 'Ember', id: 'ember', pp: 10, maxpp: 10, target: 'normal' }] },
      ],
      side: {
        id: 'p1',
        name: 'P1',
        pokemon: [
          { ident: 'p1: Pikachu', details: 'Pikachu, L50', condition: '100/100', active: true },
          { ident: 'p1: Charmander', details: 'Charmander, L50', condition: '0 fnt', active: true },
        ],
      },
    }),
  );
  const battle = createBattle();
  for (const l of ['|player|p1|P1|1|', '|gametype|doubles', '|gen|9', '|start']) battle.add(l);
  const view = snapshot(battle, 'p1', request, 'es');

  it('el hueco vivo decide y el debilitado queda como pass', () => {
    expect(view.slots).toHaveLength(2);
    expect(view.slots[0].pass).toBe(false);
    expect(view.slots[1].pass).toBe(true);
  });
});

// Regresión: un movimiento bloqueado/de carga (Rayo Solar, Vuelo…) llega SIN
// `target` en el request, así que no debe pedir objetivo (el motor lo rechaza).
describe('movimiento sin target en el request no pide objetivo (regresión)', () => {
  const request = parseRequest(
    JSON.stringify({
      active: [
        { moves: [{ move: 'Solar Beam', id: 'solarbeam', pp: 5, maxpp: 5 }] }, // sin target: en carga
        { moves: [{ move: 'Tackle', id: 'tackle', pp: 10, maxpp: 10, target: 'normal' }] },
      ],
      side: {
        id: 'p1',
        name: 'P1',
        pokemon: [
          { ident: 'p1: Venusaur', details: 'Venusaur, L50', condition: '100/100', active: true },
          { ident: 'p1: Pikachu', details: 'Pikachu, L50', condition: '100/100', active: true },
        ],
      },
    }),
  );
  const battle = createBattle();
  for (const l of ['|player|p1|P1|1|', '|gametype|doubles', '|gen|9', '|start']) battle.add(l);
  const view = snapshot(battle, 'p1', request, 'es');

  it('Rayo Solar (sin target) no pide objetivo; Placaje (con target) sí', () => {
    const solar = buildSlotActions(view, 0, new Set(), 'es').find((a) => a.name === 'Solar Beam');
    const tackle = buildSlotActions(view, 1, new Set(), 'es').find((a) => a.name === 'Tackle');
    expect(solar?.needsTarget).toBe(false);
    expect(tackle?.needsTarget).toBe(true);
  });
});

describe('completeTeamOrder / teamPreviewCommand', () => {
  it('completa el orden parcial con el resto en su orden original', () => {
    // Elegí 3 y 1 como líderes; llevo los 6 → el resto va detrás en orden.
    expect(completeTeamOrder([3, 1], 6, 6)).toEqual([3, 1, 2, 4, 5, 6]);
  });

  it('respeta el tamaño a llevar (p. ej. VGC: 4 de 6)', () => {
    expect(completeTeamOrder([5], 6, 4)).toEqual([5, 1, 2, 3]);
  });

  it('sin elección, es el orden por defecto', () => {
    expect(completeTeamOrder([], 3, 3)).toEqual([1, 2, 3]);
  });

  it('ignora índices repetidos o fuera de rango', () => {
    expect(completeTeamOrder([2, 2, 9], 3, 3)).toEqual([2, 1, 3]);
  });

  it('teamPreviewCommand une los índices como dígitos', () => {
    expect(teamPreviewCommand([3, 1], 6, 6)).toBe('/choose team 312456');
  });
});
