import { Box, Text } from 'ink';
import { stripRank, type ParsedMessage } from '../protocol/message';

type Line = { text: string; dim: boolean };

// Formatea una línea de sala de chat; devuelve null para ocultar el ruido
// (init, title, users, timestamps y demás mensajes de control).
function fmt(m: ParsedMessage): Line | null {
  const parts = m.body.split('|');
  switch (m.type) {
    case 'c':
    case 'chat':
      return { text: `${stripRank(parts[0] ?? '')}: ${parts.slice(1).join('|')}`, dim: false };
    case 'c:':
      return { text: `${stripRank(parts[1] ?? '')}: ${parts.slice(2).join('|')}`, dim: false };
    case 'pm':
      // |pm|EMISOR|DESTINATARIO|mensaje → «emisor: mensaje».
      return { text: `${stripRank(parts[0] ?? '')}: ${parts.slice(2).join('|')}`, dim: false };
    case 'j':
    case 'J':
      return { text: `→ ${stripRank(m.body)}`, dim: true };
    case 'l':
    case 'L':
      return { text: `← ${stripRank(m.body)}`, dim: true };
    case 'battle':
    case 'b':
      return {
        text: `⚔ ${stripRank(parts[1] ?? '')} vs ${stripRank(parts[2] ?? '')}`,
        dim: true,
      };
    case 'raw':
    case 'html':
    case 'uhtml': {
      const t = m.body.replace(/<[^>]*>/g, '').trim();
      return t ? { text: t, dim: true } : null;
    }
    default:
      return null;
  }
}

export function ChatLog({ messages, lines }: { messages: ParsedMessage[]; lines: number }) {
  const recent = messages
    .map(fmt)
    .filter((f): f is Line => f !== null && f.text.trim() !== '')
    .slice(-lines);
  if (recent.length === 0) {
    return <Text dimColor>Sin mensajes…</Text>;
  }
  return (
    <Box flexDirection="column">
      {recent.map((f, i) => (
        <Text key={i} wrap="truncate-end" dimColor={f.dim}>
          {f.text}
        </Text>
      ))}
    </Box>
  );
}
