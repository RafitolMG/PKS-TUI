import { useEffect, useRef, useState } from 'react';
import { Box, Text, useApp, useInput, useStdout } from 'ink';
import type { Battle } from '@pkmn/client';
import type { ConnectionStatus, ShowdownConnection } from '../net/connection';
import { clearSession, loadSession, saveSession, type Session } from '../net/session';
import {
  applyUserEvent,
  parseLine,
  pmRoom,
  routeOf,
  sortUsers,
  stripRank,
  USER_EVENTS,
  type ParsedMessage,
} from '../protocol/message';
import {
  buildActions,
  buildSlotActions,
  buildTargetActions,
  buildTeamPreviewActions,
  combineChoice,
  createBattle,
  teamPreviewCommand,
  createFormatter,
  formatLogLine,
  parseRequest,
  setPerspective,
  snapshot,
  stripHtml,
  type Action,
  type BattleView,
} from '../battle/battle';
import type { LogFormatter } from '@pkmn/view';
import { styleLogLine } from '../battle/logstyle';
import { BattleBoard, type DoublesCtx } from './BattleBoard';
import { ChatLog } from './ChatLog';
import { UserList } from './UserList';
import { Home } from './Home';
import { TeamsScreen } from './TeamsScreen';
import { HelpPanel, Panel } from './theme';
import { parseFormats, toID, type FormatSection, type GameFormat } from '../protocol/formats';
import { t, type Dict, type Lang } from '../i18n';
import { loadLang, loadNotify, saveLang, saveNotify } from '../settings';
import { loadTeams, unpackMons, utmAndAction, type StoredTeam } from '../teams/teams';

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

const STATUS_COLOR: Record<ConnectionStatus, string> = {
  idle: 'gray',
  connecting: 'yellow',
  connected: 'green',
  closed: 'gray',
  error: 'red',
};

function statusBadge(status: ConnectionStatus, L: Dict): { text: string; color: string } {
  const text = {
    idle: L.stIdle,
    connecting: L.stConnecting,
    connected: L.stConnected,
    closed: L.stClosed,
    error: L.stError,
  }[status];
  return { text, color: STATUS_COLOR[status] };
}

// Salas donde se navega con flechas (global y batallas); el resto son de chat.
function isNavRoom(id: string): boolean {
  return id === GLOBAL_ROOM || id.startsWith('battle-');
}

function tabLabel(id: string, L: Dict, pmNames: Record<string, string>): string {
  if (id.startsWith('battle-')) return '⚔ ' + (id.split('-')[1] ?? L.battleTab);
  if (id.startsWith('pm-')) return '✉ ' + (pmNames[id] ?? id.slice('pm-'.length));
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
export function buildHomeItems(
  sections: FormatSection[],
  searching: string[],
  expanded: Set<string>,
  challenges: Record<string, string>,
  challengeTo: string | null,
  account: string | null,
  lang: Lang,
  teamFormats: Set<string>,
  notify: boolean,
): Action[] {
  const L = t(lang);
  const items: Action[] = [];

  const searchItem = (
    f: FormatSection['formats'][number],
    label: string,
  ): Action => {
    if (challengeTo) {
      return {
        kind: 'search',
        name: label,
        detail: L.detChallenge,
        command: `/challenge ${challengeTo}, ${f.id}`,
        disabled: false,
      };
    }
    const active = searching.includes(f.id);
    return {
      kind: 'search',
      name: label,
      detail: active ? L.detSearching : '',
      command: active ? `/cancelsearch ${f.id}` : `/search ${f.id}`,
      disabled: false,
    };
  };

  // Formato que necesita equipo: si hay alguno guardado para él, se puede elegir
  // (abre el selector de equipos); si no, queda deshabilitado con el aviso.
  const teamFormatItem = (
    f: FormatSection['formats'][number],
    label: string,
  ): Action => {
    if (!teamFormats.has(f.id)) {
      return {
        kind: 'search',
        name: label,
        detail: L.detNeedTeam,
        command: '',
        disabled: true,
      };
    }
    return {
      kind: 'search',
      name: label,
      detail: challengeTo ? L.detChallenge : L.detTeam,
      command: '',
      disabled: false,
      pick: {
        intent: challengeTo ? 'challenge' : 'search',
        formatId: f.id,
        formatName: label,
        user: challengeTo ?? undefined,
      },
    };
  };

  const formatOf = (id: string): GameFormat | undefined => {
    for (const s of sections) {
      for (const f of s.formats) if (f.id === id) return f;
    }
    return undefined;
  };

  if (!challengeTo) {
    items.push({
      kind: 'lang',
      name: L.langToggle,
      detail: '',
      command: 'lang:',
      disabled: false,
    });
    items.push({
      kind: 'notify',
      name: L.notifyToggle(notify),
      detail: '',
      command: 'notify:',
      disabled: false,
    });
    items.push(
      account
        ? {
            kind: 'logout',
            name: L.logout(account),
            detail: '',
            command: 'logout:',
            disabled: false,
          }
        : {
            kind: 'login',
            name: L.login,
            detail: '',
            command: 'login:',
            disabled: false,
          },
    );
    items.push({
      kind: 'challenge',
      name: L.challengeUser,
      detail: '',
      command: 'challenge:',
      disabled: false,
    });
    items.push({
      kind: 'pm',
      name: L.pmUser,
      detail: '',
      command: 'pm:',
      disabled: false,
    });
    items.push({
      kind: 'join',
      name: L.joinRoom,
      detail: '',
      command: 'join:',
      disabled: false,
    });
    items.push({
      kind: 'teams',
      name: L.teamsMenu,
      detail: '',
      command: 'teams:',
      disabled: false,
    });
    // Nombre legible del formato del reto (challengesFrom da su id); si no lo
    // encontramos en la lista de formatos, mostramos el id tal cual.
    for (const [user, format] of Object.entries(challenges)) {
      const info = formatOf(format);
      // Reto en un formato que necesita equipo y tengo alguno: al aceptar, elijo
      // equipo. Si es random (o no tengo equipo), se acepta con equipo auto.
      const withTeam = Boolean(info?.needsTeam) && teamFormats.has(format);
      items.push({
        kind: 'search',
        name: L.acceptChallenge(user),
        detail: info?.fullName ?? format,
        command: withTeam ? '' : `/accept ${user}`,
        disabled: false,
        ...(withTeam
          ? {
              pick: {
                intent: 'accept' as const,
                formatId: format,
                formatName: info?.fullName ?? format,
                user,
              },
            }
          : {}),
      });
    }
  }

  const quick = sections.flatMap((s) => s.formats).filter((f) => f.quickSearch);
  if (quick.length > 0) {
    items.push({ kind: 'toggle', name: L.quickMatch, detail: '', command: '', disabled: true });
    for (const f of quick) items.push(searchItem(f, f.fullName));
  }

  for (const s of sections) {
    if (s.formats.length === 0) continue;
    const open = expanded.has(s.name);
    items.push({
      kind: 'toggle',
      name: `${open ? '▾' : '▸'} ${s.name} (${s.formats.length})`,
      detail: '',
      command: `toggle:${s.name}`,
      disabled: false,
    });
    if (open) {
      for (const f of s.formats) {
        if (f.quickSearch) items.push(searchItem(f, f.name));
        else if (f.needsTeam) items.push(teamFormatItem(f, f.name));
        else
          items.push({
            kind: 'search',
            name: f.name,
            detail: L.detNeedChallenge,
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
    'command' | 'challenge' | 'login-user' | 'login-pass' | 'pm-user' | 'join-room'
  >('command');
  // Nombre legible (con su rango quitado) de cada conversación privada, por id
  // de sala, para la etiqueta de la pestaña.
  const [pmNames, setPmNames] = useState<Record<string, string>>({});
  // Usuarios por sala de chat y, si hay uno seleccionado, su submenú de acción.
  const [roomUsers, setRoomUsers] = useState<Record<string, string[]>>({});
  const [userMenu, setUserMenu] = useState<string | null>(null);
  const [account, setAccount] = useState<string | null>(
    loadSession()?.username ?? null,
  );
  const [pendingUser, setPendingUser] = useState('');
  const [lastError, setLastError] = useState('');
  // Mecánica armada (tera/mega/dynamax) que se aplicará al próximo movimiento.
  const [armed, setArmed] = useState<string | null>(null);
  // Elección hueco a hueco en dobles.
  const [dbl, setDbl] = useState<{
    slot: number;
    chosen: (string | null)[]; // comando por hueco (o 'pass'), null si sin decidir
    labels: (string | null)[]; // etiqueta legible por hueco (nombre del mov./cambio)
    targeting: Action | null;
    confirming: boolean;
  } | null>(null);
  // Singles: jugada a la espera de confirmación (no se envía hasta confirmar).
  const [confirm, setConfirm] = useState<{ command: string; label: string } | null>(null);
  // Team preview: orden de salida que voy armando (índices 1-based del equipo).
  const [teamOrder, setTeamOrder] = useState<number[]>([]);
  const [showHelp, setShowHelp] = useState(false);
  const [lang, setLang] = useState<Lang>(loadLang());
  // Avisos con la campana del terminal (tu turno, reto o MP nuevo).
  const [notify, setNotify] = useState<boolean>(loadNotify());
  // Equipos guardados y el selector de equipo abierto, si lo hay, con la
  // intención (buscar/retar/aceptar) que lo disparó. `teamsOpen` es la pantalla
  // de gestión de equipos.
  const [teams, setTeams] = useState<StoredTeam[]>(() => loadTeams());
  const [teamsOpen, setTeamsOpen] = useState(false);
  const [teamPick, setTeamPick] = useState<{
    formatId: string;
    formatName: string;
    intent: 'search' | 'challenge' | 'accept';
    user: string | null;
  } | null>(null);
  const L = t(lang);
  const battles = useRef<Map<string, BattleEntry>>(new Map());
  const usernameRef = useRef('');
  // El handler de mensajes se registra una vez; estas prefs se leen por ref para
  // que use siempre el valor actual.
  const langRef = useRef(lang);
  langRef.current = lang;
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  // Usuarios que ya me habían retado, para avisar solo de retos nuevos.
  const challengeKeysRef = useRef<Set<string>>(new Set());
  // Sala a la que acabo de pedir unirme, para enfocarla cuando el servidor la
  // abra.
  const pendingJoinRef = useRef<string | null>(null);

  // Campana del terminal. No suena si los avisos están desactivados, ni cuando
  // el aviso es de la sala que ya estás mirando (sería ruido).
  const bell = (roomId?: string) => {
    if (!notifyRef.current) return;
    if (roomId && roomId === activeIdRef.current) return;
    process.stdout.write('\x07');
  };

  const battleView = battleViews[activeId];
  const ended = battleResults[activeId];
  const inBattle = activeId.startsWith('battle-') && !!battleView;

  // ¿Turno de dobles con decisiones por hueco? (la vista previa de equipo y los
  // relevos de un solo hueco usan el flujo normal más abajo).
  const doublesTurn =
    inBattle &&
    !!battleView &&
    battleView.doubles &&
    !ended &&
    !battleView.waiting &&
    !battleView.teamPreview &&
    battleView.slots.length > 0;

  // Estado efectivo de la elección en dobles: si aún no hay progreso, se deriva
  // de los huecos (los que no deciden ya quedan como "pass").
  const dblActive =
    doublesTurn && battleView
      ? (dbl ?? {
          slot: battleView.slots.findIndex((s) => !s.pass),
          chosen: battleView.slots.map((s) => (s.pass ? 'pass' : null)),
          labels: battleView.slots.map((s) => (s.pass ? L.noAction : null)),
          targeting: null as Action | null,
          confirming: false,
        })
      : null;

  // Banquillo ya usado por otro hueco este turno (no puedes sacar dos veces al
  // mismo Pokémon).
  const usedSwitch = new Set<number>();
  if (dblActive) {
    for (const c of dblActive.chosen) {
      const m = c ? /^switch (\d+)/.exec(c) : null;
      if (m) usedSwitch.add(Number(m[1]));
    }
  }

  // Ya envié la jugada de este turno y espero al rival (bloquea la entrada).
  const sent = inBattle && !ended && !!pending[activeId];
  // Team preview: armo el orden de salida antes de que empiece la batalla.
  const teamPreviewTurn = inBattle && !!battleView && battleView.teamPreview && !ended && !sent;
  const pickSize = battleView?.pickTeamSize ?? battleView?.team.length ?? 0;
  // Singles esperando confirmación (no en dobles, ni en team preview, ni tras
  // enviar).
  const singlesConfirm =
    inBattle && !doublesTurn && !ended && !sent && !!confirm ? confirm : null;

  const confirmBtn: Action = {
    kind: 'move',
    name: L.confirmSend,
    detail: '',
    command: '',
    choice: '',
    disabled: false,
  };

  // Formatos con al menos un equipo guardado, y las opciones del selector cuando
  // está abierto (los equipos válidos para ese formato).
  const teamFormats = new Set(teams.map((tm) => tm.format));
  const pickActions: Action[] = teamPick
    ? teams
        .filter((tm) => tm.format === teamPick.formatId)
        .map((tm) => ({
          kind: 'search',
          name: tm.name,
          detail: unpackMons(tm.packed)
            .map((m) => m.species)
            .slice(0, 3)
            .join(', '),
          command: '',
          disabled: false,
          teamId: tm.id,
        }))
    : [];

  // Sala de chat (no global, ni batalla, ni MP): navegable por su lista de
  // usuarios y, al elegir uno, su submenú de retar/MP.
  const isChatRoom =
    activeId !== GLOBAL_ROOM && !activeId.startsWith('battle-') && !activeId.startsWith('pm-');
  const chatUsers = isChatRoom ? sortUsers(roomUsers[activeId] ?? []) : [];
  const chatActions: Action[] = userMenu
    ? [
        { kind: 'search', name: L.userChallenge(stripRank(userMenu)), detail: '', command: 'userchallenge', disabled: false },
        { kind: 'search', name: L.userPm(stripRank(userMenu)), detail: '', command: 'userpm', disabled: false },
      ]
    : chatUsers.map((u) => ({
        kind: 'search' as const,
        name: stripRank(u),
        detail: '',
        command: `user:${u}`,
        disabled: false,
      }));

  const actions =
    doublesTurn && dblActive && battleView
      ? dblActive.confirming
        ? [confirmBtn]
        : dblActive.targeting
          ? buildTargetActions(battleView, dblActive.slot, dblActive.targeting, lang)
          : buildSlotActions(battleView, dblActive.slot, usedSwitch, lang)
      : singlesConfirm
        ? [confirmBtn]
        : teamPreviewTurn && battleView
          ? buildTeamPreviewActions(battleView, teamOrder, lang)
          : inBattle && battleView && !battleView.waiting && !ended
          ? buildActions(battleView, lang)
          : activeId === GLOBAL_ROOM
            ? teamPick
              ? pickActions
              : buildHomeItems(formats, searching, expanded, challenges, challengeTo, account, lang, teamFormats, notify)
            : isChatRoom
              ? chatActions
              : [];
  const curCursor = effectiveCursor(actions, cursor);

  const doublesCtx: DoublesCtx | null =
    doublesTurn && dblActive && battleView
      ? {
          slot: dblActive.slot,
          total: battleView.slots.length,
          monName: battleView.me.active[dblActive.slot]?.name ?? '—',
          targeting: !!dblActive.targeting,
          confirming: dblActive.confirming,
          chosen: dblActive.labels,
          gimmicks: battleView.slots[dblActive.slot]?.gimmicks ?? [],
        }
      : null;
  const rootWidth = inBattle ? Math.min(cols, 120) : Math.min(cols, 64);
  const logLines = Math.max(8, rows - 10);
  // Registro adaptable: al lado del tablero si hay sitio, debajo si es estrecha.
  // Ancho suficiente para que quepan los datos del movimiento sin recortarse.
  const BOARD_W = 52;
  const wide = cols >= BOARD_W + 40;
  const boardW = wide ? BOARD_W : rootWidth;
  const logRows = wide ? logLines : Math.max(5, rows - 32);

  useEffect(() => {
    setMode(isNavRoom(activeId) ? 'nav' : 'input');
    setBuffer('');
    setInputPurpose('command');
    setChallengeTo(null);
    setTeamPick(null);
    setTeamsOpen(false);
    setUserMenu(null);
  }, [activeId]);

  // Al empezar un turno / relevo / preview se reinicia la elección pendiente
  // (dobles y confirmación de singles).
  useEffect(() => {
    setDbl(null);
    setConfirm(null);
    setTeamOrder([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, battleView?.turn, battleView?.forceSwitch, battleView?.teamPreview]);

  // La mecánica armada es por hueco: se desarma al cambiar de turno o de hueco
  // (pero NO al entrar en el submenú de objetivo, para no perderla).
  useEffect(() => {
    setArmed(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, battleView?.turn, battleView?.forceSwitch, battleView?.teamPreview, dbl?.slot]);

  // El cursor se recoloca en la primera opción válida al cambiar de turno, de
  // hueco o al entrar/salir del submenú de objetivo.
  useEffect(() => {
    setCursor(actions.length ? firstEnabled(actions) : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeId,
    battleView?.turn,
    battleView?.forceSwitch,
    battleView?.teamPreview,
    dbl?.slot,
    Boolean(dbl?.targeting),
    Boolean(dbl?.confirming),
    Boolean(confirm),
  ]);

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
    // Las salas de MP no existen en el servidor: solo se cierran localmente.
    if (!id.startsWith('pm-')) connection.send('/leave', id);
    removeRoom(id);
  };

  // Abre (o enfoca) la conversación privada con un usuario y salta a ella.
  const openPm = (user: string) => {
    const id = `pm-${toID(user)}`;
    setPmNames((n) => (n[id] ? n : { ...n, [id]: user.replace(/^[^A-Za-z0-9]+/, '') }));
    setRooms((prev) => ({
      order: prev.order.includes(id) ? prev.order : [...prev.order, id],
      messages: prev.messages[id] ? prev.messages : { ...prev.messages, [id]: [] },
    }));
    setActiveId(id);
    setMode('input');
  };

  const submit = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    // En una sala de MP, lo escrito se envía como privado al interlocutor.
    if (activeId.startsWith('pm-')) {
      connection.send(`/pm ${activeId.slice('pm-'.length)}, ${text}`, '');
      return;
    }
    connection.send(text, activeId === GLOBAL_ROOM ? '' : activeId);
  };

  useInput((ch, key) => {
    if (key.ctrl && ch === 'c') {
      connection.close();
      exit();
      return;
    }
    // La pantalla de equipos gestiona su propia entrada (salvo salir con Ctrl+C).
    if (teamsOpen) return;
    // Con la ayuda abierta, cualquier tecla la cierra (salvo Ctrl+C): así no
    // dependemos de cómo cada terminal codifique Escape.
    if (showHelp) {
      setShowHelp(false);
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
        if (inputPurpose === 'pm-user') {
          const user = buffer.trim();
          setInputPurpose('command');
          setBuffer('');
          if (user) openPm(user);
          else setMode('nav');
          return;
        }
        if (inputPurpose === 'join-room') {
          const room = buffer.trim();
          setInputPurpose('command');
          setBuffer('');
          setMode('nav');
          if (room) {
            const id = toID(room);
            pendingJoinRef.current = id; // enfocarla cuando el servidor la abra
            connection.send(`/join ${id}`, '');
          }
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
        // En salas de chat, nav sirve para recorrer la lista de usuarios.
        setMode('nav');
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

    if (ch === '?') {
      setShowHelp(true);
      return;
    }

    // Armar/desarmar una mecánica (tera/mega/dynamax) con su tecla. En dobles
    // son las del hueco que se está decidiendo. No se puede cambiar mientras se
    // confirma (la jugada ya está compuesta).
    if (inBattle && battleView && ch && !key.ctrl && !key.meta && !confirm && !dblActive?.confirming) {
      const gs =
        doublesTurn && dblActive
          ? (battleView.slots[dblActive.slot]?.gimmicks ?? [])
          : battleView.gimmicks;
      const g = gs.find((gm) => gm.key === ch);
      if (g) {
        setArmed((cur) => (cur === g.keyword ? null : g.keyword));
        return;
      }
    }

    if (key.upArrow) return setCursor((c) => nextEnabled(actions, c, -1));
    if (key.downArrow) return setCursor((c) => nextEnabled(actions, c, 1));
    if (key.return) {
      const a = actions[curCursor];
      if (!a || a.disabled) return;

      // --- Dobles: acumular la elección de cada hueco y, al completar todos,
      // enviar un único /choose con las decisiones separadas por comas. ---
      if (doublesTurn && dblActive && battleView) {
        if (pending[activeId]) return; // ya enviaste este turno

        // Pantalla de confirmación: envía el /choose combinado del turno.
        if (dblActive.confirming) {
          connection.send(combineChoice(dblActive.chosen), activeId);
          setPending((p) => ({ ...p, [activeId]: true }));
          return;
        }

        // Etiqueta de la mecánica armada, para mostrarla en el resumen.
        const g = battleView.slots[dblActive.slot]?.gimmicks.find((gm) => gm.keyword === armed);
        const tag = g ? ` (${g.label})` : '';
        const withGimmick = (choice: string) => (armed ? `${choice} ${armed}` : choice);

        // Registra la elección del hueco actual (comando + etiqueta legible) y
        // avanza. Cuando ya están todos, pasa a confirmar (NO se envía aún, para
        // poder revisar y cambiar con Esc).
        const commitSlot = (choice: string, label: string) => {
          const chosen = dblActive.chosen.slice();
          const labels = dblActive.labels.slice();
          chosen[dblActive.slot] = choice;
          labels[dblActive.slot] = label;
          const next = chosen.findIndex((c) => c === null);
          setDbl({
            slot: next === -1 ? dblActive.slot : next,
            chosen,
            labels,
            targeting: null,
            confirming: next === -1,
          });
        };

        if (a.kind === 'target') {
          const mv = dblActive.targeting?.name ?? '';
          commitSlot(withGimmick(a.choice ?? ''), `${mv} → ${a.name}${tag}`);
          return;
        }
        if (a.kind === 'switch') {
          commitSlot(a.choice ?? '', `↩ ${a.name}`);
          return;
        }
        if (a.kind === 'move') {
          if (a.needsTarget) {
            const targets = buildTargetActions(battleView, dblActive.slot, a, lang);
            if (targets.length > 1) {
              // Varios objetivos posibles: abre el submenú para elegir a quién.
              setDbl({ ...dblActive, targeting: a });
              return;
            }
            // Un único objetivo (o ninguno): se resuelve solo.
            const only = targets[0];
            const label = only ? `${a.name} → ${only.name}${tag}` : `${a.name}${tag}`;
            commitSlot(withGimmick(only?.choice ?? a.choice ?? ''), label);
            return;
          }
          commitSlot(withGimmick(a.choice ?? ''), `${a.name}${tag}`);
          return;
        }
        return;
      }

      // --- Team preview: acumulo el orden de salida. Al pulsar un Pokémon se
      // añade; al completar el número a llevar (o pulsar "enviar") se manda un
      // /choose team con el orden, completado con el resto en su orden. ---
      if (teamPreviewTurn && battleView) {
        if (pending[activeId]) return;
        const teamLen = battleView.team.length;
        if (a.command === 'teamsend') {
          setPending((p) => ({ ...p, [activeId]: true }));
          connection.send(teamPreviewCommand(teamOrder, teamLen, pickSize), activeId);
          return;
        }
        const pick = /^teampick (\d+)$/.exec(a.command);
        if (pick) {
          const idx = Number(pick[1]);
          if (teamOrder.includes(idx)) return;
          const next = [...teamOrder, idx];
          if (next.length >= pickSize) {
            setPending((p) => ({ ...p, [activeId]: true }));
            connection.send(teamPreviewCommand(next, teamLen, pickSize), activeId);
            setTeamOrder([]);
          } else {
            setTeamOrder(next);
          }
          return;
        }
        return;
      }

      // --- Singles: elegir una jugada la deja pendiente de confirmación; en la
      // pantalla de confirmación, Enter la envía. (La vista previa de equipo no
      // pasa por aquí: se maneja arriba.) ---
      if (inBattle && !doublesTurn && battleView && !battleView.teamPreview) {
        if (confirm) {
          if (!pending[activeId]) {
            setPending((p) => ({ ...p, [activeId]: true }));
            connection.send(confirm.command, activeId);
          }
          setConfirm(null);
          setArmed(null);
          return;
        }
        if (a.kind === 'move' || a.kind === 'switch') {
          if (pending[activeId]) return;
          const command = a.kind === 'move' && armed ? `${a.command} ${armed}` : a.command;
          const g = battleView.gimmicks.find((gm) => gm.keyword === armed);
          const tag = g ? ` (${g.label})` : '';
          setConfirm({ command, label: `${a.name}${tag}` });
          return;
        }
      }

      if (a.kind === 'lang') {
        setLang((cur) => {
          const next: Lang = cur === 'es' ? 'en' : 'es';
          saveLang(next);
          return next;
        });
        return;
      }
      if (a.kind === 'notify') {
        setNotify((cur) => {
          const next = !cur;
          saveNotify(next);
          return next;
        });
        return;
      }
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
      if (a.kind === 'pm') {
        setInputPurpose('pm-user');
        setMode('input');
        setBuffer('');
        return;
      }
      if (a.kind === 'join') {
        setInputPurpose('join-room');
        setMode('input');
        setBuffer('');
        return;
      }
      // Lista de usuarios: elegir uno abre su submenú; retar o enviarle un MP.
      if (a.command.startsWith('user:')) {
        setUserMenu(a.command.slice('user:'.length));
        setCursor(0);
        return;
      }
      if (a.command === 'userchallenge' && userMenu) {
        const u = stripRank(userMenu);
        setUserMenu(null);
        setActiveId(GLOBAL_ROOM);
        setChallengeTo(u);
        setMode('nav');
        return;
      }
      if (a.command === 'userpm' && userMenu) {
        openPm(stripRank(userMenu));
        setUserMenu(null);
        return;
      }
      if (a.kind === 'login') {
        setInputPurpose('login-user');
        setMode('input');
        setBuffer('');
        return;
      }
      if (a.kind === 'teams') {
        setTeamsOpen(true);
        return;
      }
      if (a.kind === 'logout') {
        connection.logout();
        clearSession();
        setAccount(null);
        return;
      }
      // Formato que necesita equipo: abre el selector con la intención elegida.
      if (a.pick) {
        setTeamPick({
          formatId: a.pick.formatId,
          formatName: a.pick.formatName,
          intent: a.pick.intent,
          user: a.pick.user ?? null,
        });
        setCursor(0);
        return;
      }
      // Equipo elegido en el selector: fija el equipo y lanza la acción.
      if (a.teamId && teamPick) {
        const team = teams.find((tm) => tm.id === a.teamId);
        if (team) {
          const [utm, action] = utmAndAction(
            teamPick.intent,
            teamPick.formatId,
            team.packed,
            teamPick.user ?? undefined,
          );
          connection.send(utm, '');
          connection.send(action, '');
        }
        setTeamPick(null);
        setCursor(0);
        if (challengeTo) setChallengeTo(null);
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
        // la mecánica armada se envía como sufijo del movimiento elegido
        const command =
          a.kind === 'move' && armed ? `${a.command} ${armed}` : a.command;
        connection.send(command, prefix);
        if (armed) setArmed(null);
        if (challengeTo) setChallengeTo(null);
      }
      return;
    }
    if (key.escape) {
      // Selector de equipo abierto: Esc vuelve a la lista de formatos.
      if (teamPick) {
        setTeamPick(null);
        setCursor(0);
        return;
      }
      // Chat: Esc cierra el submenú del usuario o, si no, vuelve a escribir.
      if (isChatRoom) {
        if (userMenu) setUserMenu(null);
        else setMode('input');
        setCursor(0);
        return;
      }
      // Team preview: Esc quita el último Pokémon del orden que estoy armando.
      if (teamPreviewTurn && teamOrder.length > 0) {
        setTeamOrder((o) => o.slice(0, -1));
        return;
      }
      // Dobles: Esc deshace. Si estoy eligiendo objetivo, vuelvo al menú del
      // hueco. Si no (eligiendo o confirmando), retrocedo al último hueco ya
      // decidido y lo dejo listo para rehacerlo.
      if (doublesTurn && dblActive && battleView && !pending[activeId]) {
        if (dblActive.targeting) {
          setDbl({ ...dblActive, targeting: null });
          return;
        }
        // Al confirmar, el propio hueco actual ya está decidido y es candidato.
        const from = dblActive.confirming ? dblActive.chosen.length - 1 : dblActive.slot - 1;
        let prev = -1;
        for (let i = from; i >= 0; i--) {
          if (dblActive.chosen[i] && dblActive.chosen[i] !== 'pass') {
            prev = i;
            break;
          }
        }
        if (prev !== -1) {
          const chosen = dblActive.chosen.slice();
          const labels = dblActive.labels.slice();
          chosen[prev] = null;
          labels[prev] = null;
          setDbl({ slot: prev, chosen, labels, targeting: null, confirming: false });
        }
        return;
      }
      // Singles: Esc en la confirmación vuelve al menú para cambiar la jugada.
      if (singlesConfirm && !pending[activeId]) {
        setConfirm(null);
        return;
      }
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
      let id = routeOf(msg.type, room);

      // Un MP va a la sala de su conversación (basada en el otro interlocutor),
      // no a la global; así se lee y responde como una sala más.
      if (msg.type === 'pm') {
        const pm = pmRoom(msg.body, usernameRef.current);
        id = pm.id;
        setPmNames((n) => (n[id] ? n : { ...n, [id]: pm.name }));
        // Aviso solo si el MP es entrante (no el eco de lo que envío yo).
        const from = msg.body.split('|')[0] ?? '';
        if (toID(from) !== toID(usernameRef.current)) bell(id);
      }

      // Lista de usuarios de la sala: alta inicial, entradas, salidas y cambios
      // de nombre.
      if (USER_EVENTS.has(msg.type) && id !== GLOBAL_ROOM) {
        setRoomUsers((r) => ({
          ...r,
          [id]: applyUserEvent(r[id] ?? [], msg.type, msg.body),
        }));
      }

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
        // challengesFrom es el estado completo y autoritativo de los retos que
        // me han enviado: lo REEMPLAZAMOS (no fusionar), así los retos que
        // acepto, rechazo o que el rival retira desaparecen de la lista.
        try {
          const j = JSON.parse(msg.body) as {
            challengesFrom?: Record<string, string>;
          };
          const from = j.challengesFrom ?? {};
          // Aviso si aparece un reto de alguien que no estaba antes.
          const keys = Object.keys(from);
          if (keys.some((u) => !challengeKeysRef.current.has(u))) bell();
          challengeKeysRef.current = new Set(keys);
          setChallenges(from);
        } catch {
          // ignore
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

      // Enfocar la sala que pedí unirme, en cuanto el servidor la abre.
      if (id === pendingJoinRef.current) {
        pendingJoinRef.current = null;
        setActiveId(id);
      }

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
          // Aviso cuando me toca decidir (movimiento, relevo o vista previa).
          const r = entry.request;
          const fs = r?.forceSwitch;
          const needsSwitch = Array.isArray(fs) ? fs.some(Boolean) : Boolean(fs);
          if (r && !r.wait && (!!r.active || needsSwitch || !!r.teamPreview)) bell(id);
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
            // |raw| trae el cambio de ELO al terminar (HTML): lo pasamos a texto
            if (out.length === 0 && msg.type === 'raw') {
              const t = stripHtml(msg.body);
              if (t) out = [t];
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
        const view = snapshot(entry.battle, entry.myId, entry.request, langRef.current);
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
  const badge = statusBadge(status, L);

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
          <Box key={id} marginRight={1}>
            <Text
              color={id === activeId ? 'black' : 'gray'}
              backgroundColor={id === activeId ? 'cyan' : undefined}
              bold={id === activeId}
            >
              {' '}
              {tabLabel(id, L, pmNames)}
              {' '}
            </Text>
          </Box>
        ))}
      </Box>

      {status !== 'connected' && lastError ? (
        <Text color="red">⚠ {lastError}</Text>
      ) : null}

      {inBattle && timers[activeId]?.on ? (
        <Text color="yellow" wrap="wrap">
          ⏱ {timers[activeId]?.text}
        </Text>
      ) : null}

      {showHelp ? (
        <HelpPanel width={rootWidth} minHeight={logLines} lang={lang} />
      ) : inBattle && battleView ? (
        <Box flexDirection={wide ? 'row' : 'column'}>
          <BattleBoard
            view={battleView}
            actions={actions}
            cursor={curCursor}
            result={ended}
            armed={armed}
            doubles={doublesCtx}
            confirmLabel={singlesConfirm?.label ?? null}
            sent={sent}
            teamOrder={
              teamPreviewTurn
                ? teamOrder.map(
                    (idx) => battleView.team.find((tm) => tm.index === idx)?.name ?? `#${idx}`,
                  )
                : undefined
            }
            width={boardW}
            lang={lang}
          />
          <Panel
            title={L.logTitle}
            width={wide ? undefined : boardW}
            flexGrow={wide ? 1 : undefined}
            minHeight={wide ? logLines : logRows}
          >
            {(battleLogs[activeId] ?? []).slice(-logRows).map((l, i) => {
              const s = styleLogLine(l, lang);
              return (
                <Text key={i} wrap="truncate-end" color={s.color} bold={s.bold} dimColor={s.dim}>
                  {s.text}
                </Text>
              );
            })}
          </Panel>
        </Box>
      ) : activeId === GLOBAL_ROOM && teamsOpen ? (
        <TeamsScreen
          teams={teams}
          formats={formats}
          width={rootWidth}
          rows={logLines}
          lang={lang}
          onChange={() => setTeams(loadTeams())}
          onClose={() => setTeamsOpen(false)}
        />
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
            pickTeam={teamPick ? L.pickTeamHint(teamPick.formatName) : null}
            rows={logLines}
            lang={lang}
          />
        </Box>
      ) : (
        <Box flexDirection="row" minHeight={logLines}>
          <Box
            flexDirection="column"
            borderStyle="round"
            borderColor="gray"
            paddingX={1}
            flexGrow={1}
            minHeight={logLines}
          >
            <ChatLog messages={messages} lines={logLines} />
          </Box>
          {isChatRoom && userMenu ? (
            <Panel title={stripRank(userMenu)} titleColor="cyan" width={24} minHeight={logLines}>
              {chatActions.map((a, i) => (
                <Text key={i} color={i === curCursor ? 'cyan' : undefined} bold={i === curCursor}>
                  {i === curCursor ? '▶ ' : '  '}
                  {a.name}
                </Text>
              ))}
            </Panel>
          ) : isChatRoom ? (
            <UserList
              users={chatUsers}
              cursor={curCursor}
              active={mode === 'nav'}
              width={24}
              height={logLines}
              lang={lang}
            />
          ) : null}
        </Box>
      )}

      {!teamsOpen ? (
        <Box>
          {mode === 'input' ? (
            <>
              <Text color="cyan">
                {inputPurpose === 'challenge'
                  ? L.promptChallenge
                  : inputPurpose === 'pm-user'
                    ? L.promptPm
                    : inputPurpose === 'join-room'
                      ? L.promptJoin
                      : inputPurpose === 'login-user'
                        ? L.promptUser
                        : inputPurpose === 'login-pass'
                          ? L.promptPass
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
            <Text dimColor>{L.inputHintType}</Text>
          )}
        </Box>
      ) : null}

      {teamsOpen ? null : (
      <Text dimColor>
        {showHelp
          ? L.footHelp
          : mode === 'input'
            ? L.footInput
            : doublesTurn && dblActive
              ? dblActive.confirming
                ? L.footConfirm
                : L.footDoubles(
                    (battleView?.slots[dblActive.slot]?.gimmicks ?? [])
                      .map((g) => g.key)
                      .join('/') || null,
                  )
              : singlesConfirm
                ? L.footConfirm
                : inBattle
                  ? L.footBattle(
                      battleView && battleView.gimmicks.length > 0
                        ? battleView.gimmicks.map((g) => g.key).join('/')
                        : null,
                    )
                  : L.footNav}
      </Text>
      )}
    </Box>
  );
}
