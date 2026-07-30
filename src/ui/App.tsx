import { useEffect, useRef, useState } from 'react';
import { Box, Text, useApp, useInput, useStdout } from 'ink';
import type { Battle } from '@pkmn/client';
import type { ConnectionStatus, ShowdownConnection } from '../net/connection';
import { clearSession, loadSession, saveSession, type Session } from '../net/session';
import { parseLine, routeOf, type ParsedMessage } from '../protocol/message';
import {
  buildActions,
  createBattle,
  createFormatter,
  formatLogLine,
  parseRequest,
  setPerspective,
  snapshot,
  type Action,
  type BattleView,
} from '../battle/battle';
import type { LogFormatter } from '@pkmn/view';
import { BattleBoard } from './BattleBoard';
import { ChatLog } from './ChatLog';
import { Home } from './Home';
import { parseFormats, toID, type FormatSection } from '../protocol/formats';

const MAX_PER_ROOM = 500;
const GLOBAL_ROOM = 'global';

interface Rooms {
  order: string[];
  messages: Record<string, ParsedMessage[]>;
}

interface BattleEntry {
  battle: Battle;
  formatter: LogFormatter;
  log: string[];
  request?: ReturnType<typeof parseRequest>;
  myId?: string;
}

interface BattleResult {
  outcome: 'win' | 'loss' | 'tie';
  winner: string;
}

const STATUS_BADGE: Record<ConnectionStatus, { text: string; color: string }> = {
  idle: { text: '○ inactivo', color: 'gray' },
  connecting: { text: '◌ conectando…', color: 'yellow' },
  connected: { text: '● conectado', color: 'green' },
  closed: { text: '○ cerrado', color: 'gray' },
  error: { text: '✕ error', color: 'red' },
};

// Salas donde se navega con flechas (global y batallas); el resto son de chat.
function isNavRoom(id: string): boolean {
  return id === GLOBAL_ROOM || id.startsWith('battle-');
}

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

// Ítems navegables de la pantalla de inicio: retar, retos recibidos, la
// sección de partida rápida (fija) y las categorías plegables.
function buildHomeItems(
  sections: FormatSection[],
  searching: string[],
  expanded: Set<string>,
  challenges: Record<string, string>,
  challengeTo: string | null,
  account: string | null,
): Action[] {
  const items: Action[] = [];

  const searchItem = (
    f: FormatSection['formats'][number],
    label: string,
  ): Action => {
    if (challengeTo) {
      return {
        kind: 'search',
        name: label,
        detail: 'retar',
        command: `/challenge ${challengeTo}, ${f.id}`,
        disabled: false,
      };
    }
    const active = searching.includes(f.id);
    return {
      kind: 'search',
      name: label,
      detail: active ? 'buscando…' : '',
      command: active ? `/cancelsearch ${f.id}` : `/search ${f.id}`,
      disabled: false,
    };
  };

  if (!challengeTo) {
    items.push(
      account
        ? {
            kind: 'logout',
            name: `Cerrar sesión (${account})`,
            detail: '',
            command: 'logout:',
            disabled: false,
          }
        : {
            kind: 'login',
            name: 'Iniciar sesión',
            detail: '',
            command: 'login:',
            disabled: false,
          },
    );
    items.push({
      kind: 'challenge',
      name: '＋ Retar a un usuario…',
      detail: '',
      command: 'challenge:',
      disabled: false,
    });
    for (const [user, format] of Object.entries(challenges)) {
      items.push({
        kind: 'search',
        name: `Aceptar reto de ${user}`,
        detail: format,
        command: `/accept ${user}`,
        disabled: false,
      });
    }
  }

  const quick = sections.flatMap((s) => s.formats).filter((f) => f.quickSearch);
  if (quick.length > 0) {
    items.push({ kind: 'toggle', name: '★ Partida rápida', detail: '', command: '', disabled: true });
    for (const f of quick) items.push(searchItem(f, f.fullName));
  }

  for (const s of sections) {
    if (s.formats.length === 0) continue;
    const open = expanded.has(s.name);
    items.push({
      kind: 'toggle',
      name: `${open ? '▾' : '▸'} ${s.name}`,
      detail: '',
      command: `toggle:${s.name}`,
      disabled: false,
    });
    if (open) {
      for (const f of s.formats) {
        if (f.quickSearch) items.push(searchItem(f, f.name));
        else
          items.push({
            kind: 'search',
            name: f.name,
            detail: f.needsTeam ? 'equipo' : 'reto',
            command: '',
            disabled: true,
          });
      }
    }
  }

  return items;
}

// Tamaño del terminal en tiempo real: re-renderiza al redimensionar.
function useTerminalSize(): { columns: number; rows: number } {
  const { stdout } = useStdout();
  const [size, setSize] = useState({
    columns: stdout?.columns || 80,
    rows: stdout?.rows || 24,
  });
  useEffect(() => {
    if (!stdout) return;
    const onResize = () =>
      setSize({ columns: stdout.columns || 80, rows: stdout.rows || 24 });
    stdout.on('resize', onResize);
    return () => {
      stdout.off('resize', onResize);
    };
  }, [stdout]);
  return size;
}

export function App({ connection }: { connection: ShowdownConnection }) {
  const { exit } = useApp();
  const { columns: cols, rows } = useTerminalSize();
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [rooms, setRooms] = useState<Rooms>({
    order: [GLOBAL_ROOM],
    messages: { [GLOBAL_ROOM]: [] },
  });
  const [activeId, setActiveId] = useState<string>(GLOBAL_ROOM);
  const [buffer, setBuffer] = useState('');
  const [mode, setMode] = useState<'nav' | 'input'>('input');
  const [cursor, setCursor] = useState(0);
  const [battleViews, setBattleViews] = useState<Record<string, BattleView>>({});
  const [battleLogs, setBattleLogs] = useState<Record<string, string[]>>({});
  const [battleResults, setBattleResults] = useState<Record<string, BattleResult>>({});
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [timers, setTimers] = useState<Record<string, { on: boolean; text: string }>>({});
  const [formats, setFormats] = useState<FormatSection[]>([]);
  const [username, setUsername] = useState('');
  const [searching, setSearching] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [challenges, setChallenges] = useState<Record<string, string>>({});
  const [challengeTo, setChallengeTo] = useState<string | null>(null);
  const [inputPurpose, setInputPurpose] = useState<
    'command' | 'challenge' | 'login-user' | 'login-pass'
  >('command');
  const [account, setAccount] = useState<string | null>(
    loadSession()?.username ?? null,
  );
  const [pendingUser, setPendingUser] = useState('');
  const [lastError, setLastError] = useState('');
  const battles = useRef<Map<string, BattleEntry>>(new Map());
  const usernameRef = useRef('');

  const battleView = battleViews[activeId];
  const ended = battleResults[activeId];
  const inBattle = activeId.startsWith('battle-') && !!battleView;
  const actions =
    inBattle && battleView && !battleView.waiting && !ended
      ? buildActions(battleView)
      : activeId === GLOBAL_ROOM
        ? buildHomeItems(formats, searching, expanded, challenges, challengeTo, account)
        : [];
  const curCursor = effectiveCursor(actions, cursor);
  const rootWidth = inBattle ? Math.min(cols, 96) : Math.min(cols, 64);
  const boardWidth = Math.max(30, Math.min(50, Math.floor(rootWidth * 0.5)));
  const logLines = Math.max(8, rows - 10);

  useEffect(() => {
    setMode(isNavRoom(activeId) ? 'nav' : 'input');
    setBuffer('');
    setInputPurpose('command');
    setChallengeTo(null);
  }, [activeId]);

  // Reinicia el cursor al empezar un turno nuevo / cambio forzado / preview.
  useEffect(() => {
    setCursor(actions.length ? firstEnabled(actions) : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, battleView?.turn, battleView?.forceSwitch, battleView?.teamPreview]);

  const switchRoom = (dir: number) => {
    const i = rooms.order.indexOf(activeId);
    const ni = Math.max(0, Math.min(rooms.order.length - 1, (i < 0 ? 0 : i) + dir));
    setActiveId(rooms.order[ni] ?? GLOBAL_ROOM);
  };

  const removeRoom = (id: string) => {
    if (id === GLOBAL_ROOM) return;
    battles.current.delete(id);
    setBattleViews((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setBattleLogs((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setTimers((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setBattleResults((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setPending((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setRooms((prev) => ({
      order: prev.order.filter((r) => r !== id),
      messages: Object.fromEntries(
        Object.entries(prev.messages).filter(([r]) => r !== id),
      ),
    }));
    setActiveId((cur) => (cur === id ? GLOBAL_ROOM : cur));
  };

  const closeRoom = (id: string) => {
    if (id === GLOBAL_ROOM) return;
    connection.send('/leave', id);
    removeRoom(id);
  };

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
    if (key.ctrl && ch === 'w') {
      closeRoom(activeId);
      return;
    }
    if (key.ctrl && ch === 't') {
      if (activeId.startsWith('battle-')) {
        connection.send(`/timer ${timers[activeId]?.on ? 'off' : 'on'}`, activeId);
      }
      return;
    }
    if (key.leftArrow || key.rightArrow) {
      if (mode === 'input' && buffer.length > 0) return; // no perder el borrador
      switchRoom(key.leftArrow ? -1 : 1);
      return;
    }

    if (mode === 'input') {
      if (key.return) {
        if (inputPurpose === 'challenge') {
          const user = buffer.trim();
          setInputPurpose('command');
          setBuffer('');
          if (user) setChallengeTo(user);
          setMode('nav');
          return;
        }
        if (inputPurpose === 'login-user') {
          const user = buffer.trim();
          setBuffer('');
          if (user) {
            setPendingUser(user);
            setInputPurpose('login-pass');
          } else {
            setInputPurpose('command');
            setMode('nav');
          }
          return;
        }
        if (inputPurpose === 'login-pass') {
          const pass = buffer;
          setBuffer('');
          setInputPurpose('command');
          setMode('nav');
          if (pass) connection.login(pendingUser, pass);
          return;
        }
        submit(buffer);
        setBuffer('');
        if (isNavRoom(activeId)) setMode('nav');
        return;
      }
      if (key.tab) {
        if (isNavRoom(activeId)) setMode('nav');
        return;
      }
      if (key.escape) {
        setBuffer('');
        setInputPurpose('command');
        if (isNavRoom(activeId)) setMode('nav');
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
      if (!a || a.disabled) return;
      if (a.kind === 'toggle') {
        const name = a.command.slice('toggle:'.length);
        setExpanded((prev) => {
          const next = new Set(prev);
          if (next.has(name)) next.delete(name);
          else next.add(name);
          return next;
        });
        return;
      }
      if (a.kind === 'challenge') {
        setInputPurpose('challenge');
        setMode('input');
        setBuffer('');
        return;
      }
      if (a.kind === 'login') {
        setInputPurpose('login-user');
        setMode('input');
        setBuffer('');
        return;
      }
      if (a.kind === 'logout') {
        connection.logout();
        clearSession();
        setAccount(null);
        return;
      }
      if (inBattle && (a.kind === 'move' || a.kind === 'switch')) {
        if (pending[activeId]) return; // ya elegiste este turno
        setPending((p) => ({ ...p, [activeId]: true }));
      }
      if (a.command) {
        const prefix = activeId === GLOBAL_ROOM ? '' : activeId;
        // retar/aceptar necesita fijar el equipo (null para formatos random)
        if (a.command.startsWith('/challenge') || a.command.startsWith('/accept')) {
          connection.send('/utm null', '');
        }
        connection.send(a.command, prefix);
        if (challengeTo) setChallengeTo(null);
      }
      return;
    }
    if (key.escape) {
      if (challengeTo) setChallengeTo(null);
      return;
    }
    if (key.tab) {
      setMode('input');
      setBuffer('');
    }
  });

  useEffect(() => {
    const onStatus = (s: ConnectionStatus) => {
      setStatus(s);
      if (s === 'connected') setLastError('');
    };
    const onLine = (line: string, room: string) => {
      const msg = parseLine(line);
      const id = routeOf(msg.type, room);

      if (msg.type === 'formats') {
        setFormats(parseFormats(msg.body));
      } else if (msg.type === 'updateuser') {
        const name = msg.body.split('|')[0]?.replace(/^[^a-zA-Z0-9]+/, '') ?? '';
        usernameRef.current = name;
        setUsername(name);
      } else if (msg.type === 'updatesearch') {
        try {
          const j = JSON.parse(msg.body) as { searching?: string[] };
          setSearching(Array.isArray(j.searching) ? j.searching : []);
        } catch {
          // ignore
        }
      } else if (msg.type === 'updatechallenges') {
        try {
          const j = JSON.parse(msg.body) as {
            challengesFrom?: Record<string, string>;
          };
          setChallenges((c) => ({ ...c, ...(j.challengesFrom ?? {}) }));
        } catch {
          // ignore
        }
      } else if (msg.type === 'pm') {
        // Los retos entrantes llegan como PM: |pm|EMISOR|YO|/challenge FORMATO
        const p = msg.body.split('|');
        const sender = (p[0] ?? '').replace(/^[^A-Za-z0-9]+/, '').trim();
        const content = p[2] ?? '';
        if (content.startsWith('/challenge') && toID(sender) !== toID(usernameRef.current)) {
          const format = content.slice('/challenge'.length).trim();
          setChallenges((c) => {
            const next = { ...c };
            if (format) next[sender] = format;
            else delete next[sender];
            return next;
          });
        }
      }

      // salas cerradas por el servidor: liberar recursos
      if (msg.type === 'deinit' || msg.type === 'noinit') {
        removeRoom(id);
        return;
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
          const battle = createBattle();
          entry = { battle, formatter: createFormatter(battle), log: [] };
          battles.current.set(id, entry);
          setActiveId(id); // autofoco a la batalla recién iniciada
        }
        if (msg.type === 'request') {
          entry.request = parseRequest(msg.body);
          entry.myId = entry.request?.side?.id ?? entry.myId;
          if (entry.myId) setPerspective(entry.formatter, entry.myId);
          setPending((p) => ({ ...p, [id]: false }));
        } else {
          if (line.startsWith('|player|')) {
            const parts = line.split('|');
            if (parts[3] && toID(parts[3]) === toID(usernameRef.current)) {
              entry.myId = parts[2];
              if (entry.myId) setPerspective(entry.formatter, entry.myId);
            }
          }
          if (msg.type === 'win') {
            const won = toID(msg.body) === toID(usernameRef.current);
            setBattleResults((r) => ({
              ...r,
              [id]: { outcome: won ? 'win' : 'loss', winner: msg.body },
            }));
          } else if (msg.type === 'tie') {
            setBattleResults((r) => ({ ...r, [id]: { outcome: 'tie', winner: '' } }));
          }
          if (msg.type === 'inactive' || msg.type === 'inactiveoff') {
            setTimers((t) => ({
              ...t,
              [id]: { on: msg.type === 'inactive', text: msg.body },
            }));
          } else {
            // registro legible ANTES de aplicar la línea (los cambios
            // necesitan saber quién sale del campo)
            let out = formatLogLine(entry.formatter, line);
            if (out.length === 0 && (msg.type === 'c' || msg.type === 'c:')) {
              const p = msg.body.split('|');
              const user = (msg.type === 'c:' ? p[1] : p[0]) ?? '';
              const text = (msg.type === 'c:' ? p.slice(2) : p.slice(1)).join('|');
              out = [`${user.replace(/^[^A-Za-z0-9]+/, '')}: ${text}`];
            }
            if (out.length > 0) {
              entry.log.push(...out);
              if (entry.log.length > MAX_PER_ROOM) {
                entry.log.splice(0, entry.log.length - MAX_PER_ROOM);
              }
            }
          }
          try {
            entry.battle.add(line);
          } catch {
            // líneas de la sala que no son de batalla
          }
        }
        const view = snapshot(entry.battle, entry.myId, entry.request);
        setBattleViews((prev) => ({ ...prev, [id]: view }));
        setBattleLogs((prev) => ({ ...prev, [id]: entry.log.slice() }));
      }
    };
    const onError = (err: Error) => setLastError(err.message);
    const onSession = (s: Session) => {
      saveSession(s);
      setAccount(s.username);
      setLastError('');
    };
    const onLoggedOut = () => {
      clearSession();
      setAccount(null);
    };

    connection.on('status', onStatus);
    connection.on('line', onLine);
    connection.on('error', onError);
    connection.on('session', onSession);
    connection.on('loggedout', onLoggedOut);
    connection.connect();

    return () => {
      connection.off('status', onStatus);
      connection.off('line', onLine);
      connection.off('error', onError);
      connection.off('session', onSession);
      connection.off('loggedout', onLoggedOut);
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
        {rooms.order.map((id) => (
          <Text key={id} color={id === activeId ? 'cyan' : 'gray'} bold={id === activeId}>
            {id === activeId ? '▸' : ' '}
            {tabLabel(id)}{' '}
          </Text>
        ))}
      </Box>

      {status !== 'connected' && lastError ? (
        <Text color="red">⚠ {lastError}</Text>
      ) : null}

      {inBattle && battleView ? (
        <Box>
          <Box
            flexDirection="column"
            borderStyle="round"
            borderColor="gray"
            paddingX={1}
            width={boardWidth}
            minHeight={logLines}
          >
            <BattleBoard
              view={battleView}
              actions={actions}
              cursor={curCursor}
              result={ended}
              timer={timers[activeId]}
            />
          </Box>
          <Box
            flexDirection="column"
            borderStyle="round"
            borderColor="gray"
            paddingX={1}
            flexGrow={1}
            minHeight={logLines}
          >
            <Text bold dimColor>
              REGISTRO
            </Text>
            {(battleLogs[activeId] ?? []).slice(-logLines).map((l, i) => (
              <Text key={i} wrap="truncate-end">
                {l}
              </Text>
            ))}
          </Box>
        </Box>
      ) : activeId === GLOBAL_ROOM ? (
        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor="gray"
          paddingX={1}
          minHeight={logLines}
        >
          <Home
            items={actions}
            cursor={curCursor}
            username={username}
            searching={searching}
            challengeTo={challengeTo}
            rows={logLines}
          />
        </Box>
      ) : (
        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor="gray"
          paddingX={1}
          minHeight={logLines}
        >
          <ChatLog messages={messages} lines={logLines} />
        </Box>
      )}

      <Box>
        {mode === 'input' ? (
          <>
            <Text color="cyan">
              {inputPurpose === 'challenge'
                ? 'Retar a: '
                : inputPurpose === 'login-user'
                  ? 'Usuario: '
                  : inputPurpose === 'login-pass'
                    ? 'Contraseña: '
                    : '❯ '}
            </Text>
            <Box flexGrow={1}>
              <Text wrap="truncate-start">
                {inputPurpose === 'login-pass' ? '*'.repeat(buffer.length) : buffer}
              </Text>
            </Box>
            <Text color="cyan">▏</Text>
          </>
        ) : (
          <Text dimColor>❯ (Tab para escribir)</Text>
        )}
      </Box>

      <Text dimColor>
        {mode === 'input'
          ? 'Enter enviar · Tab volver · ←→ sala · Ctrl+W cerrar · Ctrl+C salir'
          : inBattle
            ? '↑↓ elegir · Enter · Tab chat · Ctrl+T timer · Ctrl+W cerrar · ←→ sala'
            : '↑↓ elegir · Enter buscar · Tab escribir · ←→ sala · Ctrl+C salir'}
      </Text>
    </Box>
  );
}
