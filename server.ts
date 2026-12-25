import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  buildInteractionInput,
  mapGeminiError,
  validateGeminiChatRequest,
} from './src/lib/geminiServerHelpers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.post('/api/gemini/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY belum tersedia di server. Tambahkan kunci di panel Settings > Secrets.',
      });
      return;
    }

    const validated = validateGeminiChatRequest(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const { model, systemPrompt, messages } = validated.value;
    const input = buildInteractionInput(messages);

    const requestOnce = () =>
      ai.interactions.create({
        model,
        input,
        ...(systemPrompt ? { system_instruction: systemPrompt } : {}),
        store: false,
      });

    try {
      let interaction;
      try {
        interaction = await requestOnce();
      } catch (firstErr: unknown) {
        const status = (firstErr as { status?: number })?.status;
        if (status === 503) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          interaction = await requestOnce();
        } else {
          throw firstErr;
        }
      }

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({ error: 'Gemini tidak mengembalikan teks jawaban.' });
        return;
      }

      res.json({ text, model });
    } catch (err: unknown) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
