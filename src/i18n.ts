// Catálogo de traducciones de la interfaz (español e inglés): los componentes
// leen su idioma con t(lang). El registro de batalla se traduce en logstyle.ts.

export type Lang = 'es' | 'en';
export const LANGS: Lang[] = ['es', 'en'];

export interface LegendRow {
  sym: string;
  color?: string;
  desc: string;
}

export interface Dict {
  // Estado de conexión
  stIdle: string;
  stConnecting: string;
  stConnected: string;
  stClosed: string;
  stError: string;
  battleTab: string;

  // Pantalla de inicio
  connectedAs: string;
  challengePre: string;
  challengePost: string;
  searching: (list: string) => string;
  homeHint: string;
  loading: string;
  moreOptions: string;

  // Ítems del menú de inicio
  login: string;
  logout: (account: string) => string;
  challengeUser: string;
  pmUser: string;
  joinRoom: string;
  usersTitle: string;
  usersHint: string;
  userChallenge: (user: string) => string;
  userPm: (user: string) => string;
  acceptChallenge: (user: string) => string;
  quickMatch: string;
  langToggle: string;
  notifyToggle: (on: boolean) => string;
  detChallenge: string;
  detSearching: string;
  detNeedChallenge: string;
  detNeedTeam: string;
  detTeam: string;
  pickTeamHint: (format: string) => string;

  // Pantalla de equipos
  teamsMenu: string;
  teamsTitle: string;
  teamsEmpty: string;
  teamsImport: string;
  teamsCount: (n: number) => string;
  teamsPasteHint: string;
  teamsNamePrompt: string;
  teamsFormatPrompt: string;
  teamsRenamePrompt: string;
  teamsExportHint: string;
  teamsListHint: string;
  teamsDetailHint: string;
  teamsFormatUnknown: string;

  // Entrada y pies de página
  promptChallenge: string;
  promptPm: string;
  promptJoin: string;
  promptUser: string;
  promptPass: string;
  inputHintType: string;
  footHelp: string;
  footInput: string;
  footBattle: (mechKeys: string | null) => string;
  footNav: string;

  // Tablero de batalla
  foeTitle: string;
  youTitle: string;
  actionsTitle: string;
  resultTitle: string;
  logTitle: string;
  turn: string;
  fainted: string;
  spd: string;
  base: string;
  statShort: [string, string, string, string, string, string];
  waiting: string;
  teamPreview: string;
  mustSwitch: string;
  doubles: string;
  targetFoe: string;
  targetAlly: string;
  chooseTarget: string;
  slotOf: (n: number, total: number, mon: string) => string;
  choosing: string;
  noAction: string;
  confirmSend: string;
  confirmPrompt: string;
  confirmSingle: (label: string) => string;
  footDoubles: (mechKeys: string | null) => string;
  footConfirm: string;
  gimmick: string;
  switchSep: string;
  cantSwitch: string;
  pow: string;
  acc: string;
  prio: string;
  won: string;
  lost: string;
  tie: string;
  winner: (name: string) => string;
  closeBanner: string;
  startDefault: string;
  teamSend: string;
  teamOrderLabel: (names: string) => string;
  teamPreviewHint: string;

  // Ayuda
  helpTitle: string;
  helpSymbols: string;
  helpKeys: string;
  legend: LegendRow[];
  keys: Array<[string, string]>;
}

const es: Dict = {
  stIdle: '○ inactivo',
  stConnecting: '◌ conectando…',
  stConnected: '● conectado',
  stClosed: '○ cerrado',
  stError: '✕ error',
  battleTab: 'batalla',

  connectedAs: 'Conectado como ',
  challengePre: 'Retando a ',
  challengePost: ' · elige modo · Esc cancela',
  searching: (list) => `Buscando: ${list} · Enter cancela`,
  homeHint: 'Enter despliega una categoría o busca partida',
  loading: 'Cargando…',
  moreOptions: 'más opciones',

  login: 'Iniciar sesión',
  logout: (account) => `Cerrar sesión (${account})`,
  challengeUser: '＋ Retar a un usuario…',
  pmUser: '✉ Enviar un MP…',
  joinRoom: '＃ Unirse a una sala…',
  usersTitle: 'USUARIOS',
  usersHint: 'Enter: retar o MP',
  userChallenge: (user) => `⚔ Retar a ${user}`,
  userPm: (user) => `✉ MP a ${user}`,
  acceptChallenge: (user) => `Aceptar reto de ${user}`,
  quickMatch: '★ Partida rápida',
  langToggle: '🌐 Idioma: Español ⇄ English',
  notifyToggle: (on) => (on ? '🔔 Avisos: sí' : '🔕 Avisos: no'),
  detChallenge: 'retar',
  detSearching: 'buscando…',
  detNeedChallenge: 'reto',
  detNeedTeam: 'equipo',
  detTeam: 'equipo ✓',
  pickTeamHint: (format) => `Elige equipo para ${format} · Esc cancela`,

  teamsMenu: '📋 Mis equipos…',
  teamsTitle: 'EQUIPOS',
  teamsEmpty: 'No tienes equipos guardados. Importa uno pegándolo.',
  teamsImport: '＋ Importar equipo (pegar)',
  teamsCount: (n) => `${n} Pokémon`,
  teamsPasteHint: 'Pega tu equipo exportado de Showdown · Esc cancela',
  teamsNamePrompt: 'Nombre del equipo: ',
  teamsFormatPrompt: 'Elige el formato del equipo · Esc cancela',
  teamsRenamePrompt: 'Nuevo nombre: ',
  teamsExportHint: 'Selecciona y copia el texto · Esc volver',
  teamsListHint: '↑↓ elegir · Enter abrir · Esc volver',
  teamsDetailHint: '[r] renombrar · [b] borrar · [e] exportar · Esc volver',
  teamsFormatUnknown: 'sin formato',

  promptChallenge: 'Retar a: ',
  promptPm: 'MP a: ',
  promptJoin: 'Sala: ',
  promptUser: 'Usuario: ',
  promptPass: 'Contraseña: ',
  inputHintType: '❯ (Tab para escribir)',
  footHelp: 'cualquier tecla cierra la ayuda',
  footInput: 'Enter enviar · Tab volver · ←→ sala · Ctrl+W cerrar · Ctrl+C salir',
  footBattle: (mechKeys) =>
    `↑↓ elegir · Enter${mechKeys ? ` · ${mechKeys} mecánica` : ''} · Ctrl+T timer · ? ayuda`,
  footNav: '↑↓ elegir · Enter buscar · Tab escribir · ←→ sala · ? ayuda',

  foeTitle: 'RIVAL',
  youTitle: 'TÚ',
  actionsTitle: 'ACCIONES',
  resultTitle: 'RESULTADO',
  logTitle: 'REGISTRO',
  turn: 'turno',
  fainted: 'debilitado',
  spd: 'Vel',
  base: 'Base',
  statShort: ['PS', 'At', 'Def', 'AtEsp', 'DefEsp', 'Vel'],
  waiting: 'Esperando al rival…',
  teamPreview: 'Vista previa de equipo',
  mustSwitch: '¡Debes cambiar!',
  doubles: 'Dobles: elige acción para cada hueco',
  targetFoe: 'rival',
  targetAlly: 'aliado',
  chooseTarget: '¿A quién apunta?',
  slotOf: (n, total, mon) => `Hueco ${n}/${total} · ${mon}`,
  choosing: 'eligiendo…',
  noAction: '—',
  confirmSend: '✔ Confirmar y enviar',
  confirmPrompt: 'Revisa las jugadas',
  confirmSingle: (label) => `Vas a usar: ${label}`,
  footDoubles: (mechKeys) =>
    `↑↓ elegir · Enter · Esc atrás${mechKeys ? ` · ${mechKeys} mecánica` : ''} · ? ayuda`,
  footConfirm: 'Enter enviar la jugada · Esc para cambiar · ? ayuda',
  gimmick: 'mecánica',
  switchSep: '── cambiar ──',
  cantSwitch: '(no puedes cambiar)',
  pow: 'Pot',
  acc: 'Prec',
  prio: 'Prio',
  won: '★ GANASTE',
  lost: '✕ PERDISTE',
  tie: '= EMPATE',
  winner: (name) => `Ganó ${name}`,
  closeBanner: 'Ctrl+W para cerrar',
  startDefault: 'Empezar (orden por defecto)',
  teamSend: '✔ Enviar este orden',
  teamOrderLabel: (names) => `Orden de salida: ${names}`,
  teamPreviewHint: 'Enter añade al orden · Esc quita el último',

  helpTitle: 'AYUDA',
  helpSymbols: 'Símbolos y colores',
  helpKeys: 'Teclas',
  legend: [
    { sym: '▶', color: 'cyan', desc: 'opción seleccionada' },
    { sym: '2× / 4×', color: 'greenBright', desc: 'muy eficaz contra el rival' },
    { sym: '½× / ¼×', color: 'red', desc: 'poco eficaz' },
    { sym: '0×', color: 'gray', desc: 'sin efecto (inmune)' },
    { sym: '○', color: 'gray', desc: 'Pokémon del rival aún sin revelar' },
    { sym: 'Pokémon', color: 'gray', desc: 'de tu equipo, ya visto por el rival (atenuado)' },
    { sym: '▲', color: 'redBright', desc: 'peligros en el terreno (rocas, púas…)' },
    { sym: '@', color: 'cyan', desc: 'objeto equipado' },
    { sym: 'Tera', color: 'magenta', desc: 'teratipo disponible' },
    { sym: '[t] [m] [d]', color: 'magentaBright', desc: 'mecánica: pulsa la tecla para armarla' },
  ],
  keys: [
    ['↑↓', 'elegir opción'],
    ['←→', 'cambiar de sala'],
    ['Enter', 'confirmar / enviar'],
    ['Tab', 'escribir / volver'],
    ['Ctrl+T', 'activar/parar el timer'],
    ['Ctrl+W', 'cerrar sala · Ctrl+C salir'],
    ['Esc / ?', 'cerrar (cualquier tecla)'],
  ],
};

const en: Dict = {
  stIdle: '○ idle',
  stConnecting: '◌ connecting…',
  stConnected: '● connected',
  stClosed: '○ closed',
  stError: '✕ error',
  battleTab: 'battle',

  connectedAs: 'Connected as ',
  challengePre: 'Challenging ',
  challengePost: ' · pick a mode · Esc cancels',
  searching: (list) => `Searching: ${list} · Enter cancels`,
  homeHint: 'Enter opens a category or searches for a match',
  loading: 'Loading…',
  moreOptions: 'more options',

  login: 'Log in',
  logout: (account) => `Log out (${account})`,
  challengeUser: '＋ Challenge a user…',
  pmUser: '✉ Send a PM…',
  joinRoom: '＃ Join a room…',
  usersTitle: 'USERS',
  usersHint: 'Enter: challenge or PM',
  userChallenge: (user) => `⚔ Challenge ${user}`,
  userPm: (user) => `✉ PM ${user}`,
  acceptChallenge: (user) => `Accept challenge from ${user}`,
  quickMatch: '★ Quick match',
  langToggle: '🌐 Language: English ⇄ Español',
  notifyToggle: (on) => (on ? '🔔 Alerts: on' : '🔕 Alerts: off'),
  detChallenge: 'challenge',
  detSearching: 'searching…',
  detNeedChallenge: 'challenge',
  detNeedTeam: 'team',
  detTeam: 'team ✓',
  pickTeamHint: (format) => `Choose a team for ${format} · Esc cancels`,

  teamsMenu: '📋 My teams…',
  teamsTitle: 'TEAMS',
  teamsEmpty: 'No saved teams yet. Import one by pasting it.',
  teamsImport: '＋ Import team (paste)',
  teamsCount: (n) => `${n} Pokémon`,
  teamsPasteHint: 'Paste your Showdown-exported team · Esc cancels',
  teamsNamePrompt: 'Team name: ',
  teamsFormatPrompt: 'Choose the team format · Esc cancels',
  teamsRenamePrompt: 'New name: ',
  teamsExportHint: 'Select and copy the text · Esc back',
  teamsListHint: '↑↓ choose · Enter open · Esc back',
  teamsDetailHint: '[r] rename · [b] delete · [e] export · Esc back',
  teamsFormatUnknown: 'no format',

  promptChallenge: 'Challenge: ',
  promptPm: 'PM to: ',
  promptJoin: 'Room: ',
  promptUser: 'User: ',
  promptPass: 'Password: ',
  inputHintType: '❯ (Tab to type)',
  footHelp: 'any key closes help',
  footInput: 'Enter send · Tab back · ←→ room · Ctrl+W close · Ctrl+C quit',
  footBattle: (mechKeys) =>
    `↑↓ choose · Enter${mechKeys ? ` · ${mechKeys} gimmick` : ''} · Ctrl+T timer · ? help`,
  footNav: '↑↓ choose · Enter search · Tab type · ←→ room · ? help',

  foeTitle: 'FOE',
  youTitle: 'YOU',
  actionsTitle: 'ACTIONS',
  resultTitle: 'RESULT',
  logTitle: 'LOG',
  turn: 'turn',
  fainted: 'fainted',
  spd: 'Spe',
  base: 'Base',
  statShort: ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'],
  waiting: 'Waiting for opponent…',
  teamPreview: 'Team preview',
  mustSwitch: 'You must switch!',
  doubles: 'Doubles: choose an action for each slot',
  targetFoe: 'foe',
  targetAlly: 'ally',
  chooseTarget: 'Choose a target',
  slotOf: (n, total, mon) => `Slot ${n}/${total} · ${mon}`,
  choosing: 'choosing…',
  noAction: '—',
  confirmSend: '✔ Confirm & send',
  confirmPrompt: 'Review your choices',
  confirmSingle: (label) => `You'll use: ${label}`,
  footDoubles: (mechKeys) =>
    `↑↓ choose · Enter · Esc back${mechKeys ? ` · ${mechKeys} gimmick` : ''} · ? help`,
  footConfirm: 'Enter sends the turn · Esc to change · ? help',
  gimmick: 'gimmick',
  switchSep: '── switch ──',
  cantSwitch: "(can't switch)",
  pow: 'Pow',
  acc: 'Acc',
  prio: 'Prio',
  won: '★ YOU WON',
  lost: '✕ YOU LOST',
  tie: '= TIE',
  winner: (name) => `${name} won`,
  closeBanner: 'Ctrl+W to close',
  startDefault: 'Start (default order)',
  teamSend: '✔ Send this order',
  teamOrderLabel: (names) => `Lead order: ${names}`,
  teamPreviewHint: 'Enter adds to order · Esc removes last',

  helpTitle: 'HELP',
  helpSymbols: 'Symbols & colors',
  helpKeys: 'Keys',
  legend: [
    { sym: '▶', color: 'cyan', desc: 'selected option' },
    { sym: '2× / 4×', color: 'greenBright', desc: 'very effective against the foe' },
    { sym: '½× / ¼×', color: 'red', desc: 'not very effective' },
    { sym: '0×', color: 'gray', desc: 'no effect (immune)' },
    { sym: '○', color: 'gray', desc: "foe's Pokémon not yet revealed" },
    { sym: 'Pokémon', color: 'gray', desc: 'of your team, already seen by the foe (dimmed)' },
    { sym: '▲', color: 'redBright', desc: 'field hazards (rocks, spikes…)' },
    { sym: '@', color: 'cyan', desc: 'held item' },
    { sym: 'Tera', color: 'magenta', desc: 'available tera type' },
    { sym: '[t] [m] [d]', color: 'magentaBright', desc: 'gimmick: press the key to arm it' },
  ],
  keys: [
    ['↑↓', 'choose option'],
    ['←→', 'switch room'],
    ['Enter', 'confirm / send'],
    ['Tab', 'type / go back'],
    ['Ctrl+T', 'start/stop the timer'],
    ['Ctrl+W', 'close room · Ctrl+C quit'],
    ['Esc / ?', 'close (any key)'],
  ],
};

const DICTS: Record<Lang, Dict> = { es, en };

export function t(lang: Lang): Dict {
  return DICTS[lang];
}
