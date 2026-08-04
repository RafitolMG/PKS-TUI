import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { render } from 'ink-testing-library';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TeamsScreen } from '../src/ui/TeamsScreen';
import { addTeam, loadTeams, parseTeam } from '../src/teams/teams';
import type { FormatSection } from '../src/protocol/formats';

const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');

const formats: FormatSection[] = [
  {
    name: 'Singles',
    formats: [
      { name: 'Random Battle', fullName: '[Gen 9] Random Battle', id: 'gen9randombattle', quickSearch: true, needsTeam: false, challengeOnly: false },
      { name: 'OU', fullName: '[Gen 9] OU', id: 'gen9ou', quickSearch: false, needsTeam: true, challengeOnly: false },
      { name: 'UU', fullName: '[Gen 9] UU', id: 'gen9uu', quickSearch: false, needsTeam: true, challengeOnly: false },
    ],
  },
];

const TEAM = `Great Tusk @ Booster Energy
Ability: Protosynthesis
Tera Type: Ground
- Headlong Rush
- Close Combat

Gholdengo @ Choice Scarf
Ability: Good as Gold
Tera Type: Steel
- Make It Rain
- Shadow Ball`;

// Igual que App: mantiene los equipos en estado y recarga al cambiar.
function Harness() {
  const [teams, setTeams] = useState(loadTeams());
  return (
    <TeamsScreen
      teams={teams}
      formats={formats}
      width={60}
      rows={16}
      lang="es"
      onChange={() => setTeams(loadTeams())}
      onClose={() => {}}
    />
  );
}

beforeEach(() => {
  process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), 'pks-tscreen-'));
});

describe('TeamsScreen · lista', () => {
  it('muestra los equipos guardados con su formato y vista previa', () => {
    addTeam({ name: 'Mi OU', format: 'gen9ou', packed: parseTeam(TEAM).packed });
    const { lastFrame } = render(<Harness />);
    const out = strip(lastFrame() ?? '');
    expect(out).toContain('Importar equipo');
    expect(out).toContain('Mi OU');
    expect(out).toContain('[Gen 9] OU');
    expect(out).toContain('Great Tusk, Gholdengo');
  });
});

describe('TeamsScreen · importar pegando', () => {
  it('pega un equipo multilínea, lo nombra, elige formato y lo guarda', async () => {
    const { stdin, lastFrame } = render(<Harness />);
    const frame = () => strip(lastFrame() ?? '');

    // Enter en "Importar equipo" → paso de pegar.
    stdin.write('\r');
    await vi.waitFor(() => expect(frame()).toContain('Pega tu equipo'));

    // Bracketed paste: el equipo entero llega como un solo evento.
    stdin.write(`[200~${TEAM}[201~`);
    await vi.waitFor(() => expect(frame()).toContain('Nombre del equipo'));
    // El nombre se prefija con el primer Pokémon.
    expect(frame()).toContain('Great Tusk');

    // Enter acepta el nombre → elegir formato.
    stdin.write('\r');
    await vi.waitFor(() => expect(frame()).toContain('Elige el formato'));

    // Bajar a UU y confirmar.
    stdin.write('[B');
    await vi.waitFor(() => expect(frame()).toMatch(/▶ \[Gen 9\] UU/));
    stdin.write('\r');
    await vi.waitFor(() => {
      const saved = loadTeams();
      expect(saved).toHaveLength(1);
      expect(saved[0].format).toBe('gen9uu');
    });
    expect(frame()).toContain('Great Tusk');
  });
});
