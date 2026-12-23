import { parseRoleplayText } from '../utils/roleplay';

interface RoleplayTextProps {
  text: string;
  sender: 'user' | 'assistant';
}

export function RoleplayText({ text, sender }: RoleplayTextProps) {
  const segments = parseRoleplayText(text);
  const actionColor =
    sender === 'user' ? 'var(--rune-bubble-user-action)' : 'var(--rune-bubble-ai-action)';

  return (
    <div className="whitespace-pre-wrap break-words">
      {segments.map((segment, index) =>
        segment.type === 'action' ? (
          <em
            key={index}
            className="rune-action-font"
            style={{ color: actionColor }}
          >
            {segment.text}
          </em>
        ) : (
          <span key={index}>{segment.text}</span>
        )
      )}
    </div>
  );
}
