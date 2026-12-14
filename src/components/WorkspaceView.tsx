import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  Copy,
  Edit3,
  FolderUp,
  Mic,
  MicOff,
  MoreVertical,
  Plus,
  Sparkles,
  Square,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  ModelDefinition,
  ProjectRecord,
  SandboxError,
  WebLLMProgress,
} from '../types/studio';
import { BlueSparkle } from './BrandLogo';
import { ActionHistoryCard } from './ActionHistoryCard';
import { MarkdownView } from './MarkdownView';
import { PreviewPane } from './PreviewPane';

interface WorkspaceViewProps {
  project: ProjectRecord;
  activeModel: ModelDefinition;
  isStreaming: boolean;
  streamingText: string;
  failoverNotice: string | null;
  webllmProgress: WebLLMProgress | null;
  sandboxError: SandboxError | null;
  autoFixEnabled: boolean;
  onToggleAutoFix: () => void;
  onDismissError: () => void;
  onAutoFixError: (err: SandboxError) => void;
  onSendMessage: (
    prompt: string,
    attachments: { name: string; dataUrl: string }[]
  ) => void;
  onStopStreaming: () => void;
  onRenameProject: (name: string) => void;
  onCreateNewProject: () => void;
  onBackToWelcome: () => void;
  onOpenModelSelector: () => void;
  onOpenExport: () => void;
  onDuplicateProject: () => void;
  onDeleteProject: () => void;
  onUpdateFile: (path: string, content: string) => void;
}

function formatDuration(ms?: number): string {
  if (!ms || ms < 1000) return '1s';
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export function WorkspaceView({
  project,
  activeModel,
  isStreaming,
  streamingText,
  failoverNotice,
  webllmProgress,
  sandboxError,
  autoFixEnabled,
  onToggleAutoFix,
  onDismissError,
  onAutoFixError,
  onSendMessage,
  onStopStreaming,
  onRenameProject,
  onCreateNewProject,
  onBackToWelcome,
  onOpenModelSelector,
  onOpenExport,
  onDuplicateProject,
  onDeleteProject,
  onUpdateFile,
}: WorkspaceViewProps) {
  const [activeTab, setActiveTab] = useState<'chat' | 'preview'>('chat');
  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<{ name: string; dataUrl: string }[]>([]);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(project.name);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [listening, setListening] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTitleDraft(project.name);
  }, [project.id, project.name]);

  useEffect(() => {
    if (activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [project.messages.length, streamingText, activeTab]);

  // Reload preview whenever files update
  const fileFingerprint = Object.keys(project.files)
    .sort()
    .map((k) => `${k}:${project.files[k].length}`)
    .join('|');
  useEffect(() => {
    setReloadKey((k) => k + 1);
  }, [fileFingerprint]);

  const handleAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachments((prev) => [...prev, { name: file.name, dataUrl: reader.result as string }]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleMic = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;
    if (!SpeechRec) return;
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    setListening(true);
    rec.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript;
      if (transcript) setPrompt((p) => (p ? `${p} ${transcript}` : transcript));
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleSubmit = () => {
    if ((!prompt.trim() && attachments.length === 0) || isStreaming) return;
    onSendMessage(prompt.trim() || 'Update project using attached reference image.', attachments);
    setPrompt('');
    setAttachments([]);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#131314]">
      {/* Sub-header Project Bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#3c4043]/60 bg-[#131314] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <BlueSparkle size={16} />
          {editingTitle ? (
            <input
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => {
                setEditingTitle(false);
                if (titleDraft.trim()) onRenameProject(titleDraft.trim());
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setEditingTitle(false);
                  if (titleDraft.trim()) onRenameProject(titleDraft.trim());
                }
              }}
              className="bg-[#282a2c] border border-[#8ab4f8] rounded-lg px-2.5 py-1 text-sm font-medium text-white outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              className="flex items-center gap-1.5 text-sm font-medium text-white hover:text-[#8ab4f8] truncate cursor-pointer"
              title="Click to rename project"
            >
              <span className="truncate">{project.name}</span>
              <Edit3 size={12} className="text-[#8e918f] shrink-0" />
            </button>
          )}

          <button
            type="button"
            onClick={onCreateNewProject}
            title="New app"
            className="w-6 h-6 rounded-full bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] flex items-center justify-center text-[#c4c7c5] hover:text-white cursor-pointer shrink-0"
          >
            <Plus size={14} />
          </button>
        </div>

        {/* Status Line */}
        <div className="flex items-center gap-2 text-xs text-[#9aa0a6] shrink-0">
          {isStreaming && (
            <span className="w-2 h-2 rounded-full bg-[#4285f4] animate-pulse" aria-hidden="true" />
          )}
          <span className="truncate max-w-[200px] sm:max-w-none">
            {activeModel.providerLabel} · {activeModel.name}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {isStreaming ? 'Running...' : `Ran for ${formatDuration(project.lastDurationMs)}`}
          </span>
        </div>
      </div>

      {/* Failover or WebLLM download progress notices */}
      {failoverNotice && (
        <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/30 text-xs text-amber-200 flex items-center gap-2 shrink-0">
          <Sparkles size={13} className="text-amber-400 shrink-0" />
          <span>{failoverNotice}</span>
        </div>
      )}

      {webllmProgress && webllmProgress.status === 'downloading' && (
        <div className="px-4 py-2 bg-[#1e1f20] border-b border-[#3c4043] shrink-0">
          <div className="flex items-center justify-between text-xs text-[#e3e3e3] mb-1">
            <span>Downloading WebGPU model: {webllmProgress.modelId}</span>
            <span className="font-mono tabular-nums">{webllmProgress.progress}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#282a2c] overflow-hidden">
            <div
              className="h-full bg-[#4285f4] transition-all"
              style={{ width: `${webllmProgress.progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Main Content Area: Chat OR Preview */}
      {activeTab === 'chat' ? (
        <div className="flex-1 flex flex-col min-h-0">
          {sandboxError && (
            <div className="mx-auto max-w-3xl w-full px-4 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-950/80 border border-rose-500/40 text-xs text-rose-100">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <AlertTriangle size={15} className="text-rose-400 shrink-0" />
                  <span className="font-semibold shrink-0">Runtime Error Detected:</span>
                  <span className="font-mono truncate">{sandboxError.message}</span>
                </div>
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => onAutoFixError(sandboxError)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-semibold cursor-pointer shrink-0"
                >
                  <Wrench size={13} />
                  <span>Fix Errors Automatically</span>
                </button>
              </div>
            </div>
          )}

          {/* Chat Stream */}
          <div className="flex-1 overflow-y-auto px-4 py-5">
            <div className="max-w-3xl mx-auto space-y-5">
              {/* Action History Card */}
              <ActionHistoryCard
                history={project.actionHistory}
                files={project.files}
                onUpdateFile={onUpdateFile}
              />

              {/* Messages */}
              {project.messages.map((msg) => (
                <div key={msg.id} className={msg.role === 'user' ? 'flex justify-end' : 'space-y-2'}>
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] bg-[#282a2c] border border-[#3c4043] rounded-2xl px-4 py-3 text-[14px] text-white space-y-2">
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {msg.attachments.map((att, i) => (
                            <img
                              key={i}
                              src={att.dataUrl}
                              alt={att.name}
                              className="w-24 h-24 object-cover rounded-lg border border-[#3c4043]"
                              referrerPolicy="no-referrer"
                            />
                          ))}
                        </div>
                      )}
                      <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2 text-xs text-[#9aa0a6]">
                        <BlueSparkle size={14} />
                        <span className="font-medium text-[#e3e3e3]">
                          {msg.modelName || activeModel.name}
                        </span>
                        {msg.providerLabel && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{msg.providerLabel}</span>
                          </>
                        )}
                        {msg.durationMs && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatDuration(msg.durationMs)}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="pl-1">
                        <MarkdownView content={msg.content} />
                      </div>

                      {msg.editedFiles && msg.editedFiles.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {msg.editedFiles.map((f) => (
                            <button
                              key={f.path}
                              type="button"
                              onClick={() => setActiveTab('preview')}
                              className="px-2.5 py-1 rounded-lg bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-[11px] font-mono text-[#8ab4f8] cursor-pointer"
                            >
                              {f.path} (+{f.addedLines})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {/* Active Streaming Bubble */}
              {isStreaming && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#8ab4f8]">
                    <span className="w-2 h-2 rounded-full bg-[#4285f4] animate-pulse" />
                    <span>{activeModel.name} is generating...</span>
                  </div>
                  <div className="pl-1">
                    {streamingText ? (
                      <MarkdownView content={streamingText} />
                    ) : (
                      <div className="text-sm text-[#9aa0a6]">Connecting to {activeModel.providerLabel}...</div>
                    )}
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>
          </div>

          {/* Chat Input Composer */}
          <div className="px-4 pb-3 pt-1 shrink-0">
            <div className="max-w-3xl mx-auto bg-[#1e1f20] border border-[#3c4043] rounded-3xl p-3 focus-within:border-[#8ab4f8]/70 transition-colors">
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2 px-1">
                  {attachments.map((att, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-1.5 bg-[#282a2c] border border-[#3c4043] rounded-xl px-2 py-1 text-xs"
                    >
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        className="w-5 h-5 rounded object-cover"
                        referrerPolicy="no-referrer"
                      />
                      <span className="max-w-[100px] truncate">{att.name}</span>
                      <button
                        type="button"
                        onClick={() => setAttachments((p) => p.filter((_, i) => i !== idx))}
                        className="text-[#9aa0a6] hover:text-white cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                rows={2}
                placeholder="Make changes, add new features, ask for anything"
                className="w-full bg-transparent px-2 text-sm text-white placeholder-[#8e918f] resize-none outline-none leading-relaxed"
              />

              <div className="flex items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAttach}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach reference image"
                    className="w-8 h-8 rounded-full bg-[#282a2c] hover:bg-[#3c4043] text-[#e3e3e3] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Plus size={16} />
                  </button>

                  <button
                    type="button"
                    onClick={onOpenModelSelector}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#282a2c] hover:bg-[#3c4043] text-xs font-medium text-[#e3e3e3] cursor-pointer truncate max-w-[200px]"
                  >
                    <span className="truncate">{activeModel.name}</span>
                    <ChevronDown size={13} className="shrink-0" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleMic}
                    title="Voice input"
                    className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                      listening ? 'bg-rose-500/20 text-rose-400' : 'hover:bg-[#282a2c] text-[#c4c7c5]'
                    }`}
                  >
                    {listening ? <MicOff size={16} /> : <Mic size={16} />}
                  </button>

                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={onStopStreaming}
                      title="Stop generating"
                      className="w-8 h-8 rounded-full bg-rose-500 hover:bg-rose-400 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Square size={13} fill="currentColor" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={!prompt.trim() && attachments.length === 0}
                      title="Send message"
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        prompt.trim() || attachments.length > 0
                          ? 'bg-[#a8c7fa] text-[#041e49] hover:bg-[#d3e3fd]'
                          : 'bg-[#282a2c] text-[#5f6368] cursor-not-allowed'
                      }`}
                    >
                      <ArrowUp size={16} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <PreviewPane
          project={project}
          reloadKey={reloadKey}
          onReload={() => setReloadKey((k) => k + 1)}
          sandboxError={sandboxError}
          onDismissError={onDismissError}
          onAutoFixError={onAutoFixError}
          autoFixEnabled={autoFixEnabled}
          onToggleAutoFix={onToggleAutoFix}
          isFixing={isStreaming}
          onOpenExport={onOpenExport}
          onUpdateFile={onUpdateFile}
        />
      )}

      {/* Bottom Bar */}
      <div className="relative flex items-center justify-between px-4 py-2.5 bg-[#131314] border-t border-[#3c4043]/70 shrink-0">
        <button
          type="button"
          onClick={onBackToWelcome}
          title="Back to welcome screen"
          className="p-2 rounded-full hover:bg-[#282a2c] text-[#c4c7c5] hover:text-white cursor-pointer"
        >
          <ArrowLeft size={18} />
        </button>

        {/* Segmented Chat | Preview Toggle */}
        <div className="flex items-center p-1 rounded-full bg-[#1e1f20] border border-[#3c4043]">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`px-5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'chat'
                ? 'bg-[#282a2c] text-white shadow-sm'
                : 'text-[#9aa0a6] hover:text-white'
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`px-5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'preview'
                ? 'bg-[#4285f4] text-white shadow-sm'
                : 'text-[#9aa0a6] hover:text-white'
            }`}
          >
            Preview
          </button>
        </div>

        <div className="flex items-center gap-1 relative">
          <button
            type="button"
            onClick={onOpenExport}
            title="Export & Publish App"
            className="p-2 rounded-full hover:bg-[#282a2c] text-[#c4c7c5] hover:text-white cursor-pointer"
          >
            <FolderUp size={18} />
          </button>
          <button
            type="button"
            onClick={() => setShowMoreMenu((v) => !v)}
            title="Project actions"
            className="p-2 rounded-full hover:bg-[#282a2c] text-[#c4c7c5] hover:text-white cursor-pointer"
          >
            <MoreVertical size={18} />
          </button>

          {showMoreMenu && (
            <div className="absolute right-0 bottom-12 z-30 w-48 bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-1.5 shadow-2xl space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  setEditingTitle(true);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[#e3e3e3] hover:bg-[#282a2c] cursor-pointer"
              >
                <Edit3 size={14} />
                <span>Rename app</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  onDuplicateProject();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[#e3e3e3] hover:bg-[#282a2c] cursor-pointer"
              >
                <Copy size={14} />
                <span>Duplicate app</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  onDeleteProject();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-rose-400 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Delete app</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
