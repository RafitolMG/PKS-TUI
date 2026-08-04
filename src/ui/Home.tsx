import { Box, Text } from 'ink';
import type { Action } from '../battle/battle';
import { t, type Lang } from '../i18n';

export function Home({
  items,
  cursor,
  username,
  searching,
  challengeTo,
  pickTeam,
  rows,
  lang,
}: {
  items: Action[];
  cursor: number;
  username: string;
  searching: string[];
  challengeTo?: string | null;
  pickTeam?: string | null;
  rows?: number;
  lang: Lang;
}) {
  const L = t(lang);
  const WINDOW = Math.max(6, (rows ?? 14) - 3);
  const start = Math.min(
    Math.max(0, cursor - Math.floor(WINDOW / 2)),
    Math.max(0, items.length - WINDOW),
  );
  const visible = items.slice(start, start + WINDOW);

  return (
    <Box flexDirection="column">
      <Text>
        {L.connectedAs}
        <Text bold color="cyan">
          {username || '—'}
        </Text>
      </Text>
      {pickTeam ? (
        <Text color="green">{pickTeam}</Text>
      ) : challengeTo ? (
        <Text color="green">
          {L.challengePre}
          <Text bold>{challengeTo}</Text>
          {L.challengePost}
        </Text>
      ) : searching.length > 0 ? (
        <Text color="yellow">{L.searching(searching.join(', '))}</Text>
      ) : (
        <Text dimColor>{L.homeHint}</Text>
      )}

      <Box marginTop={1} flexDirection="column">
        {items.length === 0 ? (
          <Text dimColor>{L.loading}</Text>
        ) : (
          <>
            {start > 0 ? <Text dimColor>    ▲ {L.moreOptions}</Text> : null}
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
              it.kind === 'logout' ||
              it.kind === 'lang' ||
              it.kind === 'teams' ||
              it.kind === 'pm' ||
              it.kind === 'notify' ||
              it.kind === 'join'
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
              <Text dimColor>    ▼ {L.moreOptions}</Text>
            ) : null}
          </>
        )}
      </Box>
    </Box>
  );
}
