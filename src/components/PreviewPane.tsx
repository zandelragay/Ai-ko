import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Code2,
  FolderUp,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCw,
  Smartphone,
  Tablet,
  Wrench,
  X,
} from 'lucide-react';
import { ProjectRecord, SandboxError } from '../types/studio';
import { buildSandboxHtml } from '../services/sandboxBuilder';

type ViewportSize = 'desktop' | 'tablet' | 'mobile';

interface PreviewPaneProps {
  project: ProjectRecord;
  reloadKey: number;
  onReload: () => void;
  sandboxError: SandboxError | null;
  onDismissError: () => void;
  onAutoFixError: (err: SandboxError) => void;
  autoFixEnabled: boolean;
  onToggleAutoFix: () => void;
  isFixing: boolean;
  onOpenExport: () => void;
  onUpdateFile: (path: string, content: string) => void;
}

export function PreviewPane({
  project,
  reloadKey,
  onReload,
  sandboxError,
  onDismissError,
  onAutoFixError,
  autoFixEnabled,
  onToggleAutoFix,
  isFixing,
  onOpenExport,
  onUpdateFile,
}: PreviewPaneProps) {
  const [viewport, setViewport] = useState<ViewportSize>('desktop');
  const [fullscreen, setFullscreen] = useState(false);
  const [showCodeDrawer, setShowCodeDrawer] = useState(false);
  const fileKeys = Object.keys(project.files);
  const [activeCodeFile, setActiveCodeFile] = useState<string>(fileKeys[0] || 'src/App.tsx');

  const srcDoc = useMemo(() => {
    return buildSandboxHtml(project.files, project.framework, project.id);
  }, [project.files, project.framework, project.id, reloadKey]);

  const frameDimensionClass =
    viewport === 'mobile'
      ? 'w-[390px] h-[844px] max-h-full rounded-[28px] border-[6px] border-[#282a2c] shadow-2xl'
      : viewport === 'tablet'
      ? 'w-[768px] max-w-full h-full rounded-2xl border border-[#3c4043] shadow-xl'
      : 'w-full h-full rounded-none border-0';

  const containerClass = fullscreen
    ? 'fixed inset-0 z-50 bg-[#0d0e10] flex flex-col'
    : 'flex-1 flex flex-col h-full min-h-0 bg-[#0d0e10]';

  return (
    <div className={containerClass}>
      {/* Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#1e1f20] border-b border-[#3c4043] shrink-0">
        <div className="flex items-center gap-1 bg-[#131314] p-1 rounded-lg border border-[#3c4043]">
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            title="Desktop viewport"
            className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 cursor-pointer ${
              viewport === 'desktop' ? 'bg-[#282a2c] text-white' : 'text-[#9aa0a6] hover:text-white'
            }`}
          >
            <Monitor size={13} />
            <span className="hidden sm:inline">Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport('tablet')}
            title="Tablet viewport"
            className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 cursor-pointer ${
              viewport === 'tablet' ? 'bg-[#282a2c] text-white' : 'text-[#9aa0a6] hover:text-white'
            }`}
          >
            <Tablet size={13} />
            <span className="hidden sm:inline">Tablet</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport('mobile')}
            title="Mobile 390x844 viewport"
            className={`px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 cursor-pointer ${
              viewport === 'mobile' ? 'bg-[#282a2c] text-white' : 'text-[#9aa0a6] hover:text-white'
            }`}
          >
            <Smartphone size={13} />
            <span className="hidden sm:inline">390×844</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAutoFix}
            title="Automatically invoke AI repair when runtime errors occur"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
              autoFixEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-[#131314] border-[#3c4043] text-[#c4c7c5] hover:text-white'
            }`}
          >
            Auto-Fix: {autoFixEnabled ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => setShowCodeDrawer((v) => !v)}
            title="Inspect or edit virtual files"
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
              showCodeDrawer
                ? 'bg-[#282a2c] border-[#8ab4f8]/60 text-white'
                : 'bg-[#131314] border-[#3c4043] text-[#c4c7c5] hover:text-white'
            }`}
          >
            <Code2 size={14} />
            <span className="hidden sm:inline">Files ({fileKeys.length})</span>
          </button>

          <button
            type="button"
            onClick={onReload}
            title="Reload preview"
            className="p-1.5 rounded-lg bg-[#131314] border border-[#3c4043] text-[#c4c7c5] hover:text-white cursor-pointer"
          >
            <RotateCw size={14} />
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            title="Export & Publish"
            className="px-2.5 py-1.5 rounded-lg bg-[#4285f4] hover:bg-[#5b95f5] text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FolderUp size={14} />
            <span className="hidden sm:inline">Publish</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            title={fullscreen ? 'Exit fullscreen' : 'Fullscreen preview'}
            className="p-1.5 rounded-lg bg-[#131314] border border-[#3c4043] text-[#c4c7c5] hover:text-white cursor-pointer"
          >
            {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {/* Automatic Error Detection Alert Bar */}
      {sandboxError && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-rose-950/85 border-b border-rose-500/40 text-xs text-rose-100 shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <AlertTriangle size={15} className="text-rose-400 shrink-0" />
            <span className="font-semibold text-rose-200 shrink-0">Runtime Error Detected:</span>
            <span className="font-mono truncate text-rose-100">{sandboxError.message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isFixing}
              onClick={() => onAutoFixError(sandboxError)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-white font-semibold cursor-pointer"
            >
              <Wrench size={13} />
              <span>{isFixing ? 'Fixing...' : 'Fix Errors Automatically'}</span>
            </button>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss error"
              className="p-1 rounded hover:bg-rose-900/60 text-rose-200 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Main Sandbox Area + Optional Code Drawer */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {showCodeDrawer && (
          <div className="w-full sm:w-[380px] border-r border-[#3c4043] bg-[#131314] flex flex-col shrink-0">
            <div className="flex items-center gap-1 overflow-x-auto px-2 py-2 border-b border-[#3c4043] bg-[#1e1f20]">
              {fileKeys.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveCodeFile(key)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono whitespace-nowrap cursor-pointer ${
                    activeCodeFile === key
                      ? 'bg-[#282a2c] text-[#8ab4f8]'
                      : 'text-[#9aa0a6] hover:text-white'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
            <textarea
              value={project.files[activeCodeFile] || ''}
              onChange={(e) => onUpdateFile(activeCodeFile, e.target.value)}
              spellCheck={false}
              className="flex-1 w-full bg-[#0e0f10] text-[#e3e3e3] font-mono text-xs p-3 outline-none resize-none leading-relaxed"
            />
          </div>
        )}

        <div className="flex-1 flex items-center justify-center overflow-auto bg-[#0b0c0e] p-0 sm:p-2">
          <iframe
            key={`${project.id}-${reloadKey}`}
            title={`${project.name} Live Preview`}
            srcDoc={srcDoc}
            sandbox="allow-scripts allow-modals allow-forms allow-pointer-lock allow-same-origin"
            className={`bg-[#0e1017] transition-all ${frameDimensionClass}`}
          />
        </div>
      </div>
    </div>
  );
}
