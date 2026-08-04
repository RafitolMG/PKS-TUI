import { beforeEach, describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { render } from 'ink-testing-library';
import { App } from '../src/ui/App';

const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '');

// Config aislada: sin sesión ni ajustes previos (avisos activados por defecto).
beforeEach(() => {
  process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), 'pks-pm-'));
});

// Conexión de mentira: registra lo enviado y deja inyectar líneas del protocolo
// con emit('line', …), como haría el WebSocket real.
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

describe('mensajes privados (integración)', () => {
  it('un MP abre su sala, se lee y se responde con /pm', async () => {
    const conn = new FakeConn();
    // La campana suena escribiendo el carácter BEL (\x07) en stdout.
    const bell = vi.spyOn(process.stdout, 'write');
    const { lastFrame, stdin } = render(<App connection={conn as never} />);
    const frame = () => strip(lastFrame() ?? '');

    conn.emit('line', '|updateuser| Yo|1|0|{}', '');
    conn.emit('line', '|pm| Rafa| Yo|hola qué tal', '');

    // Aparece la pestaña de la conversación.
    await vi.waitFor(() => expect(frame()).toContain('✉ Rafa'));
    // Y suena el aviso del MP entrante (no lo estoy mirando aún).
    expect(bell.mock.calls.some(([c]) => c === '\x07')).toBe(true);
    bell.mockRestore();

    // Al enfocarla (flecha derecha) se lee el mensaje.
    stdin.write('\x1b[C');
    await vi.waitFor(() => expect(frame()).toContain('Rafa: hola qué tal'));

    // Lo que escribo se manda como privado a ese usuario. Espero a que el
    // borrador se pinte antes de Enter (si no, el handler ve el buffer vacío).
    for (const ch of 'buenas') stdin.write(ch);
    await vi.waitFor(() => expect(frame()).toContain('buenas'));
    stdin.write('\r');
    await vi.waitFor(() =>
      expect(conn.sent).toContainEqual({ msg: '/pm rafa, buenas', room: '' }),
    );
  });
});
