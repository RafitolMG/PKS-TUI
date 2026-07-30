import { EventEmitter } from 'node:events';
import WebSocket from 'ws';
import { passwordLogin as apiLogin, sessionUpkeep as apiUpkeep } from './login';
import type { Session } from './session';

export type ConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'closed'
  | 'error';

export interface ConnectionOptions {
  url: string;
  username: string;
  autojoin: string[];
  password?: string;
  session?: Session;
}

const MAX_BACKOFF = 30_000;

export class ShowdownConnection extends EventEmitter {
  private ws?: WebSocket;
  private joined = false;
  private closing = false;
  private attempts = 0;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private name: string;
  private challstr = '';
  private session?: Session;
  // Tras un logout explícito no reautenticamos aunque haya contraseña en la
  // config, para que cerrar sesión sea definitivo aun si reconectamos.
  private loggedOut = false;

  constructor(private readonly opts: ConnectionOptions) {
    super();
    this.name = opts.username;
    this.session = opts.session;
  }

  connect(): void {
    if (this.ws) return;
    this.closing = false;
    this.emit('status', 'connecting');

    const ws = new WebSocket(this.opts.url);
    this.ws = ws;

    ws.on('open', () => {
      this.attempts = 0;
      this.joined = false; // rehacer login/autojoin tras (re)conectar
      this.name = this.opts.username;
      this.emit('status', 'connected');
    });
    ws.on('message', (data) => this.handleFrame(data.toString()));
    ws.on('close', () => {
      if (this.ws !== ws) return;
      this.ws = undefined;
      this.emit('status', 'closed');
      if (!this.closing) this.scheduleReconnect();
    });
    ws.on('error', (err: Error) => {
      this.emit('error', err);
      this.emit('status', 'error');
    });
  }

  private scheduleReconnect(): void {
    const delay = Math.min(MAX_BACKOFF, 1000 * 2 ** this.attempts);
    this.attempts++;
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  send(message: string, room = ''): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(`${room}|${message}`);
    }
  }

  close(): void {
    this.closing = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ws) {
      this.ws.removeAllListeners();
      this.ws.close();
      this.ws = undefined;
    }
  }

  // Si el frame empieza por '>', su primera línea es el id de la sala.
  private handleFrame(frame: string): void {
    let room = '';
    let body = frame;

    if (frame.startsWith('>')) {
      const newline = frame.indexOf('\n');
      room = frame.slice(1, newline === -1 ? undefined : newline);
      body = newline === -1 ? '' : frame.slice(newline + 1);
    }

    for (const line of body.split('\n')) {
      if (line.length === 0) continue;
      this.emit('line', line, room);
      this.handleLine(line);
    }
  }

  // Autenticación al recibir el challstr: sesión guardada (upkeep) >
  // contraseña (login) > invitado (assertion vacío, servidores --no-security).
  private authenticate(): void {
    if (this.session) {
      void this.upkeep(this.session);
    } else if (this.opts.password && !this.loggedOut) {
      void this.passwordLogin(this.opts.username, this.opts.password);
    } else {
      this.send(`/trn ${this.name},0,`);
    }
  }

  private async upkeep(session: Session): Promise<void> {
    try {
      const assertion = await apiUpkeep(
        this.challstr,
        session.username,
        session.sid,
      );
      if (assertion) {
        this.name = session.username;
        this.send(`/trn ${session.username},0,${assertion}`);
      } else {
        this.session = undefined;
        this.emit('loggedout');
      }
    } catch {
      this.session = undefined;
      this.emit('loggedout');
    }
  }

  private async passwordLogin(username: string, password: string): Promise<void> {
    try {
      const { assertion, sid } = await apiLogin(this.challstr, username, password);
      if (assertion) {
        this.name = username;
        this.send(`/trn ${username},0,${assertion}`);
        if (sid) {
          this.session = { username, sid };
          this.emit('session', this.session);
        }
      } else {
        this.emit(
          'error',
          new Error('Login fallido: usuario o contraseña incorrectos'),
        );
      }
    } catch (e) {
      this.emit('error', e instanceof Error ? e : new Error(String(e)));
    }
  }

  /** Inicia sesión con un usuario registrado mientras ya estás conectado. */
  login(username: string, password: string): void {
    if (!this.challstr) {
      this.emit('error', new Error('Aún no listo para iniciar sesión'));
      return;
    }
    this.loggedOut = false;
    void this.passwordLogin(username, password);
  }

  /** Cierra la sesión y vuelve a invitado. */
  logout(): void {
    this.loggedOut = true;
    this.session = undefined;
    this.name = this.opts.username;
    this.send('/logout');
    this.emit('loggedout');
  }

  private handleLine(line: string): void {
    if (line.startsWith('|challstr|')) {
      this.challstr = line.slice('|challstr|'.length);
      this.authenticate();
      return;
    }

    // invitado: si el nombre está pillado, probamos otro sufijo
    if (
      line.startsWith('|nametaken|') &&
      !this.opts.password &&
      !this.session
    ) {
      this.name = `${this.opts.username}${Math.floor(Math.random() * 1000)}`;
      this.send(`/trn ${this.name},0,`);
      return;
    }

    // named=1 -> ya identificados; entramos a las salas de autojoin una vez
    if (line.startsWith('|updateuser|')) {
      const named = line.split('|')[3];
      if (named === '1' && !this.joined) {
        this.joined = true;
        for (const room of this.opts.autojoin) {
          this.send(`/join ${room}`);
        }
      }
    }
  }
}
