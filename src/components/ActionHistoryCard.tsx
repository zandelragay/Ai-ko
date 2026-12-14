import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  FileCode2,
  Pencil,
  Wrench,
} from 'lucide-react';
import { ActionHistoryItem } from '../types/studio';

interface ActionHistoryCardProps {
  history: ActionHistoryItem[];
  files: Record<string, string>;
  onUpdateFile?: (path: string, content: string) => void;
}

export function ActionHistoryCard({ history, files, onUpdateFile }: ActionHistoryCardProps) {
  const [expandedFiles, setExpandedFiles] = useState(false);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  if (history.length === 0) return null;

  const latest = history[history.length - 1];
  const totalEditedCount = latest.editedFiles.length || Object.keys(files).length;
  const displayFiles =
    latest.editedFiles.length > 0
      ? latest.editedFiles
      : Object.keys(files).map((path) => ({
          path,
          action: 'updated' as const,
          addedLines: files[path].split('\n').length,
          removedLines: 0,
        }));

  const activeFilePath = selectedFile && files[selectedFile] !== undefined ? selectedFile : displayFiles[0]?.path || null;

  const openFile = (path: string) => {
    setSelectedFile(path);
    setDraft(files[path] || '');
    setEditing(false);
  };

  return (
    <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4">
      <div className="mb-3">
        <div className="text-sm font-semibold text-white">Action history</div>
        <div className="text-xs text-[#9aa0a6]">Here are key actions taken for the app:</div>
      </div>

      <div className="space-y-2">
        {/* Edited N files > */}
        <button
          type="button"
          onClick={() => {
            const next = !expandedFiles;
            setExpandedFiles(next);
            if (next && !selectedFile && displayFiles[0]) {
              openFile(displayFiles[0].path);
            }
          }}
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#282a2c] hover:bg-[#313437] border border-[#3c4043]/80 text-xs transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5 text-[#e3e3e3] font-medium">
            <Pencil size={14} className="text-[#8ab4f8]" />
            <span>
              Edited {totalEditedCount} {totalEditedCount === 1 ? 'file' : 'files'}
            </span>
          </span>
          {expandedFiles ? (
            <ChevronDown size={15} className="text-[#9aa0a6]" />
          ) : (
            <ChevronRight size={15} className="text-[#9aa0a6]" />
          )}
        </button>

        {expandedFiles && (
          <div className="rounded-xl bg-[#131314] border border-[#3c4043] overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-5">
              {/* File List */}
              <div className="sm:col-span-2 border-b sm:border-b-0 sm:border-r border-[#3c4043] max-h-60 overflow-y-auto divide-y divide-[#3c4043]/40">
                {displayFiles.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => openFile(item.path)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      activeFilePath === item.path
                        ? 'bg-[#282a2c] text-white'
                        : 'text-[#c4c7c5] hover:bg-[#1e1f20]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate font-mono">
                      <FileCode2 size={13} className="text-[#8ab4f8] shrink-0" />
                      <span className="truncate">{item.path}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] shrink-0">
                      <span className="text-emerald-400">+{item.addedLines}</span>
                      {item.removedLines > 0 && (
                        <span className="text-rose-400 ml-1">-{item.removedLines}</span>
                      )}
                    </span>
                  </button>
                ))}
              </div>

              {/* File Preview / Inline Editor */}
              <div className="sm:col-span-3 flex flex-col max-h-60">
                {activeFilePath && (
                  <>
                    <div className="flex items-center justify-between px-3 py-1.5 bg-[#1e1f20] border-b border-[#3c4043] text-[11px]">
                      <span className="font-mono text-[#c4c7c5] truncate flex items-center gap-1.5">
                        <Code2 size={12} />
                        {activeFilePath}
                      </span>
                      {onUpdateFile && (
                        <div className="flex items-center gap-2 shrink-0">
                          {editing ? (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateFile(activeFilePath, draft);
                                setEditing(false);
                              }}
                              className="px-2 py-0.5 rounded bg-[#4285f4] text-white font-medium cursor-pointer"
                            >
                              Save
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setDraft(files[activeFilePath] || '');
                                setEditing(true);
                              }}
                              className="text-[#8ab4f8] hover:underline cursor-pointer"
                            >
                              Edit
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {editing ? (
                      <textarea
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        className="flex-1 w-full bg-[#0e0f10] text-[#e3e3e3] font-mono text-[11px] p-3 outline-none resize-none leading-relaxed"
                      />
                    ) : (
                      <pre className="flex-1 overflow-auto p-3 text-[11px] font-mono text-[#d2d6da] leading-relaxed">
                        <code>{files[activeFilePath] || '// Empty file'}</code>
                      </pre>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Built status row */}
        <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#282a2c] border border-[#3c4043]/80 text-xs">
          <span className="flex items-center gap-2.5 text-[#e3e3e3] font-medium">
            <Wrench size={14} className="text-[#c4c7c5]" />
            <span>Built</span>
          </span>
          {latest.buildStatus === 'success' ? (
            <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
              <CheckCircle2 size={15} />
              <span>Ready</span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-rose-400 font-medium">
              <AlertCircle size={15} />
              <span>Error</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
