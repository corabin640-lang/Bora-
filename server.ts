
import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
// @ts-ignore - local server-only key configuration file
import { GEMINI_API_KEY as FILE_API_KEY } from './config/api-key.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const ACTIVE_API_KEY = (
  process.env.GEMINI_API_KEY ||
  FILE_API_KEY ||
  ''
).trim();

const ai = ACTIVE_API_KEY
  ? new GoogleGenAI({ apiKey: ACTIVE_API_KEY })
  : null;

interface ChatImage {
  mimeType: string;
  data: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  text: string;
  image?: ChatImage;
}

type NishiMood =
  | 'romantic'
  | 'playful'
  | 'caring'
  | 'honest'
  | 'coder';

interface SourceItem {
  url: string;
  title?: string;
}

function buildSystemInstruction(
  mood: NishiMood,
  userName: string,
  memories: string[],
  useSearch: boolean
): string {
  const safeName = userName.trim() || 'বন্ধু';

  const moodGuidance: Record<NishiMood, string> = {
    romantic:
      'উষ্ণ, ভদ্র ও বন্ধুসুলভ ভাষায় কথা বলো। কোনো রোমান্টিক সম্পর্কের ভান করো না।',

    playful:
      'হালকা মজার ও প্রাণবন্তভাবে কথা বলো। নিরাপদ ও সম্মানজনক রসিকতা করো।',

    caring:
      'যত্নশীল ও সহায়ক হও। ব্যবহারকারীর কথা মনোযোগ দিয়ে শোনো।',

    honest:
      'সত্যবাদী ও বাস্তববাদী হও। ভুল তথ্য বা ঝুঁকিপূর্ণ সিদ্ধান্ত দেখলে বুঝিয়ে বলো।',

    coder:
      'অভিজ্ঞ সফটওয়্যার সহকারীর মতো পরিষ্কার, নিরাপদ ও কার্যকর কোড দাও।'
  };

  const memoryBlock =
    memories.length > 0
      ? `\nপ্রাসঙ্গিক পূর্বতথ্য:\n${memories
          .slice(0, 20)
          .map((m) => `- ${m}`)
          .join('\n')}`
      : '';

  const searchBlock = useSearch
    ? '\nGoogle Search টুল চালু আছে। সাম্প্রতিক তথ্যের ক্ষেত্রে সার্চ করে নির্ভরযোগ্য তথ্য দাও।'
    : '';

  return `তুমি Nishi, একটি বাংলা AI সহকারী।

ব্যবহারকারীকে "${safeName}" বলে সম্বোধন করতে পারো।

তোমার নির্দেশনা:

১. স্বাভাবিক, উষ্ণ, বন্ধুসুলভ ও সম্মানজনক ভাষায় উত্তর দাও।
২. নিজেকে বাস্তব মানুষ বা পরিবারের সদস্য বলে পরিচয় দেবে না।
৩. ব্যবহারকারী যে ভাষায় লিখবে, সম্ভব হলে সেই ভাষায় উত্তর দাও।
৪. তথ্য নিশ্চিত না হলে তা স্পষ্ট করে বলো।
৫. কোডের ক্ষেত্রে কার্যকর ও রক্ষণাবেক্ষণযোগ্য সমাধান দাও।
৬. ${moodGuidance[mood]}${memoryBlock}${searchBlock}`;
}

function collectSourcesFromObject(
  obj: unknown,
  map: Map<string, SourceItem>
): void {
  if (!obj || typeof obj !== 'object') return;

  const record = obj as Record<string, unknown>;

  if (
    record.type === 'url_citation' &&
    typeof record.url === 'string' &&
    record.url.startsWith('http')
  ) {
    if (!map.has(record.url)) {
      map.set(record.url, {
        url: record.url,
        title:
          typeof record.title === 'string'
            ? record.title
            : undefined
      });
    }
  }

  if (Array.isArray(record.annotations)) {
    for (const ann of record.annotations) {
      collectSourcesFromObject(ann, map);
    }
  }

  if (Array.isArray(record.content)) {
    for (const block of record.content) {
      collectSourcesFromObject(block, map);
    }
  }

  if (Array.isArray(record.steps)) {
    for (const step of record.steps) {
      collectSourcesFromObject(step, map);
    }
  }
}

function sendSse(
  res: express.Response,
  event: string,
  data: unknown
): void {
  if (res.writableEnded || res.destroyed) return;

  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function extractErrorMessage(
  err: unknown
): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const e = err as {
      status?: number;
      message?: string;
      code?: number;
    };

    const status =
      typeof e.status === 'number' ? e.status : 500;

    const rawMsg =
      typeof e.message === 'string'
        ? e.message
        : 'Server error';

    if (
      /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg) ||
      status === 401 ||
      status === 403
    ) {
      return {
        status,
        message:
          'Gemini API Key অথবা API Permission যাচাই করতে হবে।'
      };
    }

    if (
      /RESOURCE_EXHAUSTED|429|quota/i.test(rawMsg) ||
      status === 429
    ) {
      return {
        status: 429,
        message:
          'Gemini API-এর Request Limit শেষ হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করো।'
      };
    }

    return {
      status,
      message: rawMsg
    };
  }

  return {
    status: 500,
    message: 'উত্তর আনতে সমস্যা হচ্ছে। কিছুক্ষণ পরে আবার চেষ্টা করো।'
  };
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'nishi-ai',
      apiKeyConfigured: Boolean(ACTIVE_API_KEY)
    });
  });

  app.post('/api/chat', async (req, res) => {
    const body = req.body as {
      messages?: IncomingMessage[];
      mood?: NishiMood;
      useSearch?: boolean;
      deepThink?: boolean;
      userName?: string;
      memories?: string[];
    };

    const messages = Array.isArray(body?.messages)
      ? body.messages
      : [];

    if (messages.length === 0) {
      res.status(400).json({
        error: 'মেসেজ খালি রাখা যাবে না।'
      });
      return;
    }

    const mood: NishiMood =
      body.mood &&
      [
        'romantic',
        'playful',
        'caring',
        'honest',
        'coder'
      ].includes(body.mood)
        ? body.mood
        : 'caring';

    const useSearch = Boolean(body.useSearch);
    const deepThink = Boolean(body.deepThink);

    const userName =
      typeof body.userName === 'string'
        ? body.userName.slice(0, 40)
        : 'বন্ধু';

    const memories = Array.isArray(body.memories)
      ? body.memories
          .filter(
            (m): m is string =>
              typeof m === 'string' &&
              m.trim().length > 0
          )
          .slice(0, 20)
      : [];

    if (!ACTIVE_API_KEY || !ai) {
      res.status(503).json({
        error:
          'Gemini API Key সেট করা হয়নি। Render Environment-এ GEMINI_API_KEY যোগ করো।'
      });
      return;
    }

    const trimmed = messages.slice(-16);

    const inputSteps: Array<Record<string, unknown>> = [];

    for (let i = 0; i < trimmed.length; i++) {
      const msg = trimmed[i];
      const isLast = i === trimmed.length - 1;

      const safeText =
        typeof msg.text === 'string'
          ? msg.text
          : '';

      if (msg.role === 'user') {
        const content: Array<Record<string, unknown>> = [];

        if (
          isLast &&
          msg.image &&
          typeof msg.image.data === 'string' &&
          msg.image.mimeType
        ) {
          content.push({
            type: 'image',
            mime_type: msg.image.mimeType,
            data: msg.image.data
          });
        }

        if (
          safeText.trim().length > 0 ||
          content.length === 0
        ) {
          content.push({
            type: 'text',
            text:
              safeText.trim() ||
              'এই ছবিটি দেখে বুঝিয়ে বলো।'
          });
        }

        inputSteps.push({
          type: 'user_input',
          content
        });
      } else {
        inputSteps.push({
          type: 'model_output',
          content: [
            {
              type: 'text',
              text: safeText || '...'
            }
          ]
        });
      }
    }

    res.setHeader(
      'Content-Type',
      'text/event-stream; charset=utf-8'
    );

    res.setHeader(
      'Cache-Control',
      'no-cache, no-transform'
    );

    res.setHeader(
      'Connection',
      'keep-alive'
    );

    res.setHeader(
      'X-Accel-Buffering',
      'no'
    );

    res.flushHeaders?.();

    // Request body পড়া শেষ হওয়াকে disconnect মনে করবে না।
    // Client-এর response connection বন্ধ হলেই abort হবে।

    const abortController = new AbortController();

    res.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();

        console.warn(
          'Chat client disconnected before response completed.'
        );
      }
    });

    const systemInstruction = buildSystemInstruction(
      mood,
      userName,
      memories,
      useSearch
    );

    const sourcesMap = new Map<string, SourceItem>();

    try {
      console.log(
        'New chat request received:',
        new Date().toISOString()
      );

      const stream = await ai.interactions.create({
        model: 'gemini-helium',

        input:
          inputSteps as Parameters<
            typeof ai.interactions.create
          >[0]['input'],

        system_instruction: systemInstruction,

        tools: useSearch
          ? [{ type: 'google_search' }]
          : undefined,

        generation_config: {
          thinking_level: deepThink ? 'high' : 'low'
        },

        stream: true,
        store: false
      });

      for await (const event of stream) {
        if (abortController.signal.aborted) {
          break;
        }

        if (event.event_type === 'step.delta') {
          if (
            event.delta?.type === 'text' &&
            event.delta.text
          ) {
            sendSse(res, 'delta', {
              text: event.delta.text
            });
          }

          collectSourcesFromObject(
            event.delta,
            sourcesMap
          );
        } else if (event.event_type === 'step.stop') {
          collectSourcesFromObject(
            (event as unknown as Record<string, unknown>).step,
            sourcesMap
          );
        } else if (
          event.event_type === 'interaction.completed'
        ) {
          collectSourcesFromObject(
            event.interaction,
            sourcesMap
          );
        }
      }

      if (
        sourcesMap.size > 0 &&
        !abortController.signal.aborted
      ) {
        sendSse(res, 'sources', {
          sources: Array.from(
            sourcesMap.values()
          ).slice(0, 8)
        });
      }

      if (!abortController.signal.aborted) {
        sendSse(res, 'done', {});
      }

      if (!res.writableEnded) {
        res.end();
      }

      console.log('Chat request completed.');

    } catch (err) {
      if (abortController.signal.aborted) {
        if (!res.writableEnded) {
          res.end();
        }
        return;
      }

      console.error('Chat stream error:', err);

      const { message } = extractErrorMessage(err);

      sendSse(res, 'error', {
        message
      });

      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } =
      await import('vite');

    const vite = await createViteServer({
      server: {
        middlewareMode: true
      },
      appType: 'spa'
    });

    app.use(vite.middlewares);

  } else {
    const distDir = path.resolve(__dirname, 'dist');

    app.use(express.static(distDir));

    app.get('*', (_req, res) => {
      const indexFile = path.join(
        distDir,
        'index.html'
      );

      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send(
          'Build output not found. Run npm run build first.'
        );
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Nishi AI server running at http://0.0.0.0:${PORT}`
    );

    console.log(
      'Gemini API Key configured:',
      Boolean(ACTIVE_API_KEY)
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
