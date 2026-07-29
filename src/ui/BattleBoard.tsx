import { Box, Text } from 'ink';
import type { Action, BattleView, MonView } from '../battle/battle';

const BAR = 14;

function hpColor(ratio: number): string {
  if (ratio > 0.5) return 'green';
  if (ratio > 0.2) return 'yellow';
  return 'red';
}

function weatherColor(w: string): string {
  if (w === 'Sol' || w === 'Sol intenso' || w === 'Arena') return 'yellow';
  if (w === 'Lluvia' || w === 'Diluvio') return 'blue';
  if (w === 'Nieve' || w === 'Granizo') return 'cyan';
  return 'white';
}

function FieldLine({ field }: { field: BattleView['field'] }) {
  const parts: Array<{ t: string; c: string }> = [];
  if (field.weather) parts.push({ t: field.weather, c: weatherColor(field.weather) });
  if (field.terrain) parts.push({ t: field.terrain, c: 'green' });
  for (const r of field.rooms) parts.push({ t: r, c: 'magenta' });
  if (parts.length === 0) return null;
  return (
    <Box>
      {parts.map((p, i) => (
        <Text key={i}>
          {i > 0 ? <Text dimColor> · </Text> : null}
          <Text color={p.c}>{p.t}</Text>
        </Text>
      ))}
    </Box>
  );
}

function Conditions({ list }: { list: string[] }) {
  if (list.length === 0) {
    return null;
  }
  return <Text color="redBright">▲ {list.join(' · ')}</Text>;
}

function Mon({ mon }: { mon?: MonView }) {
  if (!mon) {
    return <Text dimColor>—</Text>;
  }
  const ratio = mon.maxhp > 0 ? Math.max(0, Math.min(1, mon.hp / mon.maxhp)) : 0;
  const filled = Math.round(ratio * BAR);
  return (
    <Box flexDirection="column">
      <Text>
        <Text bold>{mon.name}</Text> <Text dimColor>Nv{mon.level}</Text>
        {mon.speed != null ? (
          <Text color="blue"> Vel {mon.speed}</Text>
        ) : mon.speedRange ? (
          <Text color="blue">
            {' '}
            Vel {mon.speedRange.min}-{mon.speedRange.max}
          </Text>
        ) : null}
        {mon.status ? <Text color="magenta"> [{mon.status}]</Text> : null}
        {mon.boosts ? <Text color="yellow"> {mon.boosts}</Text> : null}
      </Text>
      {mon.fainted ? (
        <Text color="red">debilitado</Text>
      ) : (
        <Text>
          <Text color={hpColor(ratio)}>{'█'.repeat(filled)}</Text>
          <Text dimColor>{'░'.repeat(BAR - filled)}</Text>
          <Text dimColor>
            {' '}
            {mon.hp}/{mon.maxhp}
          </Text>
        </Text>
      )}
    </Box>
  );
}

export function BattleBoard({
  view,
  actions,
  cursor,
}: {
  view: BattleView;
  actions: Action[];
  cursor: number;
}) {
  const firstSwitch = actions.findIndex((a) => a.kind === 'switch');
  return (
    <Box flexDirection="column">
      <FieldLine field={view.field} />

      <Box justifyContent="space-between">
        <Text dimColor>rival</Text>
        <Text dimColor>turno {view.turn}</Text>
      </Box>
      <Mon mon={view.foe.active} />
      <Conditions list={view.foe.conditions} />

      <Box marginTop={1}>
        <Text dimColor>tú</Text>
      </Box>
      <Mon mon={view.me.active} />
      <Conditions list={view.me.conditions} />

      <Box marginTop={1} flexDirection="column">
        {view.waiting ? (
          <Text dimColor>Esperando al rival…</Text>
        ) : actions.length === 0 ? (
          <Text dimColor>—</Text>
        ) : (
          <Box flexDirection="column">
            {view.forceSwitch ? <Text color="yellow">¡Debes cambiar!</Text> : null}
            {actions.map((a, i) => (
              <Box key={i} flexDirection="column">
                {i === firstSwitch && firstSwitch > 0 ? (
                  <Text dimColor>── cambiar ──</Text>
                ) : null}
                <Text color={i === cursor ? 'cyan' : undefined} dimColor={a.disabled}>
                  {i === cursor ? '▶ ' : '  '}
                  {a.name} <Text dimColor>{a.detail}</Text>
                </Text>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
}
