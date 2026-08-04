import { beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadLang, loadNotify, saveLang, saveNotify } from '../src/settings';

beforeEach(() => {
  process.env.XDG_CONFIG_HOME = mkdtempSync(join(tmpdir(), 'pks-settings-'));
});

describe('settings', () => {
  it('los avisos vienen activados por defecto', () => {
    expect(loadNotify()).toBe(true);
  });

  it('guarda y recupera la preferencia de avisos', () => {
    saveNotify(false);
    expect(loadNotify()).toBe(false);
  });

  it('guardar un ajuste no pisa el otro', () => {
    saveLang('en');
    saveNotify(false);
    expect(loadLang()).toBe('en');
    expect(loadNotify()).toBe(false);
    saveLang('es');
    expect(loadNotify()).toBe(false); // sigue guardada
  });
});
