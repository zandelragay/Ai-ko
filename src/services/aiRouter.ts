import { getModelById, STUDIO_MODELS } from '../data/models';
import { ModelDefinition, StudioSettings, WebLLMProgress } from '../types/studio';
import { loadWebLLMEngine } from './localRuntime';

export interface StreamChatParams {
  modelId: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  systemInstruction: string;
  settings: StudioSettings;
  onToken: (token: string) => void;
  onDone: (usedModel: ModelDefinition) => void;
  onError: (err: Error) => void;
  onFailover?: (nextModel: ModelDefinition, reason: string) => void;
  onWebLLMProgress?: (progress: WebLLMProgress) => void;
  signal?: AbortSignal;
}

let puterLoadPromise: Promise<void> | null = null;

async function ensurePuterLoaded(): Promise<any> {
  const win = window as unknown as { puter?: any };
  if (win.puter?.ai?.chat) return win.puter;

  if (!puterLoadPromise) {
    puterLoadPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector('script[data-puter-sdk="true"]');
      if (existing) {
        existing.addEventListener('load', () => resolve());
        existing.addEventListener('error', () => reject(new Error('Failed to load Puter.js SDK')));
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://js.puter.com/v2/';
      script.async = true;
      script.dataset.puterSdk = 'true';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Could not load https://js.puter.com/v2/'));
      document.head.appendChild(script);
    });
  }

  await puterLoadPromise;
  const loaded = (window as unknown as { puter?: any }).puter;
  if (!loaded?.ai?.chat) {
    throw new Error('Puter.js AI module unavailable');
  }
  return loaded;
}

function splitModelId(modelId: string): { provider: string; modelName: string } {
  const idx = modelId.indexOf(':');
  if (idx === -1) return { provider: 'puter', modelName: modelId };
  return {
    provider: modelId.slice(0, idx),
    modelName: modelId.slice(idx + 1),
  };
}

async function streamOpenAICompatible({
  endpoint,
  apiKey,
  modelName,
  messages,
  systemInstruction,
  extraHeaders,
  onToken,
  signal,
}: {
  endpoint: string;
  apiKey: string;
  modelName: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  systemInstruction: string;
  extraHeaders?: Record<string, string>;
  onToken: (token: string) => void;
  signal?: AbortSignal;
}) {
  if (!apiKey.trim()) {
    throw new Error('API key is missing. Add it in Manage API Keys or switch to Puter.js / Gemini / Local.');
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
      ...(extraHeaders || {}),
    },
    body: JSON.stringify({
      model: modelName,
      stream: true,
      messages: [
        ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
        ...messages,
      ],
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Provider HTTP ${res.status}: ${text || res.statusText}`);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('Readable stream unavailable from provider');
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload) as {
          choices?: { delta?: { content?: string; reasoning_content?: string } }[];
          error?: { message?: string };
        };
        if (parsed.error?.message) throw new Error(parsed.error.message);
        const token = parsed.choices?.[0]?.delta?.content;
        if (token) onToken(token);
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }
}

async function streamGeminiServer({
  modelName,
  messages,
  systemInstruction,
  customApiKey,
  onToken,
  signal,
}: {
  modelName: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  systemInstruction: string;
  customApiKey?: string;
  onToken: (token: string) => void;
  signal?: AbortSignal;
}) {
  const res = await fetch('/api/gemini/stream', {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: modelName,
      messages,
      systemInstruction,
      customApiKey: customApiKey || undefined,
    }),
  });

  if (!res.ok) {
    let errMsg = `Gemini API error (${res.status})`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json.error) errMsg = json.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('Gemini stream unavailable');
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() || '';
    for (const block of events) {
      const line = block.trim();
      if (!line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      const parsed = JSON.parse(jsonStr) as { token?: string; done?: boolean; error?: string };
      if (parsed.error) throw new Error(parsed.error);
      if (parsed.token) onToken(parsed.token);
    }
  }
}

async function streamPuter({
  modelName,
  messages,
  systemInstruction,
  onToken,
  signal,
}: {
  modelName: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  systemInstruction: string;
  onToken: (token: string) => void;
  signal?: AbortSignal;
}) {
  const puter = await ensurePuterLoaded();
  const formatted = [
    ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const response = await puter.ai.chat(formatted, {
    model: modelName,
    stream: true,
  });

  if (typeof response === 'string') {
    onToken(response);
    return;
  }

  if (response && Symbol.asyncIterator in response) {
    for await (const part of response as AsyncIterable<any>) {
      if (signal?.aborted) break;
      const chunkText =
        typeof part === 'string'
          ? part
          : part?.text ?? part?.message?.content ?? part?.choices?.[0]?.delta?.content ?? '';
      if (chunkText) onToken(String(chunkText));
    }
    return;
  }

  const fallbackText =
    response?.message?.content?.[0]?.text ??
    response?.message?.content ??
    response?.text ??
    '';
  if (fallbackText) {
    onToken(String(fallbackText));
  } else {
    throw new Error('Puter.js returned an empty response');
  }
}

async function streamOllama({
  baseUrl,
  modelName,
  messages,
  systemInstruction,
  onToken,
  signal,
}: {
  baseUrl: string;
  modelName: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  systemInstruction: string;
  onToken: (token: string) => void;
  signal?: AbortSignal;
}) {
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  const res = await fetch(`${cleanUrl}/api/chat`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: modelName,
      stream: true,
      messages: [
        ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
        ...messages,
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Ollama error (${res.status}): ${errText || res.statusText}`);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('Ollama response stream missing');
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      const data = JSON.parse(line) as { message?: { content?: string }; error?: string };
      if (data.error) throw new Error(data.error);
      if (data.message?.content) onToken(data.message.content);
    }
  }
}

async function streamWebLLM({
  modelName,
  messages,
  systemInstruction,
  onToken,
  onProgress,
  signal,
}: {
  modelName: string;
  messages: { role: 'user' | 'assistant'; content: string }[];
  systemInstruction: string;
  onToken: (token: string) => void;
  onProgress?: (progress: WebLLMProgress) => void;
  signal?: AbortSignal;
}) {
  const engine = await loadWebLLMEngine(modelName, (p) => onProgress?.(p));
  const stream = await engine.chat.completions.create({
    stream: true,
    messages: [
      ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
      ...messages,
    ],
  });

  for await (const chunk of stream) {
    if (signal?.aborted) break;
    const token = chunk.choices?.[0]?.delta?.content;
    if (token) onToken(token);
  }
}

async function runSingleProvider(
  modelId: string,
  params: Omit<StreamChatParams, 'modelId' | 'onDone' | 'onError' | 'onFailover'>
): Promise<void> {
  const { provider, modelName } = splitModelId(modelId);

  switch (provider) {
    case 'puter':
      return streamPuter({
        modelName,
        messages: params.messages,
        systemInstruction: params.systemInstruction,
        onToken: params.onToken,
        signal: params.signal,
      });

    case 'gemini':
      return streamGeminiServer({
        modelName,
        messages: params.messages,
        systemInstruction: params.systemInstruction,
        customApiKey: params.settings.apiKeys.gemini,
        onToken: params.onToken,
        signal: params.signal,
      });

    case 'openrouter':
      return streamOpenAICompatible({
        endpoint: 'https://openrouter.ai/api/v1/chat/completions',
        apiKey: params.settings.apiKeys.openrouter,
        modelName,
        messages: params.messages,
        systemInstruction: params.systemInstruction,
        extraHeaders: {
          'HTTP-Referer': window.location.origin,
          'X-Title': 'NEON Studio',
        },
        onToken: params.onToken,
        signal: params.signal,
      });

    case 'groq':
      return streamOpenAICompatible({
        endpoint: 'https://api.groq.com/openai/v1/chat/completions',
        apiKey: params.settings.apiKeys.groq,
        modelName,
        messages: params.messages,
        systemInstruction: params.systemInstruction,
        onToken: params.onToken,
        signal: params.signal,
      });

    case 'cerebras':
      return streamOpenAICompatible({
        endpoint: 'https://api.cerebras.ai/v1/chat/completions',
        apiKey: params.settings.apiKeys.cerebras,
        modelName,
        messages: params.messages,
        systemInstruction: params.systemInstruction,
        onToken: params.onToken,
        signal: params.signal,
      });

    case 'ollama':
      return streamOllama({
        baseUrl: params.settings.ollamaBaseUrl,
        modelName,
        messages: params.messages,
        systemInstruction: params.systemInstruction,
        onToken: params.onToken,
        signal: params.signal,
      });

    case 'webllm':
      return streamWebLLM({
        modelName,
        messages: params.messages,
        systemInstruction: params.systemInstruction,
        onToken: params.onToken,
        onProgress: params.onWebLLMProgress,
        signal: params.signal,
      });

    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
}

function buildFailoverCandidates(primaryId: string, settings: StudioSettings): string[] {
  const candidates: string[] = [
    'gemini:gemini-4-hydrogen',
    'puter:claude-sonnet-4',
    'puter:gpt-4o',
    'puter:google/gemini-2.5-pro',
  ];

  if (settings.apiKeys.openrouter.trim()) {
    candidates.push('openrouter:deepseek/deepseek-r1:free');
  }
  if (settings.apiKeys.groq.trim()) {
    candidates.push('groq:llama-3.3-70b-versatile');
  }
  if (settings.apiKeys.cerebras.trim()) {
    candidates.push('cerebras:llama-3.3-70b');
  }
  candidates.push('ollama:qwen2.5-coder:14b');

  // Keep unique and exclude primary
  return Array.from(new Set(candidates)).filter(
    (id) => id !== primaryId && STUDIO_MODELS.some((m) => m.id === id)
  );
}

export async function streamChat(params: StreamChatParams): Promise<void> {
  const primaryModel = getModelById(params.modelId);
  let emittedTokens = false;

  const wrappedOnToken = (token: string) => {
    emittedTokens = true;
    params.onToken(token);
  };

  try {
    await runSingleProvider(params.modelId, {
      ...params,
      onToken: wrappedOnToken,
    });
    params.onDone(primaryModel);
    return;
  } catch (err) {
    if (params.signal?.aborted) {
      params.onError(new Error('Generation stopped by user.'));
      return;
    }

    const primaryErrMsg = err instanceof Error ? err.message : 'Provider request failed';
    if (!params.settings.autoFailover || emittedTokens) {
      params.onError(new Error(primaryErrMsg));
      return;
    }

    const fallbacks = buildFailoverCandidates(params.modelId, params.settings);
    for (const nextId of fallbacks) {
      if (params.signal?.aborted) break;
      const nextModel = getModelById(nextId);
      params.onFailover?.(nextModel, primaryErrMsg);
      try {
        await runSingleProvider(nextId, {
          ...params,
          onToken: wrappedOnToken,
        });
        params.onDone(nextModel);
        return;
      } catch {
        // try next fallback
      }
    }

    params.onError(
      new Error(`Primary (${primaryModel.name}) and auto-failover providers failed: ${primaryErrMsg}`)
    );
  }
}
