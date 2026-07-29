import { EventEmitter } from 'node:events';
import WebSocket from 'ws';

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
}

export class ShowdownConnection extends EventEmitter {
  private ws?: WebSocket;
  private joined = false;

  constructor(private readonly opts: ConnectionOptions) {
    super();
  }

  connect(): void {
    if (this.ws) return;
    this.emit('status', 'connecting');

    const ws = new WebSocket(this.opts.url);
    this.ws = ws;

    ws.on('open', () => this.emit('status', 'connected'));
    ws.on('message', (data) => this.handleFrame(data.toString()));
    ws.on('close', () => {
      this.ws = undefined;
      this.emit('status', 'closed');
    });
    ws.on('error', (err: Error) => {
      this.emit('error', err);
      this.emit('status', 'error');
    });
  }

  send(message: string, room = ''): void {
    this.ws?.send(`${room}|${message}`);
  }

  close(): void {
    this.ws?.close();
    this.ws = undefined;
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

  private handleLine(line: string): void {
    // login de invitado en servidores --no-security (assertion vacío)
    if (line.startsWith('|challstr|')) {
      this.send(`/trn ${this.opts.username},0,`);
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
