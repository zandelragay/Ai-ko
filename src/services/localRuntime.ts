import { WebLLMProgress } from '../types/studio';

export interface OllamaScanResult {
  online: boolean;
  models: string[];
  error?: string;
}

export async function scanOllamaModels(baseUrl: string): Promise<OllamaScanResult> {
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${cleanUrl}/api/tags`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { online: false, models: [], error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as { models?: { name: string }[] };
    const models = (data.models || []).map((m) => m.name);
    return { online: true, models };
  } catch (err) {
    return {
      online: false,
      models: [],
      error: err instanceof Error ? err.message : 'Unable to reach Ollama bridge',
    };
  }
}

export async function checkWebGPUSupport(): Promise<{ supported: boolean; reason?: string }> {
  const nav = navigator as unknown as {
    gpu?: { requestAdapter: () => Promise<unknown | null> };
  };
  if (!nav.gpu) {
    return {
      supported: false,
      reason: 'WebGPU is not enabled in this browser. Use Chrome/Edge 113+ or switch to Ollama / Online Free models.',
    };
  }
  try {
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) {
      return {
        supported: false,
        reason: 'No compatible WebGPU hardware adapter was found.',
      };
    }
    return { supported: true };
  } catch {
    return {
      supported: false,
      reason: 'Failed to initialize WebGPU adapter.',
    };
  }
}

interface WebLLMEngineLike {
  chat: {
    completions: {
      create: (opts: {
        messages: { role: string; content: string }[];
        stream: boolean;
      }) => Promise<AsyncIterable<{ choices?: { delta?: { content?: string } }[] }>>;
    };
  };
}

const loadedEngines = new Map<string, WebLLMEngineLike>();

export function getLoadedWebLLMModels(): string[] {
  return Array.from(loadedEngines.keys());
}

export async function loadWebLLMEngine(
  rawModelId: string,
  onProgress: (info: WebLLMProgress) => void
): Promise<WebLLMEngineLike> {
  const existing = loadedEngines.get(rawModelId);
  if (existing) {
    onProgress({
      modelId: rawModelId,
      progress: 100,
      text: 'Loaded from WebGPU memory cache.',
      status: 'ready',
    });
    return existing;
  }

  const gpuCheck = await checkWebGPUSupport();
  if (!gpuCheck.supported) {
    throw new Error(gpuCheck.reason || 'WebGPU is unavailable in this browser.');
  }

  onProgress({
    modelId: rawModelId,
    progress: 2,
    text: 'Loading WebLLM WebGPU runtime...',
    status: 'downloading',
  });

  const webllmCdnUrl: string = 'https://esm.run/@mlc-ai/web-llm';
  const webllmModule = (await import(
    /* @vite-ignore */ webllmCdnUrl
  )) as {
    CreateMLCEngine: (
      model: string,
      opts: {
        initProgressCallback?: (report: { progress?: number; text?: string }) => void;
      }
    ) => Promise<WebLLMEngineLike>;
  };

  const engine = await webllmModule.CreateMLCEngine(rawModelId, {
    initProgressCallback: (report) => {
      const pct = Math.min(100, Math.max(0, Math.round((report.progress || 0) * 100)));
      onProgress({
        modelId: rawModelId,
        progress: pct,
        text: report.text || `Downloading model weights (${pct}%)...`,
        status: pct >= 100 ? 'ready' : 'downloading',
      });
    },
  });

  loadedEngines.set(rawModelId, engine);
  onProgress({
    modelId: rawModelId,
    progress: 100,
    text: 'Model cached in IndexedDB and ready offline.',
    status: 'ready',
  });

  return engine;
}
