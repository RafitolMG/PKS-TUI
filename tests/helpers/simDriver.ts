// Harness de e2e: juega una batalla real contra el motor de @pkmn/sim, donde el
// bando p1 se decide con la MISMA tubería que usa la TUI (snapshot →
// buildSlotActions/buildTargetActions → combineChoice). p2 juega al azar.
//
// Si el motor rechaza cualquiera de nuestras elecciones emite |error| con
// "Invalid choice"/"Unavailable"; lo capturamos. Que la batalla llegue a |win|
// sin errores demuestra que nuestros /choose (locs de objetivo, cambios y el
// formato combinado por comas) son correctos frente al motor real.
import { BattleStreams, RandomPlayerAI, Teams } from '@pkmn/sim';
import { TeamGenerators } from '@pkmn/randoms';
import {
  buildActions,
  buildSlotActions,
  buildTargetActions,
  combineChoice,
  createBattle,
  parseRequest,
  snapshot,
} from '../../src/battle/battle';

Teams.setGeneratorFactory(TeamGenerators);

const DBG = !!process.env.DBG;

export interface DriveResult {
  winner?: string;
  turns: number;
  choices: string[]; // elecciones que envié (sin el prefijo /choose)
  invalidChoices: string[]; // errores del motor provocados por mí
  maxMyActive: number; // máximo de activos míos a la vez (≥2 confirma dobles)
  combinedChoices: number; // elecciones con coma (dos huecos)
  targetedChoices: number; // elecciones con objetivo explícito (move N loc)
  forcedEnd: boolean; // se forzó el fin por el salvavidas (se atascó)
}

export async function driveVsRandom(formatid: string, seed: number[]): Promise<DriveResult> {
  const streams = BattleStreams.getPlayerStreams(new BattleStreams.BattleStream());
  const p2 = new RandomPlayerAI(streams.p2, { seed: seed.map((n) => n + 1) as [number, number, number, number] });
  // Esperamos también a que el bucle del AI rival termine, para no dejar handles
  // colgando entre batallas del mismo proceso.
  const p2done = p2.start();

  const battle = createBattle();
  let myId: string | undefined;
  let request: ReturnType<typeof parseRequest>;
  let lastReqJson = '';
  let lastChoice = '';
  let stop = false;
  const result: DriveResult = {
    turns: 0,
    choices: [],
    invalidChoices: [],
    maxMyActive: 0,
    combinedChoices: 0,
    targetedChoices: 0,
    forcedEnd: false,
  };

  // Decide la jugada del turno con la lógica de la TUI. Prefiere movimiento;
  // si necesita objetivo, coge el primero; si es relevo forzado, cambia.
  const decide = (): string | null => {
    if (!request || request.wait) return null;
    const view = snapshot(battle, myId, request, 'es');
    if (view.teamPreview) return 'default';

    if (view.doubles) {
      const chosen: (string | null)[] = view.slots.map((s) => (s.pass ? 'pass' : null));
      const used = new Set<number>();
      for (let i = 0; i < view.slots.length; i++) {
        if (chosen[i] !== null) continue;
        const acts = buildSlotActions(view, i, used, 'es').filter((a) => !a.disabled);
        const pick = acts.find((a) => a.kind === 'move') ?? acts.find((a) => a.kind === 'switch');
        if (!pick) {
          chosen[i] = 'pass';
          continue;
        }
        if (pick.kind === 'switch') {
          const n = Number(/switch (\d+)/.exec(pick.choice ?? '')?.[1]);
          if (n) used.add(n);
          chosen[i] = pick.choice ?? 'pass';
        } else if (pick.needsTarget) {
          const tgts = buildTargetActions(view, i, pick, 'es');
          chosen[i] = tgts[0]?.choice ?? pick.choice ?? 'pass';
        } else {
          chosen[i] = pick.choice ?? 'pass';
        }
      }
      const cmd = combineChoice(chosen).replace(/^\/choose /, '');
      if (cmd.includes(',')) result.combinedChoices++;
      if (/move \d+ -?\d/.test(cmd)) result.targetedChoices++;
      return cmd;
    }

    const acts = buildActions(view, 'es');
    const pick = acts.find((a) => !a.disabled && (a.kind === 'move' || a.kind === 'switch'));
    return (pick?.command ?? '/choose default').replace(/^\/choose /, '');
  };

  const p1reader = (async () => {
    for await (const chunk of streams.p1) {
      if (stop) break;
      for (const line of chunk.split('\n')) {
        if (!line) continue;
        if (line.startsWith('|error|') && /Invalid choice|Unavailable/.test(line)) {
          result.invalidChoices.push(line);
          if (DBG) {
            console.error('ERR', line);
            console.error('  lastChoice:', lastChoice);
            console.error('  lastReq:', lastReqJson);
          }
        }
        if (line.startsWith('|request|')) {
          lastReqJson = line.slice('|request|'.length);
          request = parseRequest(lastReqJson);
          myId = request?.side?.id ?? myId;
        } else {
          try {
            battle.add(line);
          } catch {
            // líneas que el cliente no modela
          }
        }
      }
      const meSide = myId === 'p2' ? battle.p2 : battle.p1;
      result.maxMyActive = Math.max(result.maxMyActive, meSide.active.filter(Boolean).length);

      let cmd: string | null = null;
      try {
        cmd = decide();
      } catch (e) {
        if (DBG) console.error('DECIDE THREW', (e as Error)?.message);
        throw e;
      }
      if (cmd) {
        lastChoice = cmd;
        result.choices.push(cmd);
        request = undefined; // ya respondí a este request
        if (result.choices.length > 400) {
          stop = true; // salvavidas ante un bucle de elecciones inválidas
          break;
        }
        try {
          await streams.p1.write(cmd);
        } catch {
          // stream cerrado (batalla terminada)
        }
      }
    }
  })();

  const omniReader = (async () => {
    for await (const chunk of streams.omniscient) {
      for (const line of chunk.split('\n')) {
        if (line.startsWith('|turn|')) result.turns = Number(line.slice(6));
        if (line.startsWith('|win|')) result.winner = line.slice(5);
      }
    }
  })();

  // Salvavidas: la interacción async de los tres streams es no determinista y
  // en raras ocasiones se atasca. Si tarda demasiado, forzamos el fin de la
  // batalla para que la prueba nunca cuelgue.
  const guard = setTimeout(() => {
    stop = true;
    result.forcedEnd = true;
    try {
      void streams.omniscient.write('>forcetie');
    } catch {
      // stream ya cerrado
    }
  }, 12000);

  await streams.omniscient.write(
    `>start {"formatid":"${formatid}","seed":[${seed.join(',')}]}\n` +
      `>player p1 {"name":"P1"}\n>player p2 {"name":"P2"}`,
  );
  await Promise.all([p1reader, omniReader, p2done]);
  clearTimeout(guard);
  return result;
}
