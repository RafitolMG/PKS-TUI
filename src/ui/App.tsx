import { useEffect, useRef, useState } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import type { Battle } from '@pkmn/client';
import type { ConnectionStatus, ShowdownConnection } from '../net/connection';
import { colorFor, parseLine, routeOf, type ParsedMessage } from '../protocol/message';
import {
  createBattle,
  parseRequest,
  snapshot,
  type BattleView,
} from '../battle/battle';
import { BattleBoard } from './BattleBoard';

const MAX_PER_ROOM = 500;
const VISIBLE = 18;
const GLOBAL_ROOM = 'global';

interface Rooms {
  order: string[];
  messages: Record<string, ParsedMessage[]>;
}

interface BattleEntry {
  battle: Battle;
  request?: ReturnType<typeof parseRequest>;
  myId?: string;
}

const STATUS_BADGE: Record<ConnectionStatus, { text: string; color: string }> = {
  idle: { text: '○ inactivo', color: 'gray' },
  connecting: { text: '◌ conectando…', color: 'yellow' },
  connected: { text: '● conectado', color: 'green' },
  closed: { text: '○ cerrado', color: 'gray' },
  error: { text: '✕ error', color: 'red' },
};

export function App({ connection }: { connection: ShowdownConnection }) {
  const { exit } = useApp();
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [rooms, setRooms] = useState<Rooms>({
    order: [GLOBAL_ROOM],
    messages: { [GLOBAL_ROOM]: [] },
  });
  const [active, setActive] = useState(0);
  const [buffer, setBuffer] = useState('');
  const [battleViews, setBattleViews] = useState<Record<string, BattleView>>({});
  const battles = useRef<Map<string, BattleEntry>>(new Map());

  const activeIndex = Math.min(active, rooms.order.length - 1);
  const activeId = rooms.order[activeIndex] ?? GLOBAL_ROOM;

  const submit = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    const prefix = activeId === GLOBAL_ROOM ? '' : activeId;
    if (activeId.startsWith('battle-') && /^[1-4]$/.test(text)) {
      connection.send(`/choose move ${text}`, prefix);
    } else {
      connection.send(text, prefix);
    }
  };

  useInput((ch, key) => {
    if (key.ctrl && ch === 'c') {
      connection.close();
      exit();
      return;
    }
    if (key.tab) {
      setActive((i) => (rooms.order.length ? (i + 1) % rooms.order.length : 0));
      return;
    }
    if (key.return) {
      submit(buffer);
      setBuffer('');
      return;
    }
    if (key.backspace || key.delete) {
      setBuffer((b) => b.slice(0, -1));
      return;
    }
    if (
      key.leftArrow ||
      key.rightArrow ||
      key.upArrow ||
      key.downArrow ||
      key.escape ||
      key.ctrl ||
      key.meta
    ) {
      return;
    }
    if (ch) setBuffer((b) => b + ch);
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

      if (id.startsWith('battle-')) {
        let entry = battles.current.get(id);
        if (!entry) {
          entry = { battle: createBattle() };
          battles.current.set(id, entry);
        }
        if (msg.type === 'request') {
          entry.request = parseRequest(msg.body);
          entry.myId = entry.request?.side?.id ?? entry.myId;
        } else {
          try {
            entry.battle.add(line);
          } catch {
            // líneas de la sala que no son de batalla
          }
        }
        const view = snapshot(entry.battle, entry.myId, entry.request);
        setBattleViews((prev) => ({ ...prev, [id]: view }));
      }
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

  const messages = rooms.messages[activeId] ?? [];
  const badge = STATUS_BADGE[status];
  const battleView = battleViews[activeId];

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
                key={id}
                color={isActive ? 'cyan' : undefined}
                bold={isActive}
                wrap="truncate-end"
              >
                {isActive ? '❯ ' : '  '}
                {id} <Text dimColor>({count})</Text>
              </Text>
            );
          })}
        </Box>

        {activeId.startsWith('battle-') && battleView ? (
          <BattleBoard title={activeId} view={battleView} log={messages} />
        ) : (
          <Box
            flexDirection="column"
            borderStyle="round"
            borderColor="gray"
            paddingX={1}
            height={VISIBLE + 2}
            flexGrow={1}
          >
            {messages.length === 0 ? (
              <Text dimColor>Sin mensajes en «{activeId}»…</Text>
            ) : (
              messages.slice(-VISIBLE).map((m, i) => (
                <Text key={i} wrap="truncate-end">
                  <Text color={colorFor(m.type)}>{m.type || '·'}</Text>{' '}
                  {m.body}
                </Text>
              ))
            )}
          </Box>
        )}
      </Box>

      <Box paddingX={1}>
        <Text color="cyan">❯ </Text>
        <Text>{buffer}</Text>
        <Text color="cyan">▏</Text>
      </Box>

      <Box paddingX={1} justifyContent="space-between">
        <Text dimColor>
          {rooms.order.length} salas · «{activeId}»
        </Text>
        <Text dimColor>
          <Text color="cyan">Tab</Text> sala · <Text color="cyan">1-4</Text>{' '}
          atacar · <Text color="cyan">Ctrl+C</Text> salir
        </Text>
      </Box>
    </Box>
  );
}
