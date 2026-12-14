import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Cpu,
  FolderKanban,
  Gamepad2,
  Globe,
  HardDrive,
  LayoutGrid,
  Play,
  Plus,
  Send,
  Trash2,
  Trophy,
} from 'lucide-react';
import { GALLERY_TEMPLATES, GalleryTemplate } from '../data/templates';
import { STUDIO_MODELS } from '../data/models';
import { ModelDefinition, NavSection, ProjectRecord, StudioSettings } from '../types/studio';
import { streamChat } from '../services/aiRouter';
import { MarkdownView } from './MarkdownView';

interface ExploreViewsProps {
  section: Exclude<NavSection, 'welcome' | 'workspace'>;
  projects: ProjectRecord[];
  settings: StudioSettings;
  activeModel: ModelDefinition;
  ollamaOnline: boolean | null;
  ollamaModels: string[];
  onOpenProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onCreateFromTemplate: (tpl: GalleryTemplate) => void;
  onNewBlankApp: () => void;
  onOpenSettings: () => void;
  onOpenLocalModels: () => void;
  onOpenApiKeys: () => void;
}

export function ExploreViews({
  section,
  projects,
  settings,
  activeModel,
  ollamaOnline,
  ollamaModels,
  onOpenProject,
  onDeleteProject,
  onCreateFromTemplate,
  onNewBlankApp,
  onOpenSettings,
  onOpenLocalModels,
  onOpenApiKeys,
}: ExploreViewsProps) {
  // Playground state
  const [pgPrompt, setPgPrompt] = useState('');
  const [pgOutput, setPgOutput] = useState('');
  const [pgRunning, setPgRunning] = useState(false);
  const [pgError, setPgError] = useState<string | null>(null);
  const [galleryFilter, setGalleryFilter] = useState<'All' | 'Game' | 'App' | '3D'>('All');

  const runPlayground = async () => {
    if (!pgPrompt.trim() || pgRunning) return;
    setPgRunning(true);
    setPgOutput('');
    setPgError(null);
    await streamChat({
      modelId: settings.selectedModelId,
      messages: [{ role: 'user', content: pgPrompt.trim() }],
      systemInstruction: 'You are a concise, helpful engineering assistant inside NEON Studio Playground.',
      settings,
      onToken: (t) => setPgOutput((prev) => prev + t),
      onDone: () => setPgRunning(false),
      onError: (err) => {
        setPgError(err.message);
        setPgRunning(false);
      },
    });
  };

  if (section === 'playground') {
    return (
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-semibold text-white">Model Playground</h1>
              <p className="text-sm text-[#9aa0a6]">
                Test prompts directly against {activeModel.name} ({activeModel.providerLabel}) before building a full project.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-4 py-2 rounded-xl bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-xs font-medium text-[#e3e3e3] cursor-pointer"
            >
              Switch Model
            </button>
          </div>

          <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4 space-y-3">
            <textarea
              value={pgPrompt}
              onChange={(e) => setPgPrompt(e.target.value)}
              rows={4}
              placeholder="Ask for a physics formula, game architecture plan, shader snippet, or debugging help..."
              className="w-full bg-[#131314] border border-[#3c4043] rounded-xl p-3 text-sm text-white placeholder-[#8e918f] outline-none focus:border-[#8ab4f8]"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#9aa0a6]">
                Active: {activeModel.name} · {activeModel.capabilityTag}
              </span>
              <button
                type="button"
                disabled={pgRunning || !pgPrompt.trim()}
                onClick={runPlayground}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4285f4] hover:bg-[#5b95f5] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                <Send size={14} />
                <span>{pgRunning ? 'Streaming...' : 'Run Prompt'}</span>
              </button>
            </div>
          </div>

          {pgError && (
            <div className="p-4 rounded-xl bg-rose-950/70 border border-rose-500/40 text-xs text-rose-200">
              {pgError}
            </div>
          )}

          {pgOutput && (
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5">
              <MarkdownView content={pgOutput} />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'history') {
    const events = projects
      .flatMap((p) =>
        p.messages.map((m) => ({
          id: m.id,
          projectId: p.id,
          projectName: p.name,
          role: m.role,
          snippet: m.content.slice(0, 160),
          model: m.modelName || p.framework,
          timestamp: m.timestamp,
        }))
      )
      .sort((a, b) => b.timestamp - a.timestamp);

    return (
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="max-w-4xl mx-auto space-y-5">
          <div>
            <h1 className="font-display text-2xl font-semibold text-white">Prompt & Build History</h1>
            <p className="text-sm text-[#9aa0a6]">Recent prompts and AI builds stored locally in your browser.</p>
          </div>
          {events.length === 0 ? (
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-8 text-center text-sm text-[#9aa0a6]">
              No conversation history yet. Start a new app to see prompts here.
            </div>
          ) : (
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl divide-y divide-[#3c4043]">
              {events.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onOpenProject(ev.projectId)}
                  className="w-full text-left px-4 py-3.5 hover:bg-[#282a2c]/60 transition-colors flex items-start justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#8ab4f8]">
                      <span className="font-semibold">{ev.projectName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#9aa0a6]">{ev.role === 'user' ? 'Prompt' : ev.model}</span>
                    </div>
                    <p className="text-sm text-[#e3e3e3] truncate">{ev.snippet}</p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#8e918f] shrink-0">
                    {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'my-apps') {
    return (
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-semibold text-white">My Apps</h1>
              <p className="text-sm text-[#9aa0a6]">
                All projects, virtual file trees, and chat sessions saved in your browser.
              </p>
            </div>
            <button
              type="button"
              onClick={onNewBlankApp}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#d3e3fd] text-[#041e49] text-xs font-semibold cursor-pointer"
            >
              <Plus size={15} />
              <span>New app</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p) => (
              <div
                key={p.id}
                className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h2 className="font-display font-semibold text-base text-white truncate">{p.name}</h2>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(p.id)}
                      title="Delete project"
                      className="p-1.5 rounded-lg text-[#8e918f] hover:text-rose-400 hover:bg-[#282a2c] cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="text-xs text-[#9aa0a6] flex items-center gap-2">
                    <span>{p.framework}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{Object.keys(p.files).length} files</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#3c4043]/60">
                  <span className="text-[11px] text-[#8e918f] flex items-center gap-1">
                    <Clock size={12} />
                    {new Date(p.updatedAt).toLocaleDateString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenProject(p.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#282a2c] hover:bg-[#3c4043] text-xs font-medium text-[#8ab4f8] cursor-pointer"
                  >
                    <span>Open</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'gallery') {
    const filtered = GALLERY_TEMPLATES.filter(
      (t) => galleryFilter === 'All' || t.category === galleryFilter
    );

    return (
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-semibold text-white">Starter Gallery</h1>
              <p className="text-sm text-[#9aa0a6]">
                Launch playable 2D games, 3D WebGL worlds, and React apps in one click.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#1e1f20] border border-[#3c4043]">
              {(['All', 'Game', 'App', '3D'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setGalleryFilter(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    galleryFilter === tab ? 'bg-[#282a2c] text-white' : 'text-[#9aa0a6] hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="text-xs text-[#9aa0a6] flex items-center gap-2">
                    <span style={{ color: tpl.accent }} className="font-semibold">
                      {tpl.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.framework}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-white">{tpl.title}</h2>
                  <p className="text-xs leading-relaxed text-[#c4c7c5]">{tpl.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onCreateFromTemplate(tpl)}
                  className="w-full py-2 px-4 rounded-xl bg-[#282a2c] hover:bg-[#4285f4] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Play size={13} />
                  <span>Use Template</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'passport') {
    const totalFiles = projects.reduce((acc, p) => acc + Object.keys(p.files).length, 0);
    const totalBuilds = projects.reduce((acc, p) => acc + p.actionHistory.length, 0);
    const milestones = [
      { label: 'Created First Studio App', done: projects.length >= 1 },
      { label: 'Generated 8+ Virtual Modules', done: totalFiles >= 8 },
      { label: 'Configured Hybrid Local or API Key Provider', done: Boolean(ollamaOnline || settings.apiKeys.openrouter || settings.apiKeys.groq) },
      { label: 'Completed Multiple Iterative Builds', done: totalBuilds >= 2 },
    ];

    return (
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="neon-gradient-border p-6">
            <div className="flex items-center gap-3 mb-2">
              <Trophy size={22} className="text-[#facc15]" />
              <h1 className="font-display text-2xl font-semibold text-white">2026 Builder Passport</h1>
            </div>
            <p className="text-sm text-[#c4c7c5]">
              Signed in as <span className="text-white font-medium">ragayzandel0@gmail.com</span> · Tracking real projects, local models, and builds in this workspace.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4">
              <div className="text-xs text-[#9aa0a6]">Active Projects</div>
              <div className="text-2xl font-bold tabular-nums text-white mt-1">{projects.length}</div>
            </div>
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4">
              <div className="text-xs text-[#9aa0a6]">Virtual Files</div>
              <div className="text-2xl font-bold tabular-nums text-white mt-1">{totalFiles}</div>
            </div>
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4">
              <div className="text-xs text-[#9aa0a6]">Completed Builds</div>
              <div className="text-2xl font-bold tabular-nums text-white mt-1">{totalBuilds}</div>
            </div>
          </div>

          <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl divide-y divide-[#3c4043]">
            {milestones.map((m) => (
              <div key={m.label} className="px-4 py-3.5 flex items-center justify-between">
                <span className="text-sm text-[#e3e3e3]">{m.label}</span>
                <span className={`text-xs font-medium flex items-center gap-1.5 ${m.done ? 'text-emerald-400' : 'text-[#8e918f]'}`}>
                  {m.done && <Check size={14} />}
                  {m.done ? 'Unlocked' : 'In Progress'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (section === 'dashboard') {
    const onlineCount = STUDIO_MODELS.filter((m) => m.category === 'online').length;
    const localCount = STUDIO_MODELS.filter((m) => m.category === 'local').length;

    return (
      <div className="flex-1 overflow-y-auto px-6 py-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div>
            <h1 className="font-display text-2xl font-semibold text-white">Runtime & Usage Dashboard</h1>
            <p className="text-sm text-[#9aa0a6]">
              Live status of connected online providers and local downloadable AI runtimes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs text-[#9aa0a6]">
                <Globe size={14} className="text-[#8ab4f8]" />
                <span>Online Free & API Models</span>
              </div>
              <div className="text-2xl font-bold tabular-nums text-white">{onlineCount} models</div>
              <button
                type="button"
                onClick={onOpenApiKeys}
                className="text-xs text-[#8ab4f8] hover:underline cursor-pointer"
              >
                Manage OpenRouter / Groq / Gemini Keys
              </button>
            </div>

            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs text-[#9aa0a6]">
                <HardDrive size={14} className="text-emerald-400" />
                <span>Ollama Local Bridge</span>
              </div>
              <div className="text-2xl font-bold tabular-nums text-white">
                {ollamaOnline ? `${ollamaModels.length} Installed` : 'Offline'}
              </div>
              <button
                type="button"
                onClick={onOpenLocalModels}
                className="text-xs text-[#8ab4f8] hover:underline cursor-pointer"
              >
                Open Local Model Manager
              </button>
            </div>

            <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs text-[#9aa0a6]">
                <Cpu size={14} className="text-[#9b72cb]" />
                <span>WebLLM + Failover</span>
              </div>
              <div className="text-2xl font-bold tabular-nums text-white">{localCount} local specs</div>
              <div className="text-xs text-[#c4c7c5]">
                Auto-Failover: {settings.autoFailover ? 'Enabled' : 'Disabled'}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Documentation
  return (
    <div className="flex-1 overflow-y-auto px-6 py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-2.5">
          <BookOpen size={22} className="text-[#8ab4f8]" />
          <h1 className="font-display text-2xl font-semibold text-white">NEON Studio Documentation</h1>
        </div>

        <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 space-y-3 text-sm text-[#c4c7c5]">
          <h2 className="font-display text-base font-semibold text-white">1. Choosing Online vs. Local Models</h2>
          <p>
            <strong className="text-white">Puter.js</strong> works immediately with zero API key setup (`claude-sonnet-4`, `gpt-4o`, `google/gemini-2.5-pro`). You can also plug in optional keys for <strong className="text-white">OpenRouter</strong>, <strong className="text-white">Groq</strong>, <strong className="text-white">Cerebras</strong>, or use the built-in <strong className="text-white">Google Gemini</strong> runtime.
          </p>
          <p>
            For 100% offline usage, connect <strong className="text-white">Ollama</strong> on <code className="font-mono text-[#8ab4f8]">http://localhost:11434</code> with <code className="font-mono text-[#8ab4f8]">OLLAMA_ORIGINS=&quot;*&quot; ollama serve</code>, or download <strong className="text-white">WebLLM</strong> models directly into your browser via WebGPU.
          </p>
        </div>

        <div className="bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-5 space-y-3 text-sm text-[#c4c7c5]">
          <h2 className="font-display text-base font-semibold text-white">2. Structured File Editing & Auto-Healing</h2>
          <p>
            AI responses using <code className="font-mono text-[#8ab4f8]">```file:src/App.tsx</code> blocks automatically update the project&apos;s virtual filesystem, record diffs in Action History, and rebuild the live sandbox iframe. Any runtime error triggers the <strong className="text-white">Fix Errors Automatically</strong> bar.
          </p>
        </div>
      </div>
    </div>
  );
}
