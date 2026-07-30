import { Box, Text } from 'ink';
import type { Action, BattleView, MonView, RevealedMon } from '../battle/battle';

const BAR = 14;

export interface BattleResult {
  outcome: 'win' | 'loss' | 'tie';
  winner: string;
}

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
        <Text key={p.t}>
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

// Revelados (nombre; tachado si debilitado) + ○ por cada uno aún desconocido.
function TeamLine({ revealed, unknown }: { revealed: RevealedMon[]; unknown: number }) {
  if (revealed.length === 0 && unknown === 0) {
    return null;
  }
  return (
    <Text wrap="wrap">
      {revealed.map((r, i) => (
        <Text key={i}>
          {i > 0 ? ' · ' : ''}
          <Text dimColor={r.fainted} strikethrough={r.fainted}>
            {r.name}
          </Text>
        </Text>
      ))}
      {unknown > 0 ? (
        <Text dimColor>
          {revealed.length > 0 ? '  ' : ''}
          {'○'.repeat(unknown)}
        </Text>
      ) : null}
    </Text>
  );
}

function Mon({ mon }: { mon?: MonView }) {
  if (!mon) {
    return <Text dimColor>—</Text>;
  }
  const ratio = mon.maxhp > 0 ? Math.max(0, Math.min(1, mon.hp / mon.maxhp)) : 0;
  // 0 HP -> barra vacía; cualquier HP>0 -> mínimo 1 bloque; lleno solo al 100%.
  const filled =
    mon.hp <= 0
      ? 0
      : mon.hp >= mon.maxhp
        ? BAR
        : Math.min(BAR - 1, Math.max(1, Math.round(ratio * BAR)));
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
        {mon.tera ? <Text color="magentaBright"> Tera {mon.tera}</Text> : null}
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

function ResultBanner({ result }: { result: BattleResult }) {
  const label =
    result.outcome === 'win'
      ? '★ GANASTE'
      : result.outcome === 'loss'
        ? '✕ PERDISTE'
        : '= EMPATE';
  const color =
    result.outcome === 'win' ? 'green' : result.outcome === 'loss' ? 'red' : 'yellow';
  return (
    <Box flexDirection="column">
      <Text bold color={color}>
        {label}
      </Text>
      {result.winner ? <Text dimColor>Ganó {result.winner}</Text> : null}
      <Text dimColor>Ctrl+W para cerrar</Text>
    </Box>
  );
}

function Menu({
  view,
  actions,
  cursor,
}: {
  view: BattleView;
  actions: Action[];
  cursor: number;
}) {
  if (view.waiting) return <Text dimColor>Esperando al rival…</Text>;
  if (actions.length === 0) return <Text dimColor>—</Text>;
  const firstSwitch = actions.findIndex((a) => a.kind === 'switch');
  return (
    <Box flexDirection="column">
      {view.teamPreview ? <Text color="yellow">Vista previa de equipo</Text> : null}
      {view.forceSwitch ? <Text color="yellow">¡Debes cambiar!</Text> : null}
      {!view.singles ? <Text dimColor>(dobles: soporte limitado)</Text> : null}
      {actions.map((a, i) => (
        <Box key={a.command} flexDirection="column">
          {i === firstSwitch && firstSwitch > 0 ? (
            <Text dimColor>── cambiar ──</Text>
          ) : null}
          <Text color={i === cursor ? 'cyan' : undefined} dimColor={a.disabled}>
            {i === cursor ? '▶ ' : '  '}
            {a.name} <Text dimColor>{a.detail}</Text>
          </Text>
          {i === cursor && a.kind === 'switch' && a.moves && a.moves.length > 0 ? (
            <Text dimColor wrap="wrap">
              {'  ↳ '}
              {a.moves.join(', ')}
            </Text>
          ) : null}
        </Box>
      ))}
      {!view.canSwitch && !view.forceSwitch && !view.teamPreview ? (
        <Text dimColor>(no puedes cambiar)</Text>
      ) : null}
    </Box>
  );
}

export function BattleBoard({
  view,
  actions,
  cursor,
  result,
  timer,
}: {
  view: BattleView;
  actions: Action[];
  cursor: number;
  result?: BattleResult;
  timer?: { on: boolean; text: string };
}) {
  return (
    <Box flexDirection="column">
      <FieldLine field={view.field} />
      {timer?.on ? (
        <Text color="yellow" wrap="truncate-end">
          timer · {timer.text}
        </Text>
      ) : null}

      <Box justifyContent="space-between">
        <Text dimColor>rival</Text>
        <Text dimColor>turno {view.turn}</Text>
      </Box>
      <Mon mon={view.foe.active} />
      <Conditions list={view.foe.conditions} />
      <TeamLine revealed={view.foe.revealed} unknown={view.foe.unknown} />

      <Box marginTop={1}>
        <Text dimColor>tú</Text>
      </Box>
      <Mon mon={view.me.active} />
      <Conditions list={view.me.conditions} />
      <TeamLine revealed={view.me.revealed} unknown={view.me.unknown} />

      <Box marginTop={1} flexDirection="column">
        {result ? (
          <ResultBanner result={result} />
        ) : (
          <Menu view={view} actions={actions} cursor={cursor} />
        )}
      </Box>
    </Box>
  );
}
