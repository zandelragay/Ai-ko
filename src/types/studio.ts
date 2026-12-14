export type ProviderId =
  | 'puter'
  | 'openrouter'
  | 'groq'
  | 'cerebras'
  | 'gemini'
  | 'ollama'
  | 'webllm';

export type ModelCategory = 'online' | 'local';

export type FrameworkType =
  | 'React'
  | 'Canvas 2D Game'
  | 'Three.js 3D'
  | 'Vanilla HTML/JS/CSS';

export type ProviderStatus = 'ready' | 'checking' | 'offline';

export interface ModelDefinition {
  id: string;
  name: string;
  provider: ProviderId;
  providerLabel: string;
  category: ModelCategory;
  capabilityTag: string;
  description: string;
  vramHint?: string;
  contextWindow: number;
  requiresKey?: boolean;
  pullCommand?: string;
  isDefault?: boolean;
}

export interface FileDiffSummary {
  path: string;
  action: 'created' | 'updated';
  addedLines: number;
  removedLines: number;
}

export interface ActionHistoryItem {
  id: string;
  timestamp: number;
  editedFiles: FileDiffSummary[];
  built: boolean;
  buildStatus: 'success' | 'error';
  buildMessage?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  modelName?: string;
  providerLabel?: string;
  durationMs?: number;
  editedFiles?: FileDiffSummary[];
  attachments?: { name: string; dataUrl: string }[];
  isErrorFix?: boolean;
}

export interface ProjectRecord {
  id: string;
  name: string;
  framework: FrameworkType;
  files: Record<string, string>;
  messages: ChatMessage[];
  actionHistory: ActionHistoryItem[];
  systemInstruction: string;
  lastModelId?: string;
  lastDurationMs?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ApiKeysConfig {
  openrouter: string;
  groq: string;
  cerebras: string;
  gemini: string;
}

export interface StudioSettings {
  selectedModelId: string;
  autoFailover: boolean;
  autoFixErrors: boolean;
  ollamaBaseUrl: string;
  apiKeys: ApiKeysConfig;
  defaultFramework: FrameworkType;
  globalSystemInstruction: string;
}

export interface SandboxError {
  id: string;
  message: string;
  stack?: string;
  source?: string;
  line?: number;
  timestamp: number;
}

export interface WebLLMProgress {
  modelId: string;
  progress: number; // 0 to 100
  text: string;
  status: 'idle' | 'downloading' | 'ready' | 'error';
}

export type NavSection =
  | 'welcome'
  | 'workspace'
  | 'playground'
  | 'history'
  | 'my-apps'
  | 'gallery'
  | 'passport'
  | 'dashboard'
  | 'documentation';
