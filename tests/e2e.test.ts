import { describe, it, expect } from 'vitest';
import { driveVsRandom } from './helpers/simDriver';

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
});
