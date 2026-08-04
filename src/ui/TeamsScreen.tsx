import { useState, type ReactElement } from 'react';
import { Box, Text, useInput, usePaste } from 'ink';
import { t, type Lang } from '../i18n';
import type { FormatSection, GameFormat } from '../protocol/formats';
import { Panel, typeColor } from './theme';
import {
  addTeam,
  exportText,
  parseTeam,
  removeTeam,
  renameTeam,
  unpackMons,
  TeamError,
  type ParsedMon,
  type ParsedTeam,
  type StoredTeam,
} from '../teams/teams';

// Pasos de la pantalla: la lista y el detalle de un equipo, y el flujo de
// importar (pegar → nombrar → elegir formato). Cada uno gestiona sus teclas.
type Step =
  | { name: 'list' }
  | { name: 'detail'; id: string }
  | { name: 'export'; id: string }
  | { name: 'paste' }
  | { name: 'nameInput'; parsed: ParsedTeam; buffer: string }
  | { name: 'formatPick'; parsed: ParsedTeam; teamName: string }
  | { name: 'renameInput'; id: string; buffer: string };

function monLine(m: ParsedMon): string {
  return m.item ? `${m.species} @ ${m.item}` : m.species;
}

export function TeamsScreen({
  teams,
  formats,
  width,
  rows,
  lang,
  onChange,
  onClose,
}: {
  teams: StoredTeam[];
  formats: FormatSection[];
  width: number;
  rows: number;
  lang: Lang;
  onChange: () => void;
  onClose: () => void;
}) {
  const L = t(lang);
  const [step, setStep] = useState<Step>({ name: 'list' });
  const [cursor, setCursor] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Formatos que se pueden asociar a un equipo: todos menos los de equipo
  // autogenerado (random). Se aplanan y se quitan duplicados por id.
  const formatOptions: GameFormat[] = [];
  const seenFmt = new Set<string>();
  for (const s of formats) {
    for (const f of s.formats) {
      if (!f.quickSearch && !seenFmt.has(f.id)) {
        seenFmt.add(f.id);
        formatOptions.push(f);
      }
    }
  }

  const go = (next: Step) => {
    setStep(next);
    setCursor(0);
    setError(null);
  };

  const formatName = (id: string): string =>
    formatOptions.find((f) => f.id === id)?.fullName ?? id ?? L.teamsFormatUnknown;

  // Pegar un equipo: solo activo en el paso de pegado. Llega el texto entero.
  usePaste((text) => {
    try {
      const parsed = parseTeam(text);
      go({ name: 'nameInput', parsed, buffer: parsed.suggestedName });
    } catch (e) {
      setError(e instanceof TeamError ? e.message : String(e));
    }
  }, { isActive: step.name === 'paste' });

  const listItems = teams.length; // + la fila de importar (índice 0)

  const move = (dir: number, total: number) =>
    setCursor((c) => Math.max(0, Math.min(total - 1, c + dir)));

  useInput((ch, key) => {
    // Entradas de texto (nombre / renombrar): acumulan el buffer.
    if (step.name === 'nameInput' || step.name === 'renameInput') {
      if (key.escape) {
        step.name === 'renameInput' ? go({ name: 'detail', id: step.id }) : go({ name: 'list' });
        return;
      }
      if (key.return) {
        const value = step.buffer.trim();
        if (step.name === 'nameInput') {
          go({ name: 'formatPick', parsed: step.parsed, teamName: value || step.parsed.suggestedName });
        } else {
          if (value) renameTeam(step.id, value);
          onChange();
          go({ name: 'detail', id: step.id });
        }
        return;
      }
      if (key.backspace || key.delete) {
        setStep({ ...step, buffer: step.buffer.slice(0, -1) });
        return;
      }
      if (ch && !key.ctrl && !key.meta) setStep({ ...step, buffer: step.buffer + ch });
      return;
    }

    if (key.escape) {
      if (step.name === 'list') return onClose();
      if (step.name === 'detail' || step.name === 'paste') return go({ name: 'list' });
      if (step.name === 'export') return go({ name: 'detail', id: step.id });
      if (step.name === 'formatPick') return go({ name: 'list' });
      return go({ name: 'list' });
    }

    if (step.name === 'list') {
      const total = listItems + 1; // importar + equipos
      if (key.upArrow) return move(-1, total);
      if (key.downArrow) return move(1, total);
      if (key.return) {
        if (cursor === 0) return go({ name: 'paste' });
        const team = teams[cursor - 1];
        if (team) go({ name: 'detail', id: team.id });
      }
      return;
    }

    if (step.name === 'detail') {
      if (ch === 'r') return go({ name: 'renameInput', id: step.id, buffer: teams.find((x) => x.id === step.id)?.name ?? '' });
      if (ch === 'e') return go({ name: 'export', id: step.id });
      if (ch === 'b') {
        removeTeam(step.id);
        onChange();
        go({ name: 'list' });
      }
      return;
    }

    if (step.name === 'formatPick') {
      if (key.upArrow) return move(-1, formatOptions.length);
      if (key.downArrow) return move(1, formatOptions.length);
      if (key.return) {
        const f = formatOptions[cursor];
        if (f) {
          addTeam({ name: step.teamName, format: f.id, packed: step.parsed.packed });
          onChange();
          go({ name: 'list' });
        }
      }
      return;
    }
  });

  // --- Vistas por paso ---
  const WINDOW = Math.max(6, rows - 4);

  if (step.name === 'paste') {
    return (
      <Panel title={L.teamsTitle} width={width} minHeight={rows}>
        <Box marginTop={1} flexDirection="column">
          <Text color="cyan">{L.teamsPasteHint}</Text>
          {error ? <Text color="red">⚠ {error}</Text> : null}
        </Box>
      </Panel>
    );
  }

  if (step.name === 'nameInput' || step.name === 'renameInput') {
    const prompt = step.name === 'nameInput' ? L.teamsNamePrompt : L.teamsRenamePrompt;
    return (
      <Panel title={L.teamsTitle} width={width} minHeight={rows}>
        <Box marginTop={1}>
          <Text color="cyan">{prompt}</Text>
          <Text>{step.buffer}</Text>
          <Text color="cyan">▏</Text>
        </Box>
      </Panel>
    );
  }

  if (step.name === 'formatPick') {
    const start = Math.min(
      Math.max(0, cursor - Math.floor(WINDOW / 2)),
      Math.max(0, formatOptions.length - WINDOW),
    );
    const visible = formatOptions.slice(start, start + WINDOW);
    return (
      <Panel title={L.teamsTitle} width={width} minHeight={rows}>
        <Text color="green">{L.teamsFormatPrompt}</Text>
        <Box marginTop={1} flexDirection="column">
          {start > 0 ? <Text dimColor>  ▲</Text> : null}
          {visible.map((f, i) => {
            const idx = start + i;
            const sel = idx === cursor;
            return (
              <Text key={f.id} color={sel ? 'cyan' : undefined} bold={sel} wrap="truncate-end">
                {sel ? '▶ ' : '  '}
                {f.fullName}
              </Text>
            );
          })}
          {start + WINDOW < formatOptions.length ? <Text dimColor>  ▼</Text> : null}
        </Box>
      </Panel>
    );
  }

  if (step.name === 'export') {
    const team = teams.find((x) => x.id === step.id);
    const text = team ? exportText(team.packed) : '';
    return (
      <Panel title={L.teamsTitle} width={width} minHeight={rows}>
        <Text dimColor>{L.teamsExportHint}</Text>
        <Box marginTop={1} flexDirection="column">
          {text.split('\n').map((line, i) => (
            <Text key={i} wrap="truncate-end">
              {line || ' '}
            </Text>
          ))}
        </Box>
      </Panel>
    );
  }

  if (step.name === 'detail') {
    const team = teams.find((x) => x.id === step.id);
    const mons = team ? unpackMons(team.packed) : [];
    return (
      <Panel title={L.teamsTitle} right={team ? formatName(team.format) : ''} width={width} minHeight={rows}>
        <Text bold color="cyan">{team?.name ?? '—'}</Text>
        <Box marginTop={1} flexDirection="column">
          {mons.map((m, i) => (
            <Box key={i} flexDirection="column">
              <Text wrap="truncate-end">
                {i + 1}. {monLine(m)}
                {m.teraType ? (
                  <Text>
                    {' · Tera '}
                    <Text color={typeColor(m.teraType)}>{m.teraType}</Text>
                  </Text>
                ) : null}
              </Text>
              <Text dimColor wrap="truncate-end">   {m.moves.join(' / ')}</Text>
            </Box>
          ))}
        </Box>
        <Box marginTop={1}>
          <Text dimColor>{L.teamsDetailHint}</Text>
        </Box>
      </Panel>
    );
  }

  // Lista (paso por defecto).
  const total = listItems + 1;
  const start = Math.min(
    Math.max(0, cursor - Math.floor(WINDOW / 2)),
    Math.max(0, total - WINDOW),
  );
  const rowsList: { key: string; el: ReactElement }[] = [];
  rowsList.push({
    key: 'import',
    el: (
      <Text color={cursor === 0 ? 'cyan' : 'green'} bold={cursor === 0}>
        {cursor === 0 ? '▶ ' : '  '}
        {L.teamsImport}
      </Text>
    ),
  });
  teams.forEach((tm, i) => {
    const idx = i + 1;
    const sel = idx === cursor;
    const preview = unpackMons(tm.packed).map((m) => m.species).slice(0, 3).join(', ');
    rowsList.push({
      key: tm.id,
      el: (
        <Text color={sel ? 'cyan' : undefined} bold={sel} wrap="truncate-end">
          {sel ? '▶ ' : '  '}
          {tm.name}
          <Text dimColor> · {formatName(tm.format)} · {preview}</Text>
        </Text>
      ),
    });
  });
  const visible = rowsList.slice(start, start + WINDOW);

  return (
    <Panel title={L.teamsTitle} right={L.teamsCount(teams.length)} width={width} minHeight={rows}>
      <Text dimColor>{L.teamsListHint}</Text>
      <Box marginTop={1} flexDirection="column">
        {start > 0 ? <Text dimColor>  ▲</Text> : null}
        {visible.map((r) => (
          <Box key={r.key}>{r.el}</Box>
        ))}
        {teams.length === 0 ? <Text dimColor>{L.teamsEmpty}</Text> : null}
        {start + WINDOW < total ? <Text dimColor>  ▼</Text> : null}
      </Box>
    </Panel>
  );
}
