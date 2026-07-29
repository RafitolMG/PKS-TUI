import { useEffect, useRef, useState } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import type { Battle } from '@pkmn/client';
import type { ConnectionStatus, ShowdownConnection } from '../net/connection';
import { parseLine, routeOf, type ParsedMessage } from '../protocol/message';
import {
  buildActions,
  createBattle,
  parseRequest,
  snapshot,
  type Action,
  type BattleView,
} from '../battle/battle';
import { BattleBoard } from './BattleBoard';
import { ChatLog } from './ChatLog';
import { Home } from './Home';
import { parseFormats, type FormatSection } from '../protocol/formats';

const MAX_PER_ROOM = 500;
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

function tabLabel(id: string): string {
  if (id.startsWith('battle-')) return '⚔ ' + (id.split('-')[1] ?? 'batalla');
  return id;
}

function nextEnabled(actions: Action[], from: number, dir: number): number {
  if (actions.length === 0) return 0;
  let i = from;
  for (let n = 0; n < actions.length; n++) {
    i = (i + dir + actions.length) % actions.length;
    if (!actions[i]?.disabled) return i;
  }
  return from;
}

function firstEnabled(actions: Action[]): number {
  const i = actions.findIndex((a) => !a.disabled);
  return i < 0 ? 0 : i;
}

// El cursor efectivo nunca se queda sobre una acción deshabilitada.
function effectiveCursor(actions: Action[], cursor: number): number {
  if (actions.length === 0) return 0;
  const c = Math.min(cursor, actions.length - 1);
  return actions[c]?.disabled ? firstEnabled(actions) : c;
}

// Acciones de la sala global: buscar los formatos jugables sin equipo.
function formatActions(sections: FormatSection[]): Action[] {
  const acts: Action[] = [];
  for (const s of sections) {
    for (const f of s.formats) {
      if (!f.quickSearch) continue;
      acts.push({
        kind: 'search',
        name: f.name,
        detail: '',
        command: `/search ${f.id}`,
        disabled: false,
      });
    }
  }
  return acts;
}

export function App({ connection }: { connection: ShowdownConnection }) {
  const { exit } = useApp();
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [rooms, setRooms] = useState<Rooms>({
    order: [GLOBAL_ROOM],
    messages: { [GLOBAL_ROOM]: [] },
  });
  const [active, setActive] = useState(0);
  const [buffer, setBuffer] = useState('');
  const [mode, setMode] = useState<'nav' | 'input'>('input');
  const [cursor, setCursor] = useState(0);
  const [battleViews, setBattleViews] = useState<Record<string, BattleView>>({});
  const [formats, setFormats] = useState<FormatSection[]>([]);
  const [username, setUsername] = useState('');
  const [searching, setSearching] = useState<string[]>([]);
  const battles = useRef<Map<string, BattleEntry>>(new Map());

  const activeIndex = Math.min(active, rooms.order.length - 1);
  const activeId = rooms.order[activeIndex] ?? GLOBAL_ROOM;
  const battleView = battleViews[activeId];
  const inBattle = activeId.startsWith('battle-') && !!battleView;
  const actions =
    inBattle && battleView && !battleView.waiting
      ? buildActions(battleView)
      : activeId === GLOBAL_ROOM
        ? formatActions(formats)
        : [];
  const curCursor = effectiveCursor(actions, cursor);
  const rootWidth = inBattle ? 84 : 54;

  useEffect(() => {
    const navRoom = activeId === GLOBAL_ROOM || activeId.startsWith('battle-');
    setMode(navRoom ? 'nav' : 'input');
    setCursor(0);
  }, [activeId]);

  const switchRoom = (dir: number) =>
    setActive((i) => Math.max(0, Math.min(rooms.order.length - 1, i + dir)));

  const submit = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    connection.send(text, activeId === GLOBAL_ROOM ? '' : activeId);
  };

  useInput((ch, key) => {
    if (key.ctrl && ch === 'c') {
      connection.close();
      exit();
      return;
    }
    if (key.leftArrow) return switchRoom(-1);
    if (key.rightArrow) return switchRoom(1);

    if (mode === 'input') {
      if (key.return) {
        submit(buffer);
        setBuffer('');
        if (activeId.startsWith('battle-')) setMode('nav');
        return;
      }
      if (key.tab) {
        if (activeId.startsWith('battle-')) setMode('nav');
        return;
      }
      if (key.escape) {
        setBuffer('');
        if (activeId.startsWith('battle-')) setMode('nav');
        return;
      }
      if (key.backspace || key.delete) return setBuffer((b) => b.slice(0, -1));
      if (key.upArrow || key.downArrow || key.ctrl || key.meta) return;
      if (ch) setBuffer((b) => b + ch);
      return;
    }

    if (key.upArrow) return setCursor((c) => nextEnabled(actions, c, -1));
    if (key.downArrow) return setCursor((c) => nextEnabled(actions, c, 1));
    if (key.return) {
      const a = actions[curCursor];
      if (a && !a.disabled) {
        connection.send(a.command, activeId === GLOBAL_ROOM ? '' : activeId);
      }
      return;
    }
    if (key.tab) {
      setMode('input');
      setBuffer('');
    }
  });

  useEffect(() => {
    const onStatus = (s: ConnectionStatus) => setStatus(s);
    const onLine = (line: string, room: string) => {
      const msg = parseLine(line);
      const id = routeOf(msg.type, room);

      if (msg.type === 'formats') {
        setFormats(parseFormats(msg.body));
      } else if (msg.type === 'updateuser') {
        setUsername(msg.body.split('|')[0]?.replace(/^[^a-zA-Z0-9]+/, '') ?? '');
      } else if (msg.type === 'updatesearch') {
        try {
          const j = JSON.parse(msg.body) as { searching?: string[] };
          setSearching(Array.isArray(j.searching) ? j.searching : []);
        } catch {
          // ignore
        }
      }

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

  return (
    <Box flexDirection="column" width={rootWidth}>
      <Box justifyContent="space-between">
        <Text bold color="magenta">
          PKS-TUI
        </Text>
        <Text color={badge.color}>{badge.text}</Text>
      </Box>

      <Box flexWrap="wrap">
        {rooms.order.map((id, i) => (
          <Text key={id} color={i === activeIndex ? 'cyan' : 'gray'} bold={i === activeIndex}>
            {i === activeIndex ? '▸' : ' '}
            {tabLabel(id)}{' '}
          </Text>
        ))}
      </Box>

      {inBattle && battleView ? (
        <Box>
          <Box
            flexDirection="column"
            borderStyle="round"
            borderColor="gray"
            paddingX={1}
            width={40}
          >
            <BattleBoard view={battleView} actions={actions} cursor={curCursor} />
          </Box>
          <Box
            flexDirection="column"
            borderStyle="round"
            borderColor="gray"
            paddingX={1}
            flexGrow={1}
          >
            <Text bold dimColor>
              CHAT / LOG
            </Text>
            <ChatLog messages={messages} lines={16} />
          </Box>
        </Box>
      ) : activeId === GLOBAL_ROOM ? (
        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor="gray"
          paddingX={1}
          minHeight={12}
        >
          <Home
            sections={formats}
            cursor={curCursor}
            username={username}
            searching={searching}
          />
        </Box>
      ) : (
        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor="gray"
          paddingX={1}
          minHeight={12}
        >
          <ChatLog messages={messages} lines={14} />
        </Box>
      )}

      <Box>
        {mode === 'input' ? (
          <Text>
            <Text color="cyan">❯ </Text>
            {buffer}
            <Text color="cyan">▏</Text>
          </Text>
        ) : (
          <Text dimColor>❯ (Tab para escribir)</Text>
        )}
      </Box>

      <Text dimColor>
        {mode === 'nav'
          ? '↑↓ elegir · Enter aceptar · Tab escribir · ←→ sala · Ctrl+C salir'
          : 'Enter enviar · Tab volver · ←→ sala · Ctrl+C salir'}
      </Text>
    </Box>
  );
}
