import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FolderArchive,
  Globe,
  HardDrive,
  KeyRound,
  RefreshCw,
  Search,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { STUDIO_MODELS, getModelById } from '../data/models';
import { GALLERY_TEMPLATES, GalleryTemplate } from '../data/templates';
import {
  FrameworkType,
  ModelCategory,
  ProjectRecord,
  ProviderStatus,
  StudioSettings,
  WebLLMProgress,
} from '../types/studio';
import { checkWebGPUSupport, getLoadedWebLLMModels, loadWebLLMEngine } from '../services/localRuntime';
import {
  buildShareableDataUrl,
  downloadProjectZip,
  downloadSingleHtml,
  generateSingleHtmlBundle,
} from '../services/exporter';

// ---------------------------------------------------------------------------
// 1. Advanced Settings Modal
// ---------------------------------------------------------------------------
interface AdvancedSettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: StudioSettings;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  activeProject: ProjectRecord | null;
  onUpdateProjectFramework: (fw: FrameworkType) => void;
  onUpdateProjectInstruction: (text: string) => void;
  ollamaOnline: boolean | null;
  ollamaModels: string[];
  onScanOllama: () => void;
  onOpenApiKeys: () => void;
  onOpenLocalModels: () => void;
}

export function AdvancedSettingsModal({
  open,
  onClose,
  settings,
  onUpdateSettings,
  activeProject,
  onUpdateProjectFramework,
  onUpdateProjectInstruction,
  ollamaOnline,
  ollamaModels,
  onScanOllama,
  onOpenApiKeys,
  onOpenLocalModels,
}: AdvancedSettingsModalProps) {
  const [tab, setTab] = useState<ModelCategory>(() =>
    getModelById(settings.selectedModelId).category
  );
  const [editingSysPrompt, setEditingSysPrompt] = useState(false);

  if (!open) return null;

  const currentFramework = activeProject?.framework || settings.defaultFramework;
  const currentInstruction = activeProject?.systemInstruction || settings.globalSystemInstruction;

  const getModelStatus = (modelId: string): ProviderStatus => {
    const m = getModelById(modelId);
    if (m.provider === 'puter' || m.provider === 'gemini') return 'ready';
    if (m.provider === 'openrouter') return settings.apiKeys.openrouter ? 'ready' : 'offline';
    if (m.provider === 'groq') return settings.apiKeys.groq ? 'ready' : 'offline';
    if (m.provider === 'cerebras') return settings.apiKeys.cerebras ? 'ready' : 'offline';
    if (m.provider === 'ollama') {
      if (ollamaOnline === null) return 'checking';
      if (!ollamaOnline) return 'offline';
      const raw = modelId.replace('ollama:', '');
      return ollamaModels.includes(raw) ? 'ready' : 'offline';
    }
    if (m.provider === 'webllm') {
      const loaded = getLoadedWebLLMModels();
      return loaded.includes(modelId.replace('webllm:', '')) ? 'ready' : 'checking';
    }
    return 'ready';
  };

  const renderStatusDot = (status: ProviderStatus) => {
    if (status === 'ready') return <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" title="Ready" />;
    if (status === 'checking') return <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" title="Not downloaded / checking" />;
    return <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0" title="Offline or key missing" />;
  };

  const modelsInTab = STUDIO_MODELS.filter((m) => m.category === tab);
  const extraOllamaModels =
    tab === 'local'
      ? ollamaModels
          .filter((name) => !STUDIO_MODELS.some((m) => m.id === `ollama:${name}`))
          .map((name) => getModelById(`ollama:${name}`))
      : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#1e1f20] border border-[#3c4043] rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#3c4043]">
          <h2 className="font-display text-lg font-semibold text-white">Advanced settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Model Selector */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-white">Select model to use in Chat</div>
                <div className="text-xs text-[#9aa0a6]">
                  Switch between zero-key online models and private downloadable local models.
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#e3e3e3] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoFailover}
                  onChange={(e) => onUpdateSettings({ autoFailover: e.target.checked })}
                  className="accent-[#4285f4]"
                />
                <span>Auto-Failover</span>
              </label>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#131314] border border-[#3c4043]">
              <button
                type="button"
                onClick={() => setTab('online')}
                className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  tab === 'online' ? 'bg-[#282a2c] text-white' : 'text-[#9aa0a6] hover:text-white'
                }`}
              >
                <Globe size={14} />
                <span>Online Free/Unlimited</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('local');
                  onScanOllama();
                }}
                className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  tab === 'local' ? 'bg-[#282a2c] text-white' : 'text-[#9aa0a6] hover:text-white'
                }`}
              >
                <HardDrive size={14} />
                <span>Local Downloadable</span>
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {[...modelsInTab, ...extraOllamaModels].map((m) => {
                const selected = settings.selectedModelId === m.id;
                const status = getModelStatus(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateSettings({ selectedModelId: m.id })}
                    className={`w-full text-left p-3 rounded-2xl border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#282a2c] border-[#8ab4f8]'
                        : 'bg-[#131314] border-[#3c4043] hover:border-[#5f6368]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {renderStatusDot(status)}
                        <span className="text-sm font-semibold text-white truncate">{m.name}</span>
                        <span className="text-[11px] text-[#8ab4f8] shrink-0">{m.providerLabel}</span>
                      </div>
                      {selected && <Check size={15} className="text-[#8ab4f8] shrink-0" />}
                    </div>
                    <div className="mt-1 text-xs text-[#9aa0a6]">
                      {m.capabilityTag}
                      {m.vramHint ? ` · ${m.vramHint}` : ''}
                    </div>
                    <div className="mt-1 text-[11px] text-[#c4c7c5]">{m.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Framework Dropdown */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-white">Framework</label>
            <select
              value={currentFramework}
              onChange={(e) => {
                const fw = e.target.value as FrameworkType;
                if (activeProject) onUpdateProjectFramework(fw);
                else onUpdateSettings({ defaultFramework: fw });
              }}
              className="w-full bg-[#282a2c] border border-[#3c4043] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#8ab4f8]"
            >
              <option value="React">React</option>
              <option value="Canvas 2D Game">Canvas 2D Game</option>
              <option value="Three.js 3D">Three.js 3D</option>
              <option value="Vanilla HTML/JS/CSS">Vanilla HTML/JS/CSS</option>
            </select>
          </div>

          {/* System Instructions */}
          <div className="space-y-2">
            <div className="text-sm font-semibold text-white">System instructions</div>
            <button
              type="button"
              onClick={() => setEditingSysPrompt((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-[#282a2c] hover:bg-[#313437] border border-[#3c4043] text-sm text-white cursor-pointer"
            >
              <span>Custom instructions</span>
              <ChevronRight
                size={16}
                className={`text-[#9aa0a6] transition-transform ${editingSysPrompt ? 'rotate-90' : ''}`}
              />
            </button>
            {editingSysPrompt && (
              <textarea
                rows={4}
                value={currentInstruction}
                onChange={(e) => {
                  if (activeProject) onUpdateProjectInstruction(e.target.value);
                  else onUpdateSettings({ globalSystemInstruction: e.target.value });
                }}
                className="w-full bg-[#131314] border border-[#3c4043] rounded-xl p-3 text-xs font-mono text-[#e3e3e3] outline-none focus:border-[#8ab4f8]"
              />
            )}
          </div>

          {/* Usage / Local Runtime */}
          <div className="space-y-2">
            <div className="text-sm font-semibold text-white">Usage / Local Runtime</div>
            <div className="bg-[#131314] border border-[#3c4043] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <div>
                  <div className="text-sm font-medium text-white">Free requests</div>
                  <div className="text-xs text-[#9aa0a6]">
                    Puter.js & Server Gemini active · Ollama {ollamaOnline ? 'Connected' : 'Standby'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenApiKeys}
                  className="px-3 py-1.5 rounded-xl bg-[#282a2c] hover:bg-[#3c4043] text-xs font-medium text-white cursor-pointer"
                >
                  Manage API Keys
                </button>
                <button
                  type="button"
                  onClick={onOpenLocalModels}
                  className="px-3 py-1.5 rounded-xl bg-[#4285f4] hover:bg-[#5b95f5] text-xs font-semibold text-white cursor-pointer"
                >
                  Ollama / WebLLM Setup
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. API Key Manager Modal
// ---------------------------------------------------------------------------
interface ApiKeyManagerModalProps {
  open: boolean;
  onClose: () => void;
  settings: StudioSettings;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
}

export function ApiKeyManagerModal({
  open,
  onClose,
  settings,
  onUpdateSettings,
}: ApiKeyManagerModalProps) {
  const [keys, setKeys] = useState(settings.apiKeys);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setKeys(settings.apiKeys);
  }, [settings.apiKeys, open]);

  if (!open) return null;

  const handleSave = () => {
    onUpdateSettings({ apiKeys: keys });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 650);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-[#1e1f20] border border-[#3c4043] rounded-3xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#3c4043]">
          <div className="flex items-center gap-2">
            <KeyRound size={18} className="text-[#8ab4f8]" />
            <h2 className="font-display text-lg font-semibold text-white">API Key Manager</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-[#9aa0a6]">
            Keys are saved strictly in your browser&apos;s <code className="font-mono text-[#e3e3e3]">localStorage</code>. Puter.js requires no key, and Google Gemini uses the built-in server runtime if left blank.
          </p>

          {[
            { key: 'openrouter' as const, label: 'OpenRouter API Key (Free Tier Models)', placeholder: 'sk-or-v1-...' },
            { key: 'groq' as const, label: 'Groq API Key (Llama 3.3 / QwQ)', placeholder: 'gsk_...' },
            { key: 'cerebras' as const, label: 'Cerebras API Key', placeholder: 'csk-...' },
            { key: 'gemini' as const, label: 'Google Gemini API Key (Optional Override)', placeholder: 'AIza... (optional)' },
          ].map((item) => (
            <div key={item.key} className="space-y-1">
              <label className="block text-xs font-medium text-[#e3e3e3]">{item.label}</label>
              <input
                type="password"
                value={keys[item.key]}
                onChange={(e) => setKeys((prev) => ({ ...prev, [item.key]: e.target.value }))}
                placeholder={item.placeholder}
                className="w-full bg-[#282a2c] border border-[#3c4043] rounded-xl px-3.5 py-2 text-sm text-white placeholder-[#8e918f] outline-none focus:border-[#8ab4f8]"
              />
            </div>
          ))}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#282a2c] text-xs font-medium text-[#e3e3e3] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl bg-[#4285f4] hover:bg-[#5b95f5] text-xs font-semibold text-white cursor-pointer"
            >
              {saved ? 'Saved!' : 'Save Keys'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Local Model Manager Modal (Ollama + WebLLM WebGPU)
// ---------------------------------------------------------------------------
interface LocalModelManagerModalProps {
  open: boolean;
  onClose: () => void;
  settings: StudioSettings;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  ollamaOnline: boolean | null;
  ollamaModels: string[];
  ollamaScanning: boolean;
  onScanOllama: () => void;
  webllmProgress: WebLLMProgress | null;
  onSetWebllmProgress: (p: WebLLMProgress | null) => void;
}

export function LocalModelManagerModal({
  open,
  onClose,
  settings,
  onUpdateSettings,
  ollamaOnline,
  ollamaModels,
  ollamaScanning,
  onScanOllama,
  webllmProgress,
  onSetWebllmProgress,
}: LocalModelManagerModalProps) {
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [webGpuInfo, setWebGpuInfo] = useState<{ supported: boolean; reason?: string } | null>(null);

  useEffect(() => {
    if (open) {
      checkWebGPUSupport().then(setWebGpuInfo);
    }
  }, [open]);

  if (!open) return null;

  const ollamaRecommended = STUDIO_MODELS.filter((m) => m.provider === 'ollama');
  const webllmModels = STUDIO_MODELS.filter((m) => m.provider === 'webllm');
  const loadedWebLLMs = getLoadedWebLLMModels();

  const copyCommand = (cmd: string) => {
    navigator.clipboard.writeText(cmd).catch(() => {});
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 1600);
  };

  const handleDownloadWebLLM = async (rawModelId: string) => {
    try {
      await loadWebLLMEngine(rawModelId, (p) => onSetWebllmProgress(p));
      onUpdateSettings({ selectedModelId: `webllm:${rawModelId}` });
    } catch (err) {
      onSetWebllmProgress({
        modelId: rawModelId,
        progress: 0,
        text: err instanceof Error ? err.message : 'WebGPU download failed',
        status: 'error',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#1e1f20] border border-[#3c4043] rounded-3xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#3c4043]">
          <div className="flex items-center gap-2">
            <HardDrive size={18} className="text-emerald-400" />
            <h2 className="font-display text-lg font-semibold text-white">Local Downloadable Model Manager</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Ollama Section */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">1. Ollama Local Bridge</h3>
                <p className="text-xs text-[#9aa0a6]">Run full-size 7B–70B coding models privately on your GPU/CPU.</p>
              </div>
              <span
                className={`text-xs font-medium flex items-center gap-1.5 ${
                  ollamaOnline ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${ollamaOnline ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                {ollamaOnline ? `Connected (${ollamaModels.length} models)` : 'Offline'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                value={settings.ollamaBaseUrl}
                onChange={(e) => onUpdateSettings({ ollamaBaseUrl: e.target.value })}
                placeholder="http://localhost:11434"
                className="flex-1 min-w-[200px] bg-[#282a2c] border border-[#3c4043] rounded-xl px-3.5 py-2 text-xs font-mono text-white outline-none focus:border-[#8ab4f8]"
              />
              <button
                type="button"
                onClick={onScanOllama}
                disabled={ollamaScanning}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4285f4] hover:bg-[#5b95f5] text-xs font-semibold text-white cursor-pointer"
              >
                <RefreshCw size={13} className={ollamaScanning ? 'animate-spin' : ''} />
                <span>{ollamaScanning ? 'Scanning...' : 'Scan Local Models'}</span>
              </button>
            </div>

            {!ollamaOnline && (
              <div className="bg-[#131314] border border-amber-500/30 rounded-2xl p-4 text-xs text-[#d2d6da] space-y-2">
                <div className="flex items-center gap-2 font-semibold text-amber-300">
                  <Terminal size={14} />
                  <span>Ollama Bridge Setup Instructions</span>
                </div>
                <ol className="list-decimal pl-5 space-y-1">
                  <li>
                    Install Ollama from <span className="text-[#8ab4f8]">ollama.com</span>
                  </li>
                  <li>
                    Pull a balanced coder model: <code className="font-mono text-white">ollama pull qwen2.5-coder:14b</code>
                  </li>
                  <li>
                    Start Ollama with browser CORS enabled:{' '}
                    <code className="font-mono text-emerald-300">OLLAMA_ORIGINS=&quot;*&quot; ollama serve</code>
                  </li>
                </ol>
              </div>
            )}

            <div className="space-y-2">
              {ollamaRecommended.map((m) => {
                const rawName = m.id.replace('ollama:', '');
                const installed = ollamaModels.includes(rawName);
                const selected = settings.selectedModelId === m.id;
                return (
                  <div
                    key={m.id}
                    className="bg-[#131314] border border-[#3c4043] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-mono font-semibold text-white">{m.name}</span>
                        <span className={`text-[11px] font-medium ${installed ? 'text-emerald-400' : 'text-[#8e918f]'}`}>
                          {installed ? 'Installed' : 'Not detected'}
                        </span>
                      </div>
                      <div className="text-xs text-[#9aa0a6] mt-0.5">
                        {m.description} · {m.vramHint}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {m.pullCommand && (
                        <button
                          type="button"
                          onClick={() => copyCommand(m.pullCommand!)}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#282a2c] hover:bg-[#3c4043] text-[11px] font-mono text-[#e3e3e3] cursor-pointer"
                        >
                          {copiedCmd === m.pullCommand ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                          <span>{copiedCmd === m.pullCommand ? 'Copied!' : m.pullCommand}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ selectedModelId: m.id })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          selected
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[#4285f4] hover:bg-[#5b95f5] text-white'
                        }`}
                      >
                        {selected ? 'Active' : 'Use'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* WebLLM Browser WebGPU Section */}
          <div className="space-y-3 pt-4 border-t border-[#3c4043]">
            <div>
              <h3 className="text-sm font-semibold text-white">2. In-Browser WebGPU Models (No Install · Offline)</h3>
              <p className="text-xs text-[#9aa0a6]">
                Downloads directly into browser IndexedDB via <code className="font-mono">@mlc-ai/web-llm</code> and runs offline on your GPU.
              </p>
            </div>

            {webGpuInfo && !webGpuInfo.supported && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                <AlertTriangle size={15} className="text-rose-400 shrink-0" />
                <span>{webGpuInfo.reason}</span>
              </div>
            )}

            {webllmProgress && (
              <div className="bg-[#131314] border border-[#3c4043] rounded-xl p-3 space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-white truncate">{webllmProgress.text}</span>
                  <span className="font-mono tabular-nums text-[#8ab4f8]">{webllmProgress.progress}%</span>
                </div>
                <div className="w-full h-1.5 bg-[#282a2c] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      webllmProgress.status === 'error' ? 'bg-rose-500' : 'bg-[#4285f4]'
                    }`}
                    style={{ width: `${webllmProgress.progress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              {webllmModels.map((m) => {
                const rawName = m.id.replace('webllm:', '');
                const isLoaded = loadedWebLLMs.includes(rawName);
                const selected = settings.selectedModelId === m.id;
                const downloading =
                  webllmProgress?.modelId === rawName && webllmProgress.status === 'downloading';

                return (
                  <div
                    key={m.id}
                    className="bg-[#131314] border border-[#3c4043] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Cpu size={14} className="text-[#9b72cb]" />
                        <span className="text-sm font-semibold text-white">{m.name}</span>
                        {isLoaded && <span className="text-[11px] text-emerald-400">Cached in Browser</span>}
                      </div>
                      <div className="text-xs text-[#9aa0a6] mt-0.5">
                        {m.description} · {m.vramHint}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={downloading}
                      onClick={() => handleDownloadWebLLM(rawName)}
                      className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        selected && isLoaded
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#282a2c] hover:bg-[#4285f4] text-white'
                      }`}
                    >
                      <Download size={13} />
                      <span>
                        {downloading
                          ? 'Downloading...'
                          : isLoaded
                          ? selected
                            ? 'Active Offline'
                            : 'Load Cached'
                          : 'Download & Load'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. Publish & Export Modal
// ---------------------------------------------------------------------------
interface PublishExportModalProps {
  open: boolean;
  onClose: () => void;
  project: ProjectRecord | null;
}

export function PublishExportModal({ open, onClose, project }: PublishExportModalProps) {
  const [copiedBundle, setCopiedBundle] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!open || !project) return null;

  const handleCopyBundle = () => {
    const html = generateSingleHtmlBundle(project);
    navigator.clipboard.writeText(html).catch(() => {});
    setCopiedBundle(true);
    setTimeout(() => setCopiedBundle(false), 1600);
  };

  const handleCopyShareLink = () => {
    const url = buildShareableDataUrl(project);
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-[#1e1f20] border border-[#3c4043] rounded-3xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#3c4043]">
          <h2 className="font-display text-lg font-semibold text-white">Export & Publish for Free</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => downloadSingleHtml(project)}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#4285f4] hover:bg-[#5b95f5] text-white text-xs font-semibold cursor-pointer"
            >
              <Download size={15} />
              <span>Download Single HTML</span>
            </button>
            <button
              type="button"
              onClick={() => downloadProjectZip(project)}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#282a2c] hover:bg-[#3c4043] border border-[#3c4043] text-white text-xs font-semibold cursor-pointer"
            >
              <FolderArchive size={15} />
              <span>Download Project ZIP</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyBundle}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#131314] border border-[#3c4043] text-xs text-[#e3e3e3] hover:border-[#8ab4f8] cursor-pointer"
            >
              {copiedBundle ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
              <span>{copiedBundle ? 'Copied HTML Bundle' : 'Copy Standalone HTML'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#131314] border border-[#3c4043] text-xs text-[#e3e3e3] hover:border-[#8ab4f8] cursor-pointer"
            >
              {copiedLink ? <Check size={13} className="text-emerald-400" /> : <ExternalLink size={13} />}
              <span>{copiedLink ? 'Copied Preview Link' : 'Copy Shareable Preview Link'}</span>
            </button>
          </div>

          <div className="bg-[#131314] border border-[#3c4043] rounded-2xl p-4 space-y-3 text-xs text-[#c4c7c5]">
            <div className="font-semibold text-white">Deploy Anywhere in 30 Seconds (100% Free)</div>
            <div>
              <strong className="text-white">Netlify Drop:</strong> Click <em>Download Single HTML</em> (rename to <code className="font-mono text-[#8ab4f8]">index.html</code>) or unzip the <code className="font-mono text-[#8ab4f8]">standalone/</code> folder and drag it onto <code className="font-mono">app.netlify.com/drop</code>.
            </div>
            <div>
              <strong className="text-white">Cloudflare Pages:</strong> Upload the <code className="font-mono text-[#8ab4f8]">standalone/</code> folder via Direct Upload in Cloudflare Workers & Pages.
            </div>
            <div>
              <strong className="text-white">GitHub Pages:</strong> Push the downloaded ZIP contents to a GitHub repo and enable Pages from the <code className="font-mono text-[#8ab4f8]">main</code> branch or <code className="font-mono">npm run build</code> workflow.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 5. Quick Search Modal
// ---------------------------------------------------------------------------
interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  projects: ProjectRecord[];
  onSelectProject: (id: string) => void;
  onSelectTemplate: (tpl: GalleryTemplate) => void;
}

export function SearchModal({
  open,
  onClose,
  projects,
  onSelectProject,
  onSelectTemplate,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  if (!open) return null;

  const q = query.toLowerCase();
  const matchedProjects = projects.filter((p) => p.name.toLowerCase().includes(q));
  const matchedTemplates = GALLERY_TEMPLATES.filter((t) => t.title.toLowerCase().includes(q));

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-[#1e1f20] border border-[#3c4043] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#3c4043]">
          <Search size={16} className="text-[#9aa0a6]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your apps or starter templates..."
            className="flex-1 bg-transparent text-sm text-white placeholder-[#8e918f] outline-none"
          />
          <button type="button" onClick={onClose} className="text-[#9aa0a6] hover:text-white cursor-pointer">
            <X size={16} />
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto p-2 space-y-2">
          {matchedProjects.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[11px] font-semibold text-[#8e918f]">MY APPS</div>
              {matchedProjects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectProject(p.id);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#282a2c] text-xs text-white flex items-center justify-between cursor-pointer"
                >
                  <span>{p.name}</span>
                  <span className="text-[#9aa0a6]">{p.framework}</span>
                </button>
              ))}
            </div>
          )}
          {matchedTemplates.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[11px] font-semibold text-[#8e918f]">TEMPLATES</div>
              {matchedTemplates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectTemplate(t);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#282a2c] text-xs text-white flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles size={13} className="text-[#8ab4f8]" />
                    <span>{t.title}</span>
                  </span>
                  <span className="text-[#9aa0a6]">{t.category}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
