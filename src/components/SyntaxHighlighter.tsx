import { useMemo } from 'react';

interface SyntaxHighlighterProps {
  code: string;
  language: 'mcfunction' | 'json' | 'text';
}

function renderMcfunctionLine(line: string, lineIdx: number) {
  const trimmed = line.trim();
  if (trimmed.startsWith('#')) {
    return (
      <span key={lineIdx} className="text-slate-400 italic">
        {line}
      </span>
    );
  }
  if (!trimmed) return <span key={lineIdx}>{'\n'}</span>;

  // Tokenize by spaces keeping quoted strings/NBT intact visually
  const parts = line.split(/(\s+)/);
  let seenCommand = false;
  return (
    <span key={lineIdx}>
      {parts.map((part, idx) => {
        if (!part.trim()) return <span key={idx}>{part}</span>;
        if (!seenCommand) {
          seenCommand = true;
          return (
            <span key={idx} className="text-blue-700 font-medium">
              {part}
            </span>
          );
        }
        if (part.startsWith('@')) {
          return (
            <span key={idx} className="text-amber-700 font-medium">
              {part}
            </span>
          );
        }
        if (part.startsWith('~') || part.startsWith('^') || /^-?\d+(\.\d+)?$/.test(part)) {
          return (
            <span key={idx} className="text-emerald-700">
              {part}
            </span>
          );
        }
        if (part.startsWith('minecraft:') || part.includes(':')) {
          return (
            <span key={idx} className="text-indigo-700">
              {part}
            </span>
          );
        }
        return (
          <span key={idx} className="text-slate-800">
            {part}
          </span>
        );
      })}
    </span>
  );
}

function renderJsonLine(line: string, lineIdx: number) {
  // Simple safe regex tokenizer for JSON lines
  const tokenRegex = /("(?:\\.|[^"\\])*")\s*:|("(?:\\.|[^"\\])*")|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <span key={`${lineIdx}-p-${keyCounter++}`} className="text-slate-500">
          {line.slice(lastIndex, match.index)}
        </span>,
      );
    }
    if (match[1]) {
      // Property key
      const rawKey = match[1];
      const colonStart = match[0].indexOf(':');
      nodes.push(
        <span key={`${lineIdx}-k-${keyCounter++}`} className="text-blue-700 font-medium">
          {rawKey}
        </span>,
      );
      nodes.push(
        <span key={`${lineIdx}-c-${keyCounter++}`} className="text-slate-500">
          {match[0].slice(rawKey.length, colonStart + 1)}
        </span>,
      );
    } else if (match[2]) {
      nodes.push(
        <span key={`${lineIdx}-s-${keyCounter++}`} className="text-emerald-700">
          {match[2]}
        </span>,
      );
    } else if (match[3]) {
      nodes.push(
        <span key={`${lineIdx}-b-${keyCounter++}`} className="text-amber-700 font-medium">
          {match[3]}
        </span>,
      );
    } else if (match[4]) {
      nodes.push(
        <span key={`${lineIdx}-n-${keyCounter++}`} className="text-indigo-700">
          {match[4]}
        </span>,
      );
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(
      <span key={`${lineIdx}-e`} className="text-slate-500">
        {line.slice(lastIndex)}
      </span>,
    );
  }

  return <span key={lineIdx}>{nodes}</span>;
}

export function SyntaxHighlighter({ code, language }: SyntaxHighlighterProps) {
  const lines = useMemo(() => code.split('\n'), [code]);

  return (
    <div className="font-mono text-[12.5px] leading-[1.65] overflow-x-auto">
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((line, idx) => (
            <tr key={idx} className="hover:bg-slate-50/80">
              <td className="select-none w-11 pr-4 pl-4 text-right text-slate-400 tabular-nums align-top text-[11.5px]">
                {idx + 1}
              </td>
              <td className="whitespace-pre pr-6 align-top">
                {language === 'mcfunction'
                  ? renderMcfunctionLine(line, idx)
                  : language === 'json'
                    ? renderJsonLine(line, idx)
                    : <span className="text-slate-700">{line}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
