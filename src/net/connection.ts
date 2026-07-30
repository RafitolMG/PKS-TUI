import { EventEmitter } from 'node:events';
import WebSocket from 'ws';
import { getAssertion } from './login';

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
}

const MAX_BACKOFF = 30_000;

export class ShowdownConnection extends EventEmitter {
  private ws?: WebSocket;
  private joined = false;
  private closing = false;
  private attempts = 0;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private name: string;

  constructor(private readonly opts: ConnectionOptions) {
    super();
    this.name = opts.username;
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

  private async loginWithPassword(challstr: string): Promise<void> {
    try {
      const assertion = await getAssertion(
        challstr,
        this.opts.username,
        this.opts.password!,
      );
      if (assertion) {
        this.send(`/trn ${this.opts.username},0,${assertion}`);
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

  private handleLine(line: string): void {
    if (line.startsWith('|challstr|')) {
      const challstr = line.slice('|challstr|'.length);
      if (this.opts.password) {
        // usuario registrado: pedimos un assertion al servidor de login
        void this.loginWithPassword(challstr);
      } else {
        // invitado en servidores --no-security (assertion vacío)
        this.send(`/trn ${this.name},0,`);
      }
      return;
    }

    // sin contraseña: si el nombre está pillado, probamos otro sufijo
    if (line.startsWith('|nametaken|') && !this.opts.password) {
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
