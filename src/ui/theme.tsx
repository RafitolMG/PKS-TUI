import { Box, Text } from 'ink';
import type { ReactNode } from 'react';
import { t, type Lang } from '../i18n';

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

// Color de un stat base por su magnitud, para leer de un vistazo dónde destaca
// una especie (verde = alto, rojo = flojo).
export function statColor(v: number): string {
  if (v >= 120) return 'greenBright';
  if (v >= 90) return 'green';
  if (v >= 60) return 'white';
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

// Overlay de ayuda con la leyenda de símbolos/colores y las teclas.
export function HelpPanel({
  width,
  minHeight,
  lang,
}: {
  width?: number;
  minHeight?: number;
  lang: Lang;
}) {
  const L = t(lang);
  return (
    <Panel title={L.helpTitle} width={width} minHeight={minHeight}>
      <Text dimColor>{L.helpSymbols}</Text>
      {L.legend.map((e) => (
        <Text key={e.desc}>
          <Text color={e.color}>{e.sym.padEnd(12)}</Text>
          <Text dimColor>{e.desc}</Text>
        </Text>
      ))}
      <Box marginTop={1}>
        <Text dimColor>{L.helpKeys}</Text>
      </Box>
      {L.keys.map(([k, d]) => (
        <Text key={k}>
          <Text color="cyan">{k.padEnd(12)}</Text>
          <Text dimColor>{d}</Text>
        </Text>
      ))}
    </Panel>
  );
}
