import { Box, Text } from 'ink';
import type { Action, BattleView, MonView } from '../battle/battle';
import type { ParsedMessage } from '../protocol/message';

const BAR = 14;

function hpColor(ratio: number): string {
  if (ratio > 0.5) return 'green';
  if (ratio > 0.2) return 'yellow';
  return 'red';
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
  log,
}: {
  view: BattleView;
  actions: Action[];
  cursor: number;
  log: ParsedMessage[];
}) {
  const firstSwitch = actions.findIndex((a) => a.kind === 'switch');
  return (
    <Box flexDirection="column">
      <Box justifyContent="space-between">
        <Text dimColor>rival</Text>
        <Text dimColor>turno {view.turn}</Text>
      </Box>
      <Mon mon={view.foe.active} />

      <Box marginTop={1}>
        <Text dimColor>tú</Text>
      </Box>
      <Mon mon={view.me.active} />

      <Box marginTop={1} flexDirection="column">
        {view.waiting ? (
          <Text dimColor>Esperando al rival…</Text>
        ) : actions.length === 0 ? (
          <Text dimColor>—</Text>
        ) : (
          actions.map((a, i) => (
            <Box key={i} flexDirection="column">
              {i === firstSwitch ? <Text dimColor>── cambiar ──</Text> : null}
              <Text color={i === cursor ? 'cyan' : undefined} dimColor={a.disabled}>
                {i === cursor ? '▶ ' : '  '}
                {a.name} <Text dimColor>{a.detail}</Text>
              </Text>
            </Box>
          ))
        )}
      </Box>

      {log.length > 0 ? (
        <Box marginTop={1} flexDirection="column">
          {log.slice(-5).map((m, i) => (
            <Text key={i} wrap="truncate-end" dimColor>
              {m.body}
            </Text>
          ))}
        </Box>
      ) : null}
    </Box>
  );
}
