import { Box, Text } from 'ink';
import type { Action, BattleView, MonView, RevealedMon } from '../battle/battle';
import { effTag, hpColor, Panel, statusColor, typeColor } from './theme';

const BAR = 12;

export interface BattleResult {
  outcome: 'win' | 'loss' | 'tie';
  winner: string;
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

function TypeLine({ types }: { types: string[] }) {
  if (types.length === 0) return null;
  return (
    <Text>
      {types.map((t, i) => (
        <Text key={t}>
          {i > 0 ? <Text dimColor>/</Text> : null}
          <Text color={typeColor(t)}>{t}</Text>
        </Text>
      ))}
    </Text>
  );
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
  const pct = Math.round(ratio * 100);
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
        {mon.status ? <Text color={statusColor(mon.status)}> [{mon.status}]</Text> : null}
        {mon.tera ? <Text color="magentaBright"> Tera {mon.tera}</Text> : null}
        {mon.boosts ? <Text color="yellow"> {mon.boosts}</Text> : null}
      </Text>
      {mon.types.length > 0 || mon.speed != null || mon.speedRange ? (
        <Text>
          <TypeLine types={mon.types} />
          {mon.speed != null ? (
            <Text color="blue">{mon.types.length ? '  ' : ''}Vel {mon.speed}</Text>
          ) : mon.speedRange ? (
            <Text color="blue">
              {mon.types.length ? '  ' : ''}Vel {mon.speedRange.min}-{mon.speedRange.max}
            </Text>
          ) : null}
        </Text>
      ) : null}
      {mon.fainted ? (
        <Text color="red">debilitado</Text>
      ) : (
        <Text>
          <Text color={hpColor(ratio)}>{'█'.repeat(filled)}</Text>
          <Text dimColor>{'░'.repeat(BAR - filled)}</Text>
          <Text color={hpColor(ratio)}> {pct}%</Text>
          {mon.maxhp > 0 && mon.maxhp !== 100 ? (
            <Text dimColor>
              {' '}
              {mon.hp}/{mon.maxhp}
            </Text>
          ) : null}
        </Text>
      )}
      {!mon.fainted && (mon.ability || mon.item || (mon.teraType && !mon.tera)) ? (
        <Text wrap="truncate-end">
          {mon.ability ? <Text color="green">{mon.ability}</Text> : null}
          {mon.ability && mon.item ? <Text dimColor> · </Text> : null}
          {mon.item ? <Text color="cyan">@{mon.item}</Text> : null}
          {mon.teraType && !mon.tera && (mon.ability || mon.item) ? (
            <Text dimColor> · </Text>
          ) : null}
          {mon.teraType && !mon.tera ? (
            <Text color="magenta">Tera {mon.teraType}</Text>
          ) : null}
        </Text>
      ) : null}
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

function Gimmicks({ view, armed }: { view: BattleView; armed?: string | null }) {
  if (view.gimmicks.length === 0 || view.forceSwitch || view.teamPreview) {
    return null;
  }
  return (
    <Text>
      <Text dimColor>mecánica </Text>
      {view.gimmicks.map((g, i) => {
        const on = armed === g.keyword;
        return (
          <Text key={g.keyword}>
            {i > 0 ? <Text dimColor> · </Text> : null}
            <Text
              color={on ? 'black' : 'magentaBright'}
              backgroundColor={on ? 'magentaBright' : undefined}
              bold={on}
            >
              [{g.key}] {g.label}
            </Text>
          </Text>
        );
      })}
    </Text>
  );
}

function Menu({
  view,
  actions,
  cursor,
  armed,
}: {
  view: BattleView;
  actions: Action[];
  cursor: number;
  armed?: string | null;
}) {
  if (view.waiting) return <Text dimColor>Esperando al rival…</Text>;
  if (actions.length === 0) return <Text dimColor>—</Text>;
  const firstSwitch = actions.findIndex((a) => a.kind === 'switch');
  // Ancho de la columna de nombres para alinear PP/efectividad y datos.
  const nameW = Math.min(16, Math.max(1, ...actions.map((a) => a.name.length)));
  return (
    <Box flexDirection="column">
      {view.teamPreview ? <Text color="yellow">Vista previa de equipo</Text> : null}
      {view.forceSwitch ? <Text color="yellow">¡Debes cambiar!</Text> : null}
      {!view.singles ? <Text dimColor>(dobles: soporte limitado)</Text> : null}
      <Gimmicks view={view} armed={armed} />
      {actions.map((a, i) => (
        <Box key={a.command} flexDirection="column">
          {i === firstSwitch && firstSwitch > 0 ? (
            <Text dimColor>── cambiar ──</Text>
          ) : null}
          <Text color={i === cursor ? 'cyan' : undefined} dimColor={a.disabled}>
            {i === cursor ? '▶ ' : '  '}
            {a.name.padEnd(nameW)}
            {a.detail ? (
              <Text dimColor> {a.kind === 'move' ? a.detail.padStart(5) : a.detail}</Text>
            ) : null}
            {a.kind === 'move' && a.effect != null ? (
              <Text color={effTag(a.effect).color}> {effTag(a.effect).label}</Text>
            ) : null}
          </Text>
          {i === cursor && a.kind === 'switch' && (a.ability || a.item || a.tera) ? (
            <Text wrap="truncate-end">
              {'  ↳ '}
              {a.ability ? <Text color="green">{a.ability}</Text> : null}
              {a.ability && a.item ? <Text dimColor> · </Text> : null}
              {a.item ? <Text color="cyan">@{a.item}</Text> : null}
              {a.tera && (a.ability || a.item) ? <Text dimColor> · </Text> : null}
              {a.tera ? <Text color="magenta">Tera {a.tera}</Text> : null}
            </Text>
          ) : null}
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
  armed,
  width,
}: {
  view: BattleView;
  actions: Action[];
  cursor: number;
  result?: BattleResult;
  armed?: string | null;
  width?: number;
}) {
  return (
    <Box flexDirection="column" width={width}>
      <Box width={width} justifyContent="space-between" paddingX={1}>
        <Text dimColor>turno {view.turn}</Text>
        <FieldLine field={view.field} />
      </Box>

      <Panel
        title="RIVAL"
        titleColor="red"
        width={width}
        right={view.foe.rating ? `ELO ${view.foe.rating}` : undefined}
      >
        <Mon mon={view.foe.active} />
        <Conditions list={view.foe.conditions} />
        <TeamLine revealed={view.foe.revealed} unknown={view.foe.unknown} />
      </Panel>

      <Panel
        title="TÚ"
        titleColor="cyan"
        width={width}
        right={view.me.rating ? `ELO ${view.me.rating}` : undefined}
      >
        <Mon mon={view.me.active} />
        <Conditions list={view.me.conditions} />
        <TeamLine revealed={view.me.revealed} unknown={view.me.unknown} />
      </Panel>

      <Panel title={result ? 'RESULTADO' : 'ACCIONES'} width={width}>
        {result ? (
          <ResultBanner result={result} />
        ) : (
          <Menu view={view} actions={actions} cursor={cursor} armed={armed} />
        )}
      </Panel>
    </Box>
  );
}
