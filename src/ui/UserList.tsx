import { Text } from 'ink';
import { stripRank } from '../protocol/message';
import { t, type Lang } from '../i18n';
import { Panel } from './theme';

// Color del rango (símbolo delante del nombre). Los demás nombres van en gris.
const RANK_COLOR: Record<string, string> = {
  '~': 'redBright',
  '&': 'redBright',
  '#': 'yellow',
  '@': 'green',
  '%': 'cyan',
  '+': 'blue',
  '*': 'magenta', // bot
};

function rankOf(name: string): string {
  const c = name[0] ?? '';
  return RANK_COLOR[c] ? c : '';
}

// Recibe la lista ya ordenada (el orden lo fija sortUsers, para que cursor y
// pantalla coincidan).
export function UserList({
  users,
  cursor,
  active,
  width,
  height,
  lang,
}: {
  users: string[];
  cursor: number;
  active: boolean; // en modo navegación: resalta y muestra la pista
  width?: number;
  height: number;
  lang: Lang;
}) {
  const L = t(lang);
  const WINDOW = Math.max(3, height - 2);
  const start = Math.min(
    Math.max(0, cursor - Math.floor(WINDOW / 2)),
    Math.max(0, users.length - WINDOW),
  );
  const visible = users.slice(start, start + WINDOW);

  return (
    <Panel title={L.usersTitle} right={String(users.length)} width={width} minHeight={height}>
      {active ? <Text dimColor>{L.usersHint}</Text> : null}
      {users.length === 0 ? <Text dimColor>—</Text> : null}
      {visible.map((u, i) => {
        const idx = start + i;
        const sel = active && idx === cursor;
        const rank = rankOf(u);
        return (
          <Text key={u} color={sel ? 'cyan' : undefined} bold={sel} wrap="truncate-end">
            {sel ? '▶ ' : '  '}
            {rank ? <Text color={RANK_COLOR[rank]}>{rank}</Text> : null}
            {stripRank(u)}
          </Text>
        );
      })}
    </Panel>
  );
}
