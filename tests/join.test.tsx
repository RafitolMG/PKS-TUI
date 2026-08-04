import { beforeEach, describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { render } from 'ink-testing-library';
import { App } from '../src/ui/App';

const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');

class FakeConn extends EventEmitter {
  sent: { msg: string; room: string }[] = [];
  connect() {}
  close() {}
  send(msg: string, room = '') {
    this.sent.push({ msg, room });
  }
  login() {}
  logout() {}
}

beforeEach(() => {
  process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), 'pks-join-'));
});

describe('unirse a una sala (integración)', () => {
  it('envía /join y enfoca la sala cuando el servidor la abre', async () => {
    const conn = new FakeConn();
    const { lastFrame, stdin } = render(<App connection={conn as never} />);
    const frame = () => strip(lastFrame() ?? '');

    conn.emit('line', '|updateuser| Yo|1|0|{}', '');
    await vi.waitFor(() => expect(frame()).toContain('Yo'));

    // Ir al menú «Unirse a una sala…».
    for (let i = 0; i < 8; i++) {
      if (/▶.*(Unirse a una sala|Join a room)/.test(frame())) break;
      stdin.write('\x1b[B');
      await vi.waitFor(() => {});
    }
    stdin.write('\r');
    await vi.waitFor(() => expect(frame()).toMatch(/Sala:|Room:/));

    // Escribir el nombre y enviar.
    for (const ch of 'help') stdin.write(ch);
    await vi.waitFor(() => expect(frame()).toContain('help'));
    stdin.write('\r');
    await vi.waitFor(() =>
      expect(conn.sent).toContainEqual({ msg: '/join help', room: '' }),
    );

    // El servidor abre la sala: aparece y se enfoca (se ve su lista de usuarios).
    conn.emit('line', '|init|chat', 'help');
    conn.emit('line', '|users|2, Yo,@Staff', 'help');
    conn.emit('line', '|c| Staff|hola', 'help');
    await vi.waitFor(() => {
      const f = frame();
      expect(f).toContain('USUARIOS');
      expect(f).toContain('Staff');
    });
  });
});
