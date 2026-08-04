import { describe, it, expect } from 'vitest';
import { driveVsRandom } from './helpers/simDriver';
import { parseTeam } from '../src/teams/teams';

// Equipo propio para los formatos con team preview (customgame no valida, así
// que basta con especies/movimientos reales). Empaquetado con el módulo de
// equipos: el e2e prueba de paso que ese empaquetado es válido para el motor.
const PACKED = parseTeam(
  `Pikachu\nAbility: Static\n- Thunderbolt\n- Volt Switch\n\n` +
    `Charizard\nAbility: Blaze\n- Flamethrower\n- Air Slash\n\n` +
    `Snorlax\nAbility: Immunity\n- Body Slam\n- Rest`,
).packed;

// E2E real contra el motor de @pkmn/sim: el bando p1 se decide con la misma
// tubería que la TUI. La interacción async de los streams es no determinista
// (ganador y turnos varían, y algún run puede atascarse), pero el invariante
// que importa SÍ es estable y lo comprobamos siempre: el motor NO debe rechazar
// ninguna de nuestras elecciones. Eso prueba que los /choose (objetivos ±1/±2,
// cambios y el formato combinado por comas) son correctos. Un salvavidas fuerza
// el fin si un run se atasca; en ese caso solo exigimos el invariante.
describe('e2e · batalla real contra el motor', () => {
  it('dobles: el motor acepta todas las elecciones', async () => {
    const r = await driveVsRandom('gen9randomdoublesbattle', [11, 22, 33, 44]);
    expect(r.invalidChoices).toEqual([]);
    if (!r.forcedEnd) {
      expect(r.maxMyActive).toBe(2); // fue realmente dobles
      expect(r.combinedChoices).toBeGreaterThan(0); // hubo jugadas de dos huecos
    }
  });

  it('singles: el motor acepta todas las elecciones', async () => {
    const r = await driveVsRandom('gen9randombattle', [3, 14, 15, 92]);
    expect(r.invalidChoices).toEqual([]);
    if (!r.forcedEnd) {
      expect(r.maxMyActive).toBe(1);
      expect(r.choices.length).toBeGreaterThan(0);
    }
  });

  it('team preview singles: el motor acepta el orden elegido', async () => {
    const r = await driveVsRandom('gen9customgame', [5, 6, 7, 8], PACKED);
    expect(r.invalidChoices).toEqual([]);
    expect(r.teamOrders).toBeGreaterThan(0); // hubo elección de orden
  });

  it('team preview dobles: el motor acepta el orden elegido', async () => {
    const r = await driveVsRandom('gen9doublescustomgame', [9, 10, 11, 12], PACKED);
    expect(r.invalidChoices).toEqual([]);
    expect(r.teamOrders).toBeGreaterThan(0);
  });
});
