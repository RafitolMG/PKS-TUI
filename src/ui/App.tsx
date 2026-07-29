import { useEffect, useState } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import type { ConnectionStatus, ShowdownConnection } from '../net/connection';
import {
  colorFor,
  parseLine,
  routeOf,
  type ParsedMessage,
} from '../protocol/message';

const MAX_PER_ROOM = 500;
const VISIBLE = 20;
const GLOBAL_ROOM = 'global'; // sala de mensajes de sistema

interface Rooms {
  order: string[];
  messages: Record<string, ParsedMessage[]>;
}

const STATUS_BADGE: Record<ConnectionStatus, { text: string; color: string }> = {
  idle: { text: '○ inactivo', color: 'gray' },
  connecting: { text: '◌ conectando…', color: 'yellow' },
  connected: { text: '● conectado', color: 'green' },
  closed: { text: '○ cerrado', color: 'gray' },
  error: { text: '✕ error', color: 'red' },
};

function roomLabel(id: string): string {
  return id;
}

export function App({ connection }: { connection: ShowdownConnection }) {
  const { exit } = useApp();
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [rooms, setRooms] = useState<Rooms>({
    order: [GLOBAL_ROOM],
    messages: { [GLOBAL_ROOM]: [] },
  });
  const [active, setActive] = useState(0);

  useInput((input, key) => {
    if (input === 'q' || (key.ctrl && input === 'c')) {
      connection.close();
      exit();
      return;
    }
    if (key.leftArrow) setActive((i) => Math.max(0, i - 1));
    if (key.rightArrow || key.tab) {
      setActive((i) => Math.min(rooms.order.length - 1, i + 1));
    }
  });

  useEffect(() => {
    const onStatus = (s: ConnectionStatus) => setStatus(s);
    const onLine = (line: string, room: string) => {
      const msg = parseLine(line);
      const id = routeOf(msg.type, room);
      setRooms((prev) => {
        const existing = prev.messages[id] ?? [];
        const merged = [...existing, msg];
        const capped =
          merged.length > MAX_PER_ROOM ? merged.slice(-MAX_PER_ROOM) : merged;
        return {
          order: prev.order.includes(id) ? prev.order : [...prev.order, id],
          messages: { ...prev.messages, [id]: capped },
        };
      });
    };
    const onError = (err: Error) => onLine(`|error|${err.message}`, '');

    connection.on('status', onStatus);
    connection.on('line', onLine);
    connection.on('error', onError);
    connection.connect();

    return () => {
      connection.off('status', onStatus);
      connection.off('line', onLine);
      connection.off('error', onError);
      connection.close();
    };
  }, [connection]);

  const activeIndex = Math.min(active, rooms.order.length - 1);
  const activeId = rooms.order[activeIndex] ?? GLOBAL_ROOM;
  const messages = rooms.messages[activeId] ?? [];
  const visible = messages.slice(-VISIBLE);
  const badge = STATUS_BADGE[status];

  return (
    <Box flexDirection="column">
      <Box
        borderStyle="round"
        borderColor="magenta"
        paddingX={1}
        justifyContent="space-between"
      >
        <Text bold color="magenta">
          PKS-TUI · Pokémon Showdown
        </Text>
        <Text color={badge.color}>{badge.text}</Text>
      </Box>

      <Box>
        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor="gray"
          paddingX={1}
          width={24}
          height={VISIBLE + 2}
        >
          <Text bold dimColor>
            SALAS
          </Text>
          {rooms.order.map((id, i) => {
            const isActive = i === activeIndex;
            const count = rooms.messages[id]?.length ?? 0;
            return (
              <Text
                key={id || 'global'}
                color={isActive ? 'cyan' : undefined}
                bold={isActive}
                wrap="truncate-end"
              >
                {isActive ? '❯ ' : '  '}
                {roomLabel(id)} <Text dimColor>({count})</Text>
              </Text>
            );
          })}
        </Box>

        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor="gray"
          paddingX={1}
          height={VISIBLE + 2}
          flexGrow={1}
        >
          {visible.length === 0 ? (
            <Text dimColor>Sin mensajes en «{roomLabel(activeId)}»…</Text>
          ) : (
            visible.map((m, i) => (
              <Text
                key={messages.length - visible.length + i}
                wrap="truncate-end"
              >
                <Text color={colorFor(m.type)}>{m.type || '·'}</Text>
                <Text dimColor> │ </Text>
                {m.body}
              </Text>
            ))
          )}
        </Box>
      </Box>

      <Box paddingX={1} justifyContent="space-between">
        <Text dimColor>
          {rooms.order.length} salas · {messages.length} mensajes aquí
        </Text>
        <Text dimColor>
          <Text color="cyan">←/→</Text> cambiar sala · <Text color="cyan">q</Text>{' '}
          salir
        </Text>
      </Box>
    </Box>
  );
}
