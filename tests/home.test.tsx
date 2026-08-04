import { describe, it, expect } from 'vitest';
import { render } from 'ink-testing-library';
import { Box } from 'ink';
import { Home } from '../src/ui/Home';
import { buildHomeItems } from '../src/ui/App';
import type { Action } from '../src/battle/battle';
import type { FormatSection } from '../src/protocol/formats';

const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');

// Una categoría con un formato que necesita equipo (OU), desplegada.
const sections: FormatSection[] = [
  {
    name: 'Singles',
    formats: [
      {
        name: 'OU',
        fullName: '[Gen 9] OU',
        id: 'gen9ou',
        quickSearch: false,
        needsTeam: true,
        challengeOnly: false,
      },
    ],
  },
];
const expanded = new Set(['Singles']);

function ouItem(challengeTo: string | null, teamFormats: Set<string>): Action {
  const items = buildHomeItems(
    sections,
    [],
    expanded,
    {},
    challengeTo,
    null,
    'es',
    teamFormats,
    true,
  );
  return items.find((i) => i.name === 'OU')!;
}

describe('buildHomeItems · formatos con equipo', () => {
  it('sin equipo guardado, OU queda deshabilitado', () => {
    const ou = ouItem(null, new Set());
    expect(ou.disabled).toBe(true);
    expect(ou.detail).toBe('equipo');
    expect(ou.pick).toBeUndefined();
  });

  it('con equipo, OU se habilita y abre el selector para buscar', () => {
    const ou = ouItem(null, new Set(['gen9ou']));
    expect(ou.disabled).toBe(false);
    expect(ou.command).toBe(''); // no envía comando: abre el selector
    expect(ou.pick).toMatchObject({ intent: 'search', formatId: 'gen9ou' });
  });

  it('retando, el selector hereda el usuario y la intención de reto', () => {
    const ou = ouItem('Rafa', new Set(['gen9ou']));
    expect(ou.pick).toMatchObject({
      intent: 'challenge',
      formatId: 'gen9ou',
      user: 'Rafa',
    });
  });
});

describe('Home · selector de equipo', () => {
  const teamItems: Action[] = [
    {
      kind: 'search',
      name: 'Mi OU',
      detail: 'Great Tusk, Gholdengo',
      command: '',
      disabled: false,
      teamId: 'mi-ou',
    },
  ];
  const { lastFrame } = render(
    <Box width={62}>
      <Home
        items={teamItems}
        cursor={0}
        username="Yo"
        searching={[]}
        pickTeam="Elige equipo para [Gen 9] OU · Esc cancela"
        lang="es"
      />
    </Box>,
  );
  const out = strip(lastFrame() ?? '');

  it('muestra el banner de elegir equipo y las opciones', () => {
    expect(out).toContain('Elige equipo para [Gen 9] OU');
    expect(out).toContain('Mi OU');
    expect(out).toContain('Great Tusk, Gholdengo');
  });
});
