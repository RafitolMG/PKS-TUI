import { Box, Text } from 'ink';
import type { ReactNode } from 'react';

// Colores y símbolos de la UI. Con 16 colores de terminal hay colisiones, así
// que el significado se distingue por el contexto: los tipos solo salen en su
// línea, la habilidad en la de build, etc.

// Color aproximado por tipo (la paleta de la terminal es limitada).
export const TYPE_COLOR: Record<string, string> = {
  Normal: 'gray',
  Fire: 'red',
  Water: 'blue',
  Electric: 'yellow',
  Grass: 'green',
  Ice: 'cyan',
  Fighting: 'redBright',
  Poison: 'magenta',
  Ground: 'yellow',
  Flying: 'blueBright',
  Psychic: 'magentaBright',
  Bug: 'greenBright',
  Rock: 'yellow',
  Ghost: 'magenta',
  Dragon: 'blue',
  Dark: 'gray',
  Steel: 'whiteBright',
  Fairy: 'magentaBright',
  Stellar: 'whiteBright',
};

export function typeColor(t: string): string {
  return TYPE_COLOR[t] ?? 'white';
}

// Color por estado alterado (quemadura roja, parálisis amarilla…).
const STATUS_COLOR: Record<string, string> = {
  brn: 'red',
  par: 'yellow',
  psn: 'magenta',
  tox: 'magenta',
  slp: 'gray',
  frz: 'cyan',
};

export function statusColor(s: string): string {
  return STATUS_COLOR[s.toLowerCase()] ?? 'magenta';
}

export function hpColor(ratio: number): string {
  if (ratio > 0.5) return 'green';
  if (ratio > 0.2) return 'yellow';
  return 'red';
}

// Etiqueta y color del multiplicador de efectividad de un movimiento.
export function effTag(e: number): { label: string; color: string } {
  if (e === 0) return { label: '0×', color: 'gray' };
  if (e < 1) return { label: `${e === 0.25 ? '¼' : '½'}×`, color: 'red' };
  if (e > 1) return { label: `${e}×`, color: 'greenBright' };
  return { label: '1×', color: 'gray' };
}

// Recuadro con cabecera (título a la izquierda, dato opcional a la derecha).
// Ink no deja poner el título en el borde, así que va como primera fila dentro.
export function Panel({
  title,
  titleColor = 'white',
  right,
  borderColor = 'gray',
  width,
  minHeight,
  flexGrow,
  children,
}: {
  title: string;
  titleColor?: string;
  right?: ReactNode;
  borderColor?: string;
  width?: number;
  minHeight?: number;
  flexGrow?: number;
  children: ReactNode;
}) {
  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={borderColor}
      paddingX={1}
      width={width}
      minHeight={minHeight}
      flexGrow={flexGrow}
    >
      <Box justifyContent="space-between">
        <Text bold color={titleColor}>
          {title}
        </Text>
        {right != null ? <Text dimColor>{right}</Text> : null}
      </Box>
      {children}
    </Box>
  );
}

// Entrada de la leyenda que se muestra en el overlay de ayuda.
export interface LegendEntry {
  sym: string;
  color?: string;
  desc: string;
}

export const LEGEND: LegendEntry[] = [
  { sym: '▶', color: 'cyan', desc: 'opción seleccionada' },
  { sym: '2× / 4×', color: 'greenBright', desc: 'muy eficaz contra el rival' },
  { sym: '½× / ¼×', color: 'red', desc: 'poco eficaz' },
  { sym: '0×', color: 'gray', desc: 'sin efecto (inmune)' },
  { sym: '○', color: 'gray', desc: 'Pokémon del rival aún sin revelar' },
  { sym: '▲', color: 'redBright', desc: 'peligros en el terreno (rocas, púas…)' },
  { sym: '@', color: 'cyan', desc: 'objeto equipado' },
  { sym: 'Tera', color: 'magenta', desc: 'teratipo disponible' },
  { sym: '[t] [m] [d]', color: 'magentaBright', desc: 'mecánica: pulsa la tecla para armarla' },
];

const KEYS: Array<[string, string]> = [
  ['↑↓', 'elegir opción'],
  ['←→', 'cambiar de sala'],
  ['Enter', 'confirmar / enviar'],
  ['Tab', 'escribir / volver'],
  ['Ctrl+T', 'activar/parar el timer'],
  ['Ctrl+W', 'cerrar sala · Ctrl+C salir'],
  ['? / Esc', 'cerrar esta ayuda'],
];

// Overlay de ayuda con la leyenda de símbolos/colores y las teclas.
export function HelpPanel({ width, minHeight }: { width?: number; minHeight?: number }) {
  return (
    <Panel title="AYUDA" width={width} minHeight={minHeight}>
      <Text dimColor>Símbolos y colores</Text>
      {LEGEND.map((e) => (
        <Text key={e.desc}>
          <Text color={e.color}>{e.sym.padEnd(12)}</Text>
          <Text dimColor>{e.desc}</Text>
        </Text>
      ))}
      <Box marginTop={1}>
        <Text dimColor>Teclas</Text>
      </Box>
      {KEYS.map(([k, d]) => (
        <Text key={k}>
          <Text color="cyan">{k.padEnd(12)}</Text>
          <Text dimColor>{d}</Text>
        </Text>
      ))}
    </Panel>
  );
}
