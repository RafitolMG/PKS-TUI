import { Box, Text } from 'ink';
import type {
  Action,
  BaseStats,
  BattleView,
  Gimmick,
  MonView,
  RevealedMon,
} from '../battle/battle';
import { t, type Dict, type Lang } from '../i18n';
import { effTag, hpColor, Panel, statColor, statusColor, typeColor } from './theme';

const BAR = 12;

// Contexto de la elección hueco a hueco en dobles, que la App va rellenando.
export interface DoublesCtx {
  slot: number; // hueco actual (0-based)
  total: number; // nº de huecos a decidir
  monName: string; // nombre del activo del hueco actual
  targeting: boolean; // se está eligiendo objetivo del movimiento
  confirming: boolean; // todos los huecos decididos, revisando antes de enviar
  chosen: (string | null)[]; // etiqueta legible ya elegida por hueco (o null)
  gimmicks: Gimmick[]; // mecánicas del hueco actual
}

// Marcador de hueco (①②) para distinguir los dos activos en dobles.
const SLOT_MARK = ['①', '②', '③'];

// Stats base de la especie (los de wikidex), en una línea compacta y coloreada
// por magnitud. El valor no depende de IVs/EVs: es público y fijo por especie.
function StatLine({ stats, L }: { stats: BaseStats; L: Dict }) {
  const vals = [stats.hp, stats.atk, stats.def, stats.spa, stats.spd, stats.spe];
  return (
    <Text wrap="truncate-end">
      <Text dimColor>{L.base} </Text>
      {vals.map((v, i) => (
        <Text key={i}>
          {i > 0 ? ' ' : ''}
          <Text dimColor>{L.statShort[i]}</Text>
          <Text color={statColor(v)}>{v}</Text>
        </Text>
      ))}
    </Text>
  );
}

export interface BattleResult {
  outcome: 'win' | 'loss' | 'tie';
  winner: string;
}

// Reconoce las etiquetas de clima en ambos idiomas para colorearlas igual.
function weatherColor(w: string): string {
  if (['Sol', 'Sol intenso', 'Arena', 'Sun', 'Harsh Sun', 'Sand'].includes(w)) return 'yellow';
  if (['Lluvia', 'Diluvio', 'Rain', 'Heavy Rain'].includes(w)) return 'blue';
  if (['Nieve', 'Granizo', 'Snow', 'Hail'].includes(w)) return 'cyan';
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
// En mi equipo (own), atenúo los que el rival ya ha visto.
function TeamLine({
  revealed,
  unknown,
  own,
}: {
  revealed: RevealedMon[];
  unknown: number;
  own?: boolean;
}) {
  if (revealed.length === 0 && unknown === 0) {
    return null;
  }
  return (
    <Text wrap="wrap">
      {revealed.map((r, i) => (
        <Text key={i}>
          {i > 0 ? ' · ' : ''}
          <Text dimColor={r.fainted || (own && r.seen)} strikethrough={r.fainted}>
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

function Mon({ mon, L, slot }: { mon?: MonView; L: Dict; slot?: number }) {
  const mark = slot != null ? `${SLOT_MARK[slot - 1] ?? slot} ` : '';
  if (!mon) {
    return (
      <Text dimColor>
        {mark}—
      </Text>
    );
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
        {mark ? <Text dimColor>{mark}</Text> : null}
        <Text bold>{mon.name}</Text> <Text dimColor>Nv{mon.level}</Text>
        {mon.status ? <Text color={statusColor(mon.status)}> [{mon.status}]</Text> : null}
        {mon.tera ? <Text color="magentaBright"> Tera {mon.tera}</Text> : null}
        {mon.boosts ? <Text color="yellow"> {mon.boosts}</Text> : null}
      </Text>
      {mon.types.length > 0 || mon.speed != null || mon.speedRange ? (
        <Text>
          <TypeLine types={mon.types} />
          {mon.speed != null ? (
            <Text color="blue">
              {mon.types.length ? '  ' : ''}
              {L.spd} {mon.speed}
            </Text>
          ) : mon.speedRange ? (
            <Text color="blue">
              {mon.types.length ? '  ' : ''}
              {L.spd} {mon.speedRange.min}-{mon.speedRange.max}
            </Text>
          ) : null}
        </Text>
      ) : null}
      {mon.fainted ? (
        <Text color="red">{L.fainted}</Text>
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
      {!mon.fainted && (mon.ability || mon.item) ? (
        <Text wrap="truncate-end">
          {mon.ability ? <Text color="green">{mon.ability}</Text> : null}
          {mon.ability && mon.item ? <Text dimColor> · </Text> : null}
          {mon.item ? <Text color="cyan">@{mon.item}</Text> : null}
        </Text>
      ) : null}
      {mon.baseStats ? <StatLine stats={mon.baseStats} L={L} /> : null}
    </Box>
  );
}

// Uno o dos Pokémon activos (dobles). Con dos, se numeran ①② y se separan con
// una línea fina para leerlos por hueco.
function ActiveMons({ list, L }: { list: (MonView | undefined)[]; L: Dict }) {
  if (list.length === 0) return <Text dimColor>—</Text>;
  const multi = list.length > 1;
  return (
    <Box flexDirection="column">
      {list.map((m, i) => (
        <Box key={i} flexDirection="column">
          {multi && i > 0 ? <Text dimColor>·····</Text> : null}
          <Mon mon={m} L={L} slot={multi ? i + 1 : undefined} />
        </Box>
      ))}
    </Box>
  );
}

function ResultBanner({ result, L }: { result: BattleResult; L: Dict }) {
  const label =
    result.outcome === 'win' ? L.won : result.outcome === 'loss' ? L.lost : L.tie;
  const color =
    result.outcome === 'win' ? 'green' : result.outcome === 'loss' ? 'red' : 'yellow';
  return (
    <Box flexDirection="column">
      <Text bold color={color}>
        {label}
      </Text>
      {result.winner ? <Text dimColor>{L.winner(result.winner)}</Text> : null}
      <Text dimColor>{L.closeBanner}</Text>
    </Box>
  );
}

function GimmickList({
  gimmicks,
  armed,
  L,
}: {
  gimmicks: Gimmick[];
  armed?: string | null;
  L: Dict;
}) {
  if (gimmicks.length === 0) return null;
  return (
    <Text>
      <Text dimColor>{L.gimmick} </Text>
      {gimmicks.map((g, i) => {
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

function Gimmicks({ view, armed, L }: { view: BattleView; armed?: string | null; L: Dict }) {
  if (view.forceSwitch || view.teamPreview) return null;
  return <GimmickList gimmicks={view.gimmicks} armed={armed} L={L} />;
}

// Resumen de la jugada de dobles: una línea por hueco con el Pokémon y la acción
// elegida por su nombre. El hueco que se está decidiendo se marca ▶ "eligiendo…".
function ChosenSummary({
  view,
  ctx,
  L,
}: {
  view: BattleView;
  ctx: DoublesCtx;
  L: Dict;
}) {
  return (
    <Box flexDirection="column">
      {ctx.chosen.map((label, i) => {
        const name = view.me.active[i]?.name ?? `${i + 1}`;
        const current = i === ctx.slot && !ctx.confirming;
        const shown = label ?? (current ? L.choosing : L.noAction);
        return (
          <Text
            key={i}
            wrap="truncate-end"
            color={current ? 'cyan' : label && label !== L.noAction ? 'green' : undefined}
            dimColor={!current && (!label || label === L.noAction)}
          >
            {current ? '▶ ' : '  '}
            {SLOT_MARK[i] ?? i + 1} {name}: {shown}
          </Text>
        );
      })}
    </Box>
  );
}

function Menu({
  view,
  actions,
  cursor,
  armed,
  doubles,
  confirmLabel,
  sent,
  teamOrder,
  L,
}: {
  view: BattleView;
  actions: Action[];
  cursor: number;
  armed?: string | null;
  doubles?: DoublesCtx | null;
  confirmLabel?: string | null;
  sent?: boolean;
  teamOrder?: string[];
  L: Dict;
}) {
  // Ya envié la jugada (o el servidor espera al rival): no hay nada que elegir.
  if (sent || view.waiting) return <Text dimColor>{L.waiting}</Text>;
  if (actions.length === 0) return <Text dimColor>—</Text>;
  const firstSwitch = actions.findIndex((a) => a.kind === 'switch');
  // Ancho de la columna de nombres para alinear PP/efectividad y datos.
  const nameW = Math.min(16, Math.max(1, ...actions.map((a) => a.name.length)));
  return (
    <Box flexDirection="column">
      {doubles ? (
        <>
          <Text dimColor>{L.doubles}</Text>
          <ChosenSummary view={view} ctx={doubles} L={L} />
          {doubles.confirming ? (
            <Text color="green">{L.confirmPrompt}</Text>
          ) : doubles.targeting ? (
            <Text color="cyan">{L.chooseTarget}</Text>
          ) : (
            <GimmickList gimmicks={doubles.gimmicks} armed={armed} L={L} />
          )}
        </>
      ) : (
        <>
          {view.teamPreview ? (
            <>
              <Text color="yellow">{L.teamPreview}</Text>
              {teamOrder && teamOrder.length > 0 ? (
                <Text color="cyan" wrap="truncate-end">{L.teamOrderLabel(teamOrder.join(', '))}</Text>
              ) : null}
              <Text dimColor>{L.teamPreviewHint}</Text>
            </>
          ) : null}
          {view.forceSwitch ? <Text color="yellow">{L.mustSwitch}</Text> : null}
          {confirmLabel ? (
            <Text color="green">{L.confirmSingle(confirmLabel)}</Text>
          ) : (
            <Gimmicks view={view} armed={armed} L={L} />
          )}
        </>
      )}
      {actions.map((a, i) => (
        <Box key={i} flexDirection="column">
          {!doubles && !view.teamPreview && i === firstSwitch && firstSwitch > 0 ? (
            <Text dimColor>{L.switchSep}</Text>
          ) : null}
          {doubles && i === firstSwitch && firstSwitch > 0 && !doubles.targeting ? (
            <Text dimColor>{L.switchSep}</Text>
          ) : null}
          <Text color={i === cursor ? 'cyan' : undefined} dimColor={a.disabled}>
            {i === cursor ? '▶ ' : '  '}
            {a.name.padEnd(nameW)}
            {a.detail ? (
              <Text dimColor> {a.kind === 'move' ? a.detail.padStart(5) : a.detail}</Text>
            ) : null}
            {(a.kind === 'move' || a.kind === 'target') && a.effect != null ? (
              <Text color={effTag(a.effect).color}> {effTag(a.effect).label}</Text>
            ) : null}
            {a.kind === 'switch' && a.status ? (
              <Text color={statusColor(a.status)}> [{a.status}]</Text>
            ) : null}
          </Text>
          {i === cursor && a.kind === 'move' && a.category ? (
            <Text wrap="wrap">
              {'  ↳ '}
              {a.type ? <Text color={typeColor(a.type)}>{a.type}</Text> : null}
              <Text>
                {a.type ? ' ' : ''}
                {a.category}
              </Text>
              {a.power ? <Text dimColor> · {L.pow} {a.power}</Text> : null}
              <Text dimColor> · {L.acc} {a.accuracy != null ? a.accuracy : '—'}</Text>
              {a.priority ? (
                <Text color="yellow">
                  {` · ${L.prio} `}
                  {a.priority > 0 ? '+' : ''}
                  {a.priority}
                </Text>
              ) : null}
            </Text>
          ) : null}
          {i === cursor && a.kind === 'move' && a.desc ? (
            <Text dimColor wrap="wrap">
              {'  ↳ '}
              {a.desc}
            </Text>
          ) : null}
          {i === cursor &&
          a.kind === 'switch' &&
          ((a.types && a.types.length > 0) || a.ability || a.item || a.tera) ? (
            <Text wrap="wrap">
              {'  ↳ '}
              {a.types && a.types.length > 0 ? <TypeLine types={a.types} /> : null}
              {a.types && a.types.length > 0 && (a.ability || a.item || a.tera) ? (
                <Text dimColor> · </Text>
              ) : null}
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
          {i === cursor && a.kind === 'switch' && a.baseStats ? (
            <Box paddingLeft={2}>
              <StatLine stats={a.baseStats} L={L} />
            </Box>
          ) : null}
        </Box>
      ))}
      {!doubles && !confirmLabel && !view.canSwitch && !view.forceSwitch && !view.teamPreview ? (
        <Text dimColor>{L.cantSwitch}</Text>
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
  doubles,
  confirmLabel,
  sent,
  teamOrder,
  width,
  lang,
}: {
  view: BattleView;
  actions: Action[];
  cursor: number;
  result?: BattleResult;
  armed?: string | null;
  doubles?: DoublesCtx | null;
  confirmLabel?: string | null;
  sent?: boolean;
  teamOrder?: string[];
  width?: number;
  lang: Lang;
}) {
  const L = t(lang);
  return (
    <Box flexDirection="column" width={width}>
      <Box width={width} justifyContent="space-between" paddingX={1}>
        <Text dimColor>
          {L.turn} {view.turn}
        </Text>
        <FieldLine field={view.field} />
      </Box>

      <Panel
        title={L.foeTitle}
        titleColor="red"
        width={width}
        right={view.foe.rating ? `ELO ${view.foe.rating}` : undefined}
      >
        <ActiveMons list={view.foe.active} L={L} />
        <Conditions list={view.foe.conditions} />
        <TeamLine revealed={view.foe.revealed} unknown={view.foe.unknown} />
      </Panel>

      <Panel
        title={L.youTitle}
        titleColor="cyan"
        width={width}
        right={view.me.rating ? `ELO ${view.me.rating}` : undefined}
      >
        <ActiveMons list={view.me.active} L={L} />
        <Conditions list={view.me.conditions} />
        <TeamLine revealed={view.me.revealed} unknown={view.me.unknown} own />
      </Panel>

      <Panel title={result ? L.resultTitle : L.actionsTitle} width={width}>
        {result ? (
          <ResultBanner result={result} L={L} />
        ) : (
          <Menu
            view={view}
            actions={actions}
            cursor={cursor}
            armed={armed}
            doubles={doubles}
            confirmLabel={confirmLabel}
            sent={sent}
            teamOrder={teamOrder}
            L={L}
          />
        )}
      </Panel>
    </Box>
  );
}
