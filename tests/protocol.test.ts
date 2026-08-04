import { describe, it, expect } from 'vitest';
import {
  applyUserEvent,
  parseLine,
  parsePm,
  pmRoom,
  routeOf,
  sortUsers,
  stripRank,
  usersFromList,
} from '../src/protocol/message';
import { parseFormats, toID } from '../src/protocol/formats';
import { parseRequest, stripHtml } from '../src/battle/battle';

describe('parseLine', () => {
  it('separa tipo y cuerpo', () => {
    expect(parseLine('|move|p1a: Zapdos|Thunderbolt|p2a')).toEqual({
      type: 'move',
      body: 'p1a: Zapdos|Thunderbolt|p2a',
      raw: '|move|p1a: Zapdos|Thunderbolt|p2a',
    });
  });
  it('líneas sin barra son cuerpo puro', () => {
    expect(parseLine('hola')).toEqual({ type: '', body: 'hola', raw: 'hola' });
  });
});

describe('routeOf', () => {
  it('los tipos globales van a la sala global', () => {
    expect(routeOf('pm', '')).toBe('global');
    expect(routeOf('updatechallenges', '')).toBe('global');
  });
  it('sin sala y no global => lobby', () => {
    expect(routeOf('c', '')).toBe('lobby');
  });
  it('con sala explícita => esa sala', () => {
    expect(routeOf('move', 'battle-gen9doublesou-1')).toBe('battle-gen9doublesou-1');
  });
});

describe('toID', () => {
  it('normaliza a minúsculas alfanuméricas', () => {
    expect(toID('[Gen 9] OU!')).toBe('gen9ou');
    expect(toID('Rafa_Molina 2002')).toBe('rafamolina2002');
  });
});

describe('parseFormats', () => {
  it('extrae secciones y banderas', () => {
    // ,1 marca sección; el token siguiente es su nombre; luego "Nombre,flagsHex".
    const secciones = parseFormats(',1|Singles|[Gen 9] Random Battle,3|[Gen 9] OU,e');
    expect(secciones).toHaveLength(1);
    expect(secciones[0].name).toBe('Singles');
    const [rand, ou] = secciones[0].formats;
    // 0x3 = equipo(1) + buscable(2) => partida rápida.
    expect(rand.name).toBe('Random Battle');
    expect(rand.quickSearch).toBe(true);
    // 0xe = buscable sin equipo autogenerado => needsTeam.
    expect(ou.name).toBe('OU');
    expect(ou.needsTeam).toBe(true);
    expect(ou.quickSearch).toBe(false);
  });
});

describe('mensajes privados', () => {
  it('stripRank quita el prefijo de rango del nombre', () => {
    expect(stripRank('+Rafa')).toBe('Rafa');
    expect(stripRank(' Invitado')).toBe('Invitado');
    expect(stripRank('Rafa')).toBe('Rafa');
  });

  it('parsePm separa emisor, destinatario y texto', () => {
    expect(parsePm(' Rafa| Yo|hola|qué tal')).toEqual({
      from: ' Rafa',
      to: ' Yo',
      text: 'hola|qué tal',
    });
  });

  it('pmRoom usa al otro interlocutor, venga el MP de quien venga', () => {
    // Me lo mandan a mí.
    expect(pmRoom(' Rafa| Yo|hola', 'Yo')).toEqual({ id: 'pm-rafa', name: 'Rafa' });
    // El eco de lo que envío yo cae en la MISMA sala.
    expect(pmRoom(' Yo| Rafa|hola', 'Yo')).toEqual({ id: 'pm-rafa', name: 'Rafa' });
  });
});

describe('lista de usuarios', () => {
  it('usersFromList salta el número inicial', () => {
    expect(usersFromList('3, Yo,+Rafa,@Mod')).toEqual([' Yo', '+Rafa', '@Mod']);
  });

  it('aplica alta, entrada, salida y cambio de nombre', () => {
    let u = applyUserEvent([], 'users', '2, Yo,+Rafa');
    expect(u).toEqual([' Yo', '+Rafa']);
    u = applyUserEvent(u, 'j', ' Ana');
    expect(u).toContain(' Ana');
    // No duplica al que ya está (aunque cambie el rango).
    u = applyUserEvent(u, 'J', '+Ana');
    expect(u.filter((x) => stripRank(x) === 'Ana')).toHaveLength(1);
    u = applyUserEvent(u, 'l', 'rafa');
    expect(u.some((x) => stripRank(x).toLowerCase() === 'rafa')).toBe(false);
    u = applyUserEvent(u, 'n', ' AnaNueva|ana');
    expect(u.some((x) => stripRank(x) === 'AnaNueva')).toBe(true);
    expect(u.some((x) => stripRank(x) === 'Ana')).toBe(false);
  });

  it('sortUsers pone al staff arriba y ordena por nombre', () => {
    expect(sortUsers([' zoe', '@Mod', ' ana', '+Bob'])).toEqual([
      '@Mod',
      '+Bob',
      ' ana',
      ' zoe',
    ]);
  });
});

describe('stripHtml', () => {
  it('quita etiquetas y decodifica entidades', () => {
    expect(stripHtml('<b>ELO</b>: 1500 &rarr; 1512<br>&amp; ok')).toBe('ELO: 1500 → 1512 & ok');
  });
});

describe('parseRequest', () => {
  it('parsea JSON válido', () => {
    const r = parseRequest('{"active":[{"moves":[]}],"side":{"id":"p1"}}');
    expect(r?.side?.id).toBe('p1');
  });
  it('devuelve undefined con JSON inválido o vacío', () => {
    expect(parseRequest('no-json')).toBeUndefined();
    expect(parseRequest('')).toBeUndefined();
  });
});
