// Vistas de batalla de mentira para las pruebas de lógica y render, sin
// necesidad de un servidor ni del motor.
import type {
  BattleView,
  MonView,
  MoveView,
  SlotRequest,
  TeamMon,
} from '../../src/battle/battle';

export function mon(name: string, types: string[], extra: Partial<MonView> = {}): MonView {
  return {
    name,
    level: 50,
    hp: 100,
    maxhp: 100,
    fainted: false,
    types,
    baseStats: { hp: 90, atk: 120, def: 70, spa: 60, spd: 70, spe: 100 },
    ...extra,
  };
}

export function move(name: string, target: string, type: string, extra: Partial<MoveView> = {}): MoveView {
  return { name, pp: 15, maxpp: 15, disabled: false, target, type, category: 'Físico', ...extra };
}

export function bench(index: number, name: string, types: string[]): TeamMon {
  return {
    index,
    name,
    hp: 100,
    maxhp: 100,
    fainted: false,
    active: false,
    moves: ['Move A', 'Move B'],
    types,
    baseStats: { hp: 80, atk: 90, def: 80, spa: 90, spd: 80, spe: 70 },
  };
}

export const slot0: SlotRequest = {
  moves: [
    move('Thunderbolt', 'normal', 'Electric', { power: 90, accuracy: 100 }),
    move('Protect', 'self', 'Normal'),
    move('Helping Hand', 'adjacentAlly', 'Normal'),
    move('Earthquake', 'allAdjacent', 'Ground', { power: 100 }),
  ],
  gimmicks: [{ key: 't', keyword: 'terastallize', label: 'Tera Electric' }],
  forceSwitch: false,
  trapped: false,
  pass: false,
};

export const slot1: SlotRequest = {
  moves: [move('Rock Slide', 'allAdjacentFoes', 'Rock', { power: 75 })],
  gimmicks: [],
  forceSwitch: false,
  trapped: false,
  pass: false,
};

export function doublesView(): BattleView {
  return {
    turn: 7,
    me: {
      name: 'Yo',
      active: [mon('Zapdos', ['Electric', 'Flying']), mon('Landorus', ['Ground', 'Flying'])],
      conditions: [],
      revealed: [
        { name: 'Zapdos', fainted: false, seen: true },
        { name: 'Landorus', fainted: false, seen: true },
      ],
      unknown: 0,
      rating: '1500',
    },
    foe: {
      name: 'Rival',
      active: [mon('Gyarados', ['Water', 'Flying']), mon('Heatran', ['Fire', 'Steel'])],
      conditions: ['Roca'],
      revealed: [
        { name: 'Gyarados', fainted: false },
        { name: 'Heatran', fainted: false },
      ],
      unknown: 2,
      rating: '1520',
    },
    field: { rooms: [] },
    moves: [],
    team: [
      { index: 1, name: 'Zapdos', hp: 100, maxhp: 100, fainted: false, active: true, moves: [], types: ['Electric', 'Flying'] },
      { index: 2, name: 'Landorus', hp: 100, maxhp: 100, fainted: false, active: true, moves: [], types: ['Ground', 'Flying'] },
      bench(3, 'Kingambit', ['Dark', 'Steel']),
      bench(4, 'Amoonguss', ['Grass', 'Poison']),
    ],
    waiting: false,
    forceSwitch: false,
    canSwitch: true,
    teamPreview: false,
    singles: false,
    gimmicks: [],
    rated: true,
    doubles: true,
    slots: [slot0, slot1],
  };
}

export function teamPreviewView(): BattleView {
  const d = singlesView();
  return {
    ...d,
    teamPreview: true,
    waiting: false,
    team: [
      bench(1, 'Zapdos', ['Electric', 'Flying']),
      bench(2, 'Landorus', ['Ground', 'Flying']),
      bench(3, 'Kingambit', ['Dark', 'Steel']),
      bench(4, 'Amoonguss', ['Grass', 'Poison']),
    ],
  };
}

export function singlesView(): BattleView {
  const d = doublesView();
  return {
    ...d,
    singles: true,
    doubles: false,
    slots: [],
    me: { ...d.me, active: [d.me.active[0]] },
    foe: { ...d.foe, active: [d.foe.active[0]] },
    moves: slot0.moves.map((m) => ({ ...m, effect: 2 })),
  };
}
