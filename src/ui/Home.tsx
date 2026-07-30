import { Box, Text } from 'ink';
import type { Action } from '../battle/battle';

export function Home({
  items,
  cursor,
  username,
  searching,
  challengeTo,
  rows,
}: {
  items: Action[];
  cursor: number;
  username: string;
  searching: string[];
  challengeTo?: string | null;
  rows?: number;
}) {
  const WINDOW = Math.max(6, (rows ?? 14) - 3);
  const start = Math.min(
    Math.max(0, cursor - Math.floor(WINDOW / 2)),
    Math.max(0, items.length - WINDOW),
  );
  const visible = items.slice(start, start + WINDOW);

  return (
    <Box flexDirection="column">
      <Text>
        Conectado como{' '}
        <Text bold color="cyan">
          {username || '—'}
        </Text>
      </Text>
      {challengeTo ? (
        <Text color="green">
          Retando a <Text bold>{challengeTo}</Text> · elige modo · Esc cancela
        </Text>
      ) : searching.length > 0 ? (
        <Text color="yellow">Buscando: {searching.join(', ')} · Enter cancela</Text>
      ) : (
        <Text dimColor>Enter despliega una categoría o busca partida</Text>
      )}

      <Box marginTop={1} flexDirection="column">
        {items.length === 0 ? (
          <Text dimColor>Cargando…</Text>
        ) : (
          <>
            {start > 0 ? <Text dimColor>    ▲ más opciones</Text> : null}
            {visible.map((it, i) => {
            const idx = start + i;
            const sel = idx === cursor;
            if (it.kind === 'toggle') {
              return (
                <Text key={idx} color="magenta" bold>
                  {sel ? '▶ ' : '  '}
                  {it.name}
                </Text>
              );
            }
            if (
              it.kind === 'challenge' ||
              it.kind === 'login' ||
              it.kind === 'logout'
            ) {
              return (
                <Text key={idx} color={sel ? 'cyan' : 'green'} bold={sel}>
                  {sel ? '▶ ' : '  '}
                  {it.name}
                </Text>
              );
            }
            return (
              <Text
                key={idx}
                color={sel ? 'cyan' : undefined}
                dimColor={it.disabled}
                bold={sel}
              >
                {sel ? '  ▶ ' : '    '}
                {it.name}
                {it.detail ? <Text dimColor> ({it.detail})</Text> : null}
              </Text>
            );
            })}
            {start + WINDOW < items.length ? (
              <Text dimColor>    ▼ más opciones</Text>
            ) : null}
          </>
        )}
      </Box>
    </Box>
  );
}
