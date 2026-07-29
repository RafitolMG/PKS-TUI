export interface GameFormat {
  name: string; // nombre corto (sin el prefijo de generación)
  fullName: string; // nombre completo, sin ambigüedad entre generaciones
  id: string;
  quickSearch: boolean; // equipo autogenerado + buscable en ranked
  needsTeam: boolean; // buscable en ranked pero requiere equipo
  challengeOnly: boolean; // no se puede buscar, solo retar
}

export interface FormatSection {
  name: string;
  formats: GameFormat[];
}

export function toID(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function displayName(name: string): string {
  return name.replace(/^\[[^\]]*\]\s*/, '') || name;
}

// El mensaje |formats| trae marcadores (`,N` = nueva sección, el siguiente
// token es su nombre) y formatos `Nombre,<flagshex>` (bit 1 = equipo auto,
// bit 2 = buscable en ranked).
export function parseFormats(body: string): FormatSection[] {
  const sections: FormatSection[] = [];
  let current: FormatSection | undefined;
  let expectSection = false;

  for (const tok of body.split('|')) {
    if (tok === '') continue;
    if (tok.startsWith(',')) {
      if (/^[0-9]+$/.test(tok.slice(1))) expectSection = true;
      continue;
    }
    if (expectSection) {
      current = { name: tok, formats: [] };
      sections.push(current);
      expectSection = false;
      continue;
    }
    const comma = tok.lastIndexOf(',');
    if (comma < 0 || !current) continue;
    const name = tok.slice(0, comma);
    const flags = parseInt(tok.slice(comma + 1), 16) || 0;
    const team = (flags & 1) !== 0;
    const searchShow = (flags & 2) !== 0;
    current.formats.push({
      name: displayName(name),
      fullName: name,
      id: toID(name),
      quickSearch: team && searchShow,
      needsTeam: searchShow && !team,
      challengeOnly: !searchShow,
    });
  }
  return sections;
}
