import { describe, it, expect } from 'vitest';
import { render } from 'ink-testing-library';
import { BattleBoard, type DoublesCtx } from '../src/ui/BattleBoard';
import { buildActions, buildSlotActions, buildTargetActions, buildTeamPreviewActions, type Action } from '../src/battle/battle';
import { doublesView, singlesView, slot0, teamPreviewView } from './helpers/mockView';

const BOARD_W = 52; // el ancho real del panel en la app
const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');

describe('BattleBoard · dobles', () => {
  const view = doublesView();
  const actions = buildSlotActions(view, 0, new Set(), 'es');
  const ctx: DoublesCtx = {
    slot: 0,
    total: 2,
    monName: 'Zapdos',
    targeting: false,
    confirming: false,
    chosen: [null, null],
    gimmicks: slot0.gimmicks,
  };
  const { lastFrame } = render(
    <BattleBoard view={view} actions={actions} cursor={0} armed={null} doubles={ctx} width={BOARD_W} lang="es" />,
  );
  const out = strip(lastFrame() ?? '');

  it('muestra los dos activos de cada bando, numerados ①②', () => {
    for (const name of ['Zapdos', 'Landorus', 'Gyarados', 'Heatran']) {
      expect(out).toContain(name);
    }
    expect(out).toContain('①');
    expect(out).toContain('②');
  });

  it('resalta el hueco que se está decidiendo y lista sus acciones', () => {
    expect(out).toContain('eligiendo…'); // el hueco actual
    expect(out).toContain('Thunderbolt');
    expect(out).toContain('Kingambit');
    expect(out).toContain('Amoonguss');
  });

  it('muestra la mecánica armable del hueco', () => {
    expect(out).toContain('[t] Tera Electric');
  });

  it('muestra los stats base sin recortarlos al ancho real (52)', () => {
    expect(out).toContain('Base');
    expect(out).toContain('Vel100'); // último stat: si se recortara, no saldría
  });

  it('muestra los datos del movimiento seleccionado sin recorte (Prec 100)', () => {
    expect(out).toContain('Prec 100');
  });
});

describe('BattleBoard · submenú de objetivo', () => {
  const view = doublesView();
  const tbolt = buildSlotActions(view, 0, new Set(), 'es').find((a) => a.name === 'Thunderbolt')!;
  const targets = buildTargetActions(view, 0, tbolt, 'es');
  const ctx: DoublesCtx = {
    slot: 0,
    total: 2,
    monName: 'Zapdos',
    targeting: true,
    confirming: false,
    chosen: [null, null],
    gimmicks: [],
  };
  const { lastFrame } = render(
    <BattleBoard view={view} actions={targets} cursor={0} armed={null} doubles={ctx} width={BOARD_W} lang="es" />,
  );
  const out = strip(lastFrame() ?? '');

  it('pregunta el objetivo y lista los rivales con su efectividad', () => {
    expect(out).toContain('¿A quién apunta?');
    expect(out).toContain('Gyarados');
    expect(out).toContain('Heatran');
    expect(out).toContain('4×'); // Electric vs Gyarados
  });
});

describe('BattleBoard · dobles confirmación', () => {
  const view = doublesView();
  const ctx: DoublesCtx = {
    slot: 1,
    total: 2,
    monName: 'Landorus',
    targeting: false,
    confirming: true,
    chosen: ['Thunderbolt → Gyarados', '↩ Kingambit'],
    gimmicks: [],
  };
  const actions: Action[] = [
    { kind: 'move', name: '✔ Confirmar y enviar', detail: '', command: '', choice: '', disabled: false },
  ];
  const { lastFrame } = render(
    <BattleBoard view={view} actions={actions} cursor={0} armed={null} doubles={ctx} width={BOARD_W} lang="es" />,
  );
  const out = strip(lastFrame() ?? '');

  it('muestra ambas jugadas por su nombre antes de enviar', () => {
    expect(out).toContain('Thunderbolt → Gyarados');
    expect(out).toContain('Kingambit');
  });

  it('ofrece revisar y confirmar', () => {
    expect(out).toContain('Revisa las jugadas');
    expect(out).toContain('Confirmar y enviar');
  });
});

describe('BattleBoard · team preview (orden de salida)', () => {
  const view = teamPreviewView();

  it('sin orden aún: ofrece el orden por defecto y lista el equipo', () => {
    const actions = buildTeamPreviewActions(view, [], 'es');
    const { lastFrame } = render(
      <BattleBoard view={view} actions={actions} cursor={0} armed={null} teamOrder={[]} width={BOARD_W} lang="es" />,
    );
    const out = strip(lastFrame() ?? '');
    expect(out).toContain('Vista previa de equipo');
    expect(out).toContain('Enter añade al orden'); // la pista
    expect(out).toContain('orden por defecto'); // botón enviar cuando aún no elegí
    for (const name of ['Zapdos', 'Landorus', 'Kingambit', 'Amoonguss']) {
      expect(out).toContain(name);
    }
    // No aparece el separador de cambios (aquí no se cambia, se ordena).
    expect(out).not.toContain('cambiar');
  });

  it('con un lead elegido: lo muestra en el orden y lo saca de la lista', () => {
    const actions = buildTeamPreviewActions(view, [3], 'es'); // Kingambit (índice 3)
    const { lastFrame } = render(
      <BattleBoard view={view} actions={actions} cursor={0} armed={null} teamOrder={['Kingambit']} width={BOARD_W} lang="es" />,
    );
    const out = strip(lastFrame() ?? '');
    expect(out).toContain('Orden de salida: Kingambit');
    expect(out).toContain('Enviar este orden');
    // Kingambit ya está elegido: solo queda una vez (en la línea de orden), no
    // como opción seleccionable.
    expect(out.match(/Kingambit/g)?.length).toBe(1);
  });
});

describe('BattleBoard · singles (regresión)', () => {
  const view = singlesView();
  const actions = buildActions(view, 'es');
  const { lastFrame } = render(
    <BattleBoard view={view} actions={actions} cursor={0} armed={null} doubles={null} width={BOARD_W} lang="es" />,
  );
  const out = strip(lastFrame() ?? '');

  it('un solo activo por bando, sin numeración de hueco', () => {
    expect(out).toContain('Zapdos');
    expect(out).toContain('Gyarados');
    expect(out).not.toContain('①');
    expect(out).not.toContain('Hueco');
  });

  it('sigue mostrando el menú de acciones normal', () => {
    expect(out).toContain('Thunderbolt');
    expect(out).toContain('ACCIONES');
  });
});

describe('BattleBoard · singles confirmación y espera', () => {
  const view = singlesView();
  const confirmBtn: Action[] = [
    { kind: 'move', name: '✔ Confirmar y enviar', detail: '', command: '', choice: '', disabled: false },
  ];

  it('muestra la jugada elegida antes de enviarla', () => {
    const { lastFrame } = render(
      <BattleBoard view={view} actions={confirmBtn} cursor={0} armed={null} confirmLabel="Thunderbolt" width={BOARD_W} lang="es" />,
    );
    const out = strip(lastFrame() ?? '');
    expect(out).toContain('Vas a usar: Thunderbolt');
    expect(out).toContain('Confirmar y enviar');
  });

  it('tras enviar, muestra que espera al rival (no el menú)', () => {
    const { lastFrame } = render(
      <BattleBoard view={view} actions={buildActions(view, 'es')} cursor={0} armed={null} sent width={BOARD_W} lang="es" />,
    );
    const out = strip(lastFrame() ?? '');
    expect(out).toContain('Esperando al rival');
    expect(out).not.toContain('Thunderbolt'); // el menú ya no se muestra
  });
});
