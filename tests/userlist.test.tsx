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
  process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), 'pks-ul-'));
});

describe('lista de usuarios (integración)', () => {
  it('muestra la sala, navega los usuarios y abre un MP desde el submenú', async () => {
    const conn = new FakeConn();
    const { lastFrame, stdin } = render(<App connection={conn as never} />);
    const frame = () => strip(lastFrame() ?? '');

    conn.emit('line', '|updateuser| Yo|1|0|{}', '');
    conn.emit('line', '|users|3, Yo,@Mod,+Rafa', 'lobby');
    conn.emit('line', '|j| Ana', 'lobby');

    // Enfocar la sala y ver el panel de usuarios con su contador.
    await vi.waitFor(() => expect(frame()).toContain('lobby'));
    stdin.write('\x1b[C');
    await vi.waitFor(() => {
      const f = frame();
      expect(f).toContain('USUARIOS');
      expect(f).toContain('Rafa');
      expect(f).toContain('Ana'); // el que se unió aparece
    });

    // Tab a navegación, bajar hasta Rafa y abrir su submenú.
    stdin.write('\t');
    await vi.waitFor(() => expect(frame()).toContain('Enter: retar o MP'));
    for (let i = 0; i < 4; i++) {
      if (/▶.*Rafa/.test(frame())) break;
      stdin.write('\x1b[B');
      await vi.waitFor(() => {}); // deja re-renderizar
    }
    expect(frame()).toMatch(/▶.*Rafa/);
    stdin.write('\r');
    await vi.waitFor(() => expect(frame()).toContain('MP a Rafa'));

    // Bajar a «MP a Rafa» y confirmar → abre la conversación privada.
    stdin.write('\x1b[B');
    await vi.waitFor(() => expect(frame()).toMatch(/▶.*MP a Rafa/));
    stdin.write('\r');
    await vi.waitFor(() => expect(frame()).toContain('✉ Rafa'));
  });
});
