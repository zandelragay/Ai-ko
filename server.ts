import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface IncomingMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasServerGeminiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/gemini/stream', async (req, res) => {
    const { model, messages, systemInstruction, customApiKey } = req.body as {
      model?: string;
      messages?: IncomingMessage[];
      systemInstruction?: string;
      customApiKey?: string;
    };

    const apiKey = (customApiKey && customApiKey.trim()) || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(400).json({
        error: 'Gemini API key is not configured on the server or in custom provider settings.',
      });
      return;
    }

    const requestedModel = (model || 'gemini-4-hydrogen').trim();
    const safeModel = DEPRECATED_MODELS.has(requestedModel)
      ? 'gemini-4-hydrogen'
      : requestedModel;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const controller = new AbortController();
    req.on('close', () => {
      controller.abort();
    });

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const conversation = (messages || [])
        .filter((m) => m.role !== 'system' && m.content.trim().length > 0)
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

      const contents =
        conversation.length > 0
          ? conversation
          : [{ role: 'user', parts: [{ text: 'Hello' }] }];

      const stream = await ai.models.generateContentStream({
        model: safeModel,
        contents,
        config: systemInstruction
          ? {
              systemInstruction,
            }
          : undefined,
      });

      for await (const chunk of stream) {
        if (controller.signal.aborted) break;
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ token: text })}\n\n`);
        }
      }

      if (!controller.signal.aborted) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Gemini streaming request failed';
      if (!res.headersSent) {
        res.status(500).json({ error: message });
      } else {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEON Studio listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
