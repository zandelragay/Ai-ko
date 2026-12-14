import { ChatMessage, FileDiffSummary, FrameworkType } from '../types/studio';

export interface ParsedResponseResult {
  files: Record<string, string>;
  editedFiles: FileDiffSummary[];
  cleanMarkdown: string;
}

function normalizePath(rawPath: string): string {
  return rawPath
    .trim()
    .replace(/^['"`]+|['"`]+$/g, '')
    .replace(/^\/+/, '')
    .replace(/^\.\//, '');
}

function countDiffLines(prev: string | undefined, next: string): { added: number; removed: number } {
  if (!prev) {
    return { added: next.split('\n').length, removed: 0 };
  }
  const oldLines = prev.split('\n');
  const newLines = next.split('\n');
  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);
  let added = 0;
  let removed = 0;
  for (const line of newLines) {
    if (!oldSet.has(line)) added++;
  }
  for (const line of oldLines) {
    if (!newSet.has(line)) removed++;
  }
  if (added === 0 && removed === 0 && prev !== next) {
    added = 1;
    removed = 1;
  }
  return { added, removed };
}

export function parseStructuredFileEdits(
  responseText: string,
  existingFiles: Record<string, string>
): ParsedResponseResult {
  const updatedFiles: Record<string, string> = {};
  const editedFiles: FileDiffSummary[] = [];

  // Match ```file:src/App.tsx or ```tsx file:src/App.tsx or ```file=src/App.tsx
  const fenceRegex = /```(?:[a-zA-Z0-9_-]+\s+)?file[:=]\s*([^\n\r`]+)\r?\n([\s\S]*?)```/g;
  let cleanMarkdown = responseText;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(responseText)) !== null) {
    const filePath = normalizePath(match[1]);
    const fileContent = match[2].replace(/\r\n/g, '\n').trimEnd();
    if (!filePath) continue;
    updatedFiles[filePath] = fileContent;
  }

  // Fallback: match ```tsx\n// file: src/App.tsx ... ```
  if (Object.keys(updatedFiles).length === 0) {
    const commentFenceRegex =
      /```(?:tsx?|jsx?|html|css|js)?\r?\n\s*(?:\/\/|<!--)\s*(?:file|FILE):\s*([^\n\r*>]+)(?:-->)?\r?\n([\s\S]*?)```/g;
    while ((match = commentFenceRegex.exec(responseText)) !== null) {
      const filePath = normalizePath(match[1]);
      const fileContent = match[2].replace(/\r\n/g, '\n').trimEnd();
      if (!filePath) continue;
      updatedFiles[filePath] = fileContent;
    }
  }

  for (const [filePath, content] of Object.entries(updatedFiles)) {
    const prev = existingFiles[filePath];
    const diff = countDiffLines(prev, content);
    editedFiles.push({
      path: filePath,
      action: prev === undefined ? 'created' : 'updated',
      addedLines: diff.added,
      removedLines: diff.removed,
    });
  }

  if (editedFiles.length > 0) {
    cleanMarkdown = responseText
      .replace(fenceRegex, (_full, rawPath) => {
        const p = normalizePath(rawPath);
        return `\n> Updated \`${p}\`\n`;
      })
      .trim();
  }

  return {
    files: updatedFiles,
    editedFiles,
    cleanMarkdown: cleanMarkdown || responseText,
  };
}

export function buildBuilderSystemPrompt(
  framework: FrameworkType,
  customInstruction: string,
  files: Record<string, string>
): string {
  const frameworkGuide: Record<FrameworkType, string> = {
    React:
      'Target React 18+ with TypeScript, Tailwind CSS utility classes, and functional hooks. Entry point is `src/App.tsx` (default export).',
    'Canvas 2D Game':
      'Target a 60fps HTML5 Canvas 2D game wrapped in `src/App.tsx` with `requestAnimationFrame`, delta-time (`dt`) physics, squash-and-stretch springs, particle effects, keyboard + pointer/touch controls, collision detection, score/timer HUD, and instant restart.',
    'Three.js 3D':
      'Target an interactive Three.js 3D WebGL experience inside `src/App.tsx`. Global `window.THREE` is preloaded in the sandbox (or import-free UMD `window.THREE`), always handle resize and cleanup on unmount.',
    'Vanilla HTML/JS/CSS':
      'Target standalone `index.html`, `styles.css`, and `script.js` with responsive styling and zero external build requirements.',
  };

  const fileEntries = Object.entries(files);
  let totalChars = 0;
  const maxContextChars = 24000;
  const serializedFiles: string[] = [];

  for (const [path, content] of fileEntries) {
    if (totalChars + content.length <= maxContextChars) {
      serializedFiles.push(`--- ${path} ---\n${content}`);
      totalChars += content.length;
    } else {
      serializedFiles.push(`--- ${path} (${content.split('\n').length} lines, omitted for brevity) ---`);
    }
  }

  return [
    customInstruction.trim(),
    '',
    `ACTIVE FRAMEWORK: ${framework}`,
    frameworkGuide[framework],
    '',
    'STRICT FILE OUTPUT PROTOCOL:',
    '1. Whenever you create or modify code, output COMPLETE, runnable files using strict fenced blocks:',
    '```file:src/App.tsx',
    '// complete file content here',
    '```',
    '2. NEVER use placeholders like `// ... rest of code` or `// existing code here`. Every file you emit must compile and run immediately as-is.',
    '3. Only emit files you are creating or modifying, plus a concise explanation of what changed.',
    '4. For React projects, you may split logic cleanly across `src/game/*.ts`, `src/components/*.tsx`, `src/styles.css`, and `src/App.tsx`. Relative imports like `./game/engine` are resolved automatically in the live sandbox.',
    '',
    fileEntries.length > 0
      ? `CURRENT PROJECT FILES (${fileEntries.length} files):\n${serializedFiles.join('\n\n')}`
      : 'CURRENT PROJECT FILES: Empty workspace — generate all required files starting with `index.html` and `src/App.tsx`.',
  ].join('\n');
}

export function buildSlidingContextMessages(
  messages: ChatMessage[],
  maxRecentTurns = 14
): { role: 'user' | 'assistant'; content: string }[] {
  const usable = messages.filter((m) => m.role === 'user' || m.role === 'assistant');
  if (usable.length <= maxRecentTurns) {
    return usable.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    }));
  }

  const older = usable.slice(0, usable.length - maxRecentTurns);
  const recent = usable.slice(usable.length - maxRecentTurns);
  const summaryLines = older.slice(-10).map((m) => {
    const snippet = m.content.replace(/\s+/g, ' ').slice(0, 140);
    return `- ${m.role === 'user' ? 'User' : 'Assistant'}: ${snippet}${m.content.length > 140 ? '...' : ''}`;
  });

  return [
    {
      role: 'user',
      content: `[Earlier conversation summary (${older.length} turns condensed)]\n${summaryLines.join('\n')}`,
    },
    ...recent.map((m) => ({
      role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
      content: m.content,
    })),
  ];
}
