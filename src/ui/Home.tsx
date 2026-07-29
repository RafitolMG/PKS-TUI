import { Box, Text } from 'ink';
import type { FormatSection } from '../protocol/formats';

type Item =
  | { kind: 'section'; name: string }
  | { kind: 'format'; name: string; tag?: string; selIndex?: number };

function buildItems(sections: FormatSection[]): {
  items: Item[];
  selectablePos: number[];
} {
  const items: Item[] = [];
  const selectablePos: number[] = [];
  let sel = 0;
  for (const s of sections) {
    if (s.formats.length === 0) continue;
    items.push({ kind: 'section', name: s.name });
    for (const f of s.formats) {
      if (f.quickSearch) {
        items.push({ kind: 'format', name: f.name, selIndex: sel });
        selectablePos.push(items.length - 1);
        sel++;
      } else {
        items.push({
          kind: 'format',
          name: f.name,
          tag: f.needsTeam ? 'equipo' : 'reto',
        });
      }
    }
  }
  return { items, selectablePos };
}

export function Home({
  sections,
  cursor,
  username,
  searching,
  rows,
}: {
  sections: FormatSection[];
  cursor: number;
  username: string;
  searching: string[];
  rows?: number;
}) {
  const WINDOW = Math.max(6, (rows ?? 14) - 4);
  const { items, selectablePos } = buildItems(sections);
  const selRender = selectablePos[cursor] ?? 0;
  let start = Math.max(0, selRender - Math.floor(WINDOW / 2));
  start = Math.min(start, Math.max(0, items.length - WINDOW));
  const visible = items.slice(start, start + WINDOW);

  return (
    <Box flexDirection="column">
      <Text>
        Conectado como <Text bold color="cyan">{username || '—'}</Text>
      </Text>
      {searching.length ? (
        <Text color="yellow">Buscando: {searching.join(', ')} · Enter cancela</Text>
      ) : (
        <Text dimColor>Elige un modo y pulsa Enter para buscar partida</Text>
      )}

      <Box marginTop={1} flexDirection="column">
        {items.length === 0 ? (
          <Text dimColor>Cargando formatos…</Text>
        ) : (
          visible.map((it, i) => {
            const idx = start + i;
            if (it.kind === 'section') {
              return (
                <Text key={idx} bold color="magenta">
                  {it.name}
                </Text>
              );
            }
            if (it.tag) {
              return (
                <Text key={idx} dimColor>
                  {'  '}
                  {it.name} <Text color="gray">({it.tag})</Text>
                </Text>
              );
            }
            const selected = it.selIndex === cursor;
            return (
              <Text key={idx} color={selected ? 'cyan' : undefined} bold={selected}>
                {selected ? '▶ ' : '  '}
                {it.name}
              </Text>
            );
          })
        )}
      </Box>

      {selectablePos.length > 0 ? (
        <Text dimColor>
          {'  '}
          {selectablePos.length} modos jugables ahora
        </Text>
      ) : null}
    </Box>
  );
}
