import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded bg-[#282a2c] border border-[#3c4043] text-[#8ab4f8] font-mono text-[12px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-[#3c4043] bg-[#0e0f10]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#1e1f20] border-b border-[#3c4043] text-xs text-[#9aa0a6]">
        <span className="font-mono">{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 text-[#c4c7c5] hover:text-white transition-colors cursor-pointer"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs font-mono leading-relaxed text-[#e3e3e3]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownView({ content }: { content: string }) {
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-[14px] leading-relaxed text-[#e3e3e3]">
      {segments.map((seg, idx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const firstNl = seg.indexOf('\n');
          const header = firstNl > -1 ? seg.slice(3, firstNl).trim() : '';
          const body = firstNl > -1 ? seg.slice(firstNl + 1, -3) : seg.slice(3, -3);
          return <CodeBlock key={idx} lang={header} code={body.trimEnd()} />;
        }

        const lines = seg.split('\n');
        const elements: React.ReactNode[] = [];
        let listItems: string[] = [];

        const flushList = (keyPrefix: string) => {
          if (listItems.length === 0) return;
          elements.push(
            <ul key={`${keyPrefix}-list`} className="list-disc pl-5 space-y-1.5 my-2 text-[#d2d6da]">
              {listItems.map((item, i) => (
                <li key={i}>{renderInline(item)}</li>
              ))}
            </ul>
          );
          listItems = [];
        };

        lines.forEach((rawLine, lineIdx) => {
          const line = rawLine.trim();
          if (!line) {
            flushList(`${idx}-${lineIdx}`);
            return;
          }

          if (line.startsWith('- ') || line.startsWith('* ')) {
            listItems.push(line.slice(2));
            return;
          }

          flushList(`${idx}-${lineIdx}`);

          if (line.startsWith('> ')) {
            elements.push(
              <div
                key={`${idx}-${lineIdx}`}
                className="px-3 py-1.5 rounded-lg bg-[#282a2c]/70 border border-[#3c4043] text-xs font-mono text-[#8ab4f8] my-1.5"
              >
                {renderInline(line.slice(2))}
              </div>
            );
          } else if (line.startsWith('### ')) {
            elements.push(
              <h4 key={`${idx}-${lineIdx}`} className="text-sm font-semibold text-white pt-1">
                {renderInline(line.slice(4))}
              </h4>
            );
          } else if (line.startsWith('## ')) {
            elements.push(
              <h3 key={`${idx}-${lineIdx}`} className="text-base font-semibold text-white pt-1.5">
                {renderInline(line.slice(3))}
              </h3>
            );
          } else {
            elements.push(
              <p key={`${idx}-${lineIdx}`} className="text-[#e3e3e3]">
                {renderInline(line)}
              </p>
            );
          }
        });

        flushList(`${idx}-end`);
        return <React.Fragment key={idx}>{elements}</React.Fragment>;
      })}
    </div>
  );
}
