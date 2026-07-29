import { Box, Text } from 'ink';
import type { ParsedMessage } from '../protocol/message';

function stripRank(name: string): string {
  return name.replace(/^[☆★+%@#&~ ]+/, '');
}

function fmt(m: ParsedMessage): { text: string; dim: boolean } {
  const parts = m.body.split('|');
  switch (m.type) {
    case 'c':
    case 'chat':
      return { text: `${stripRank(parts[0] ?? '')}: ${parts.slice(1).join('|')}`, dim: false };
    case 'c:':
      return { text: `${stripRank(parts[1] ?? '')}: ${parts.slice(2).join('|')}`, dim: false };
    case 'j':
      return { text: `→ ${stripRank(m.body)}`, dim: true };
    case 'l':
      return { text: `← ${stripRank(m.body)}`, dim: true };
    case 'raw':
    case 'html':
      return { text: m.body.replace(/<[^>]*>/g, '').trim(), dim: true };
    default:
      return { text: m.body, dim: true };
  }
}

export function ChatLog({ messages, lines }: { messages: ParsedMessage[]; lines: number }) {
  const recent = messages.slice(-lines);
  if (recent.length === 0) {
    return <Text dimColor>Sin mensajes…</Text>;
  }
  return (
    <Box flexDirection="column">
      {recent.map((m, i) => {
        const f = fmt(m);
        return (
          <Text key={i} wrap="truncate-end" dimColor={f.dim}>
            {f.text}
          </Text>
        );
      })}
    </Box>
  );
}
