import { Box, Text } from 'ink';
import type { BattleView, MonView, TeamMon } from '../battle/battle';
import type { ParsedMessage } from '../protocol/message';

const BAR_WIDTH = 16;

function hpColor(ratio: number): string {
  if (ratio > 0.5) return 'green';
  if (ratio > 0.2) return 'yellow';
  return 'red';
}

function HpBar({ hp, maxhp }: { hp: number; maxhp: number }) {
  const ratio = maxhp > 0 ? Math.max(0, Math.min(1, hp / maxhp)) : 0;
  const filled = Math.round(ratio * BAR_WIDTH);
  return (
    <Text>
      <Text color={hpColor(ratio)}>{'█'.repeat(filled)}</Text>
      <Text dimColor>{'░'.repeat(BAR_WIDTH - filled)}</Text>
      <Text>
        {' '}
        {hp}/{maxhp}
      </Text>
    </Text>
  );
}

function Mon({ mon }: { mon?: MonView }) {
  if (!mon) {
    return <Text dimColor>—</Text>;
  }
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
        <HpBar hp={mon.hp} maxhp={mon.maxhp} />
      )}
    </Box>
  );
}

function Team({ team }: { team: TeamMon[] }) {
  if (team.length === 0) {
    return <Text dimColor>—</Text>;
  }
  return (
    <>
      {team.map((t) => (
        <Text key={t.index} dimColor={t.fainted}>
          <Text color={t.active ? 'green' : 'cyan'}>
            {t.active ? '❯' : ' '}
            {t.index}
          </Text>{' '}
          {t.name}
          {t.fainted ? (
            <Text color="red"> ✗</Text>
          ) : (
            <Text dimColor>
              {' '}
              {t.hp}/{t.maxhp}
            </Text>
          )}
          {t.status ? <Text color="magenta"> {t.status}</Text> : null}
          {t.speed != null ? <Text dimColor> v{t.speed}</Text> : null}
        </Text>
      ))}
    </>
  );
}

export function BattleBoard({
  title,
  view,
  log,
}: {
  title: string;
  view: BattleView;
  log: ParsedMessage[];
}) {
  return (
    <Box flexDirection="column" flexGrow={1}>
      <Box justifyContent="space-between" paddingX={1}>
        <Text bold color="cyan">
          {title}
        </Text>
        <Text dimColor>turno {view.turn}</Text>
      </Box>

      <Box
        flexDirection="column"
        borderStyle="round"
        borderColor="gray"
        paddingX={1}
      >
        <Box justifyContent="flex-end">
          <Mon mon={view.foe.active} />
        </Box>
        <Box marginTop={1}>
          <Mon mon={view.me.active} />
        </Box>
      </Box>

      <Box>
        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor="gray"
          paddingX={1}
          width={38}
        >
          <Text bold dimColor>
            MOVIMIENTOS
          </Text>
          {view.forceSwitch ? (
            <Text color="yellow">Cambia: /choose switch N</Text>
          ) : view.waiting ? (
            <Text dimColor>Esperando al rival…</Text>
          ) : view.moves.length === 0 ? (
            <Text dimColor>—</Text>
          ) : (
            view.moves.map((m, i) => (
              <Text key={i} dimColor={m.disabled}>
                <Text color="cyan">{i + 1} </Text>
                {m.name} <Text dimColor>{m.pp}/{m.maxpp}</Text>
              </Text>
            ))
          )}

          <Box marginTop={1}>
            <Text bold dimColor>
              EQUIPO{' '}
            </Text>
            <Text dimColor>(/choose switch N)</Text>
          </Box>
          <Team team={view.team} />
        </Box>

        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor="gray"
          paddingX={1}
          flexGrow={1}
        >
          <Text bold dimColor>
            LOG
          </Text>
          {log.slice(-10).map((m, i) => (
            <Text key={i} wrap="truncate-end">
              {m.body}
            </Text>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
