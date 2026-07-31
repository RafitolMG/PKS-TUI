import { describe, it, expect } from 'vitest';
import { driveVsRandom } from './helpers/simDriver';

// E2E real contra el motor de @pkmn/sim: el bando p1 se decide con la misma
// tubería que la TUI. Que la batalla llegue a su fin SIN una sola elección
// inválida prueba que nuestros /choose (objetivos ±1/±2, cambios y el formato
// combinado por comas) son correctos frente al motor.
describe('e2e · batalla real contra el motor', () => {
  it(
    'dobles: juega hasta el final sin elecciones inválidas (semilla 11)',
    async () => {
      const r = await driveVsRandom('gen9randomdoublesbattle', [11, 22, 33, 44]);
      expect(r.invalidChoices).toEqual([]);
      expect(r.winner).toBeDefined();
      expect(r.maxMyActive).toBe(2); // fue realmente dobles
      expect(r.combinedChoices).toBeGreaterThan(0); // hubo jugadas de dos huecos
      expect(r.targetedChoices).toBeGreaterThan(0); // hubo objetivos explícitos
    },
  );

  it(
    'dobles: otra semilla distinta también termina limpia (semilla 7)',
    async () => {
      const r = await driveVsRandom('gen9randomdoublesbattle', [7, 7, 7, 7]);
      expect(r.invalidChoices).toEqual([]);
      expect(r.winner).toBeDefined();
      expect(r.maxMyActive).toBe(2);
    },
  );

  it(
    'singles: regresión, batalla completa sin inválidas',
    async () => {
      const r = await driveVsRandom('gen9randombattle', [3, 14, 15, 92]);
      expect(r.invalidChoices).toEqual([]);
      expect(r.winner).toBeDefined();
      expect(r.maxMyActive).toBe(1);
    },
  );
});
