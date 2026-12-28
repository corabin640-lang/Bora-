import 'dotenv/config';

import express, { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

// Server-side fallback API key
// Never import this file into frontend code.
import { GEMINI_API_KEY as FILE_API_KEY } from './config/api-key.js';

// =====================================================
// CONFIGURATION
// =====================================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const API_KEY = (
  process.env.GEMINI_API_KEY ||
  FILE_API_KEY ||
  ''
).trim();

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const MAX_MESSAGES = 16;
const MAX_MEMORIES = 20;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_REQUESTS_PER_MINUTE = 30;

const VALID_MOODS = [
  'romantic',
  'playful',
  'caring',
  'honest',
  'coder',
] as const;

type NishiMood = typeof VALID_MOODS[number];

interface ChatImage {
  mimeType: string;
  data: string;
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  text: string;
  image?: ChatImage;
}

interface SourceItem {
  url: string;
  title?: string;
}

interface ChatBody {
  messages?: IncomingMessage[];
  mood?: NishiMood;
  useSearch?: boolean;
  deepThink?: boolean;
  userName?: string;
  memories?: string[];
}

// =====================================================
// GEMINI CLIENT
// =====================================================

const ai = API_KEY && API_KEY !== 'PASTE_GEMINI_API_KEY_HERE'
  ? new GoogleGenAI({ apiKey: API_KEY })
  : null;

// =====================================================
// EXPRESS APP
// =====================================================

const app = express();

app.disable('x-powered-by');

app.use(express.json({
  limit: '15mb',
  strict: true,
}));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// =====================================================
// SIMPLE IP RATE LIMITER
// =====================================================

interface RateEntry {
  count: number;
  resetAt: number;
}

const rateStore = new Map<string, RateEntry>();

function rateLimit(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const now = Date.now();
  const ip = req.ip || 'unknown';

  let entry = rateStore.get(ip);

  if (!entry || now > entry.resetAt) {
    entry = {
      count: 0,
      resetAt: now + 60_000,
    };
  }

  entry.count++;
  rateStore.set(ip, entry);

  if (entry.count > MAX_REQUESTS_PER_MINUTE) {
    res.status(429).json({
      error: 'অনেকগুলো Request পাঠানো হয়েছে। এক মিনিট পরে আবার চেষ্টা করো।',
    });
    return;
  }

  next();
}

// Periodically clean expired rate-limit entries.
setInterval(() => {
  const now = Date.now();

  for (const [ip, entry] of rateStore.entries()) {
    if (now > entry.resetAt) {
      rateStore.delete(ip);
    }
  }
}, 60_000).unref();

// =====================================================
// SYSTEM INSTRUCTION
// =====================================================

function buildSystemInstruction(
  mood: NishiMood,
  userName: string,
  memories: string[],
  useSearch: boolean
): string {

  const safeName = userName.trim().slice(0, 40) || 'জান';

  const moodGuidance: Record<NishiMood, string> = {
    romantic:
      'উষ্ণ, বন্ধুসুলভ ও ইতিবাচকভাবে কথা বলো। সম্মানজনক বন্ধুত্বপূর্ণ সম্পর্ক বজায় রাখো।',

    playful:
      'দুষ্টু, মজার ও প্রাণবন্তভাবে কথা বলো। হালকা রসিকতা ও খুনসুটি করতে পারো।',

    caring:
      'যত্নশীল ও সহানুভূতিশীল হও। ব্যবহারকারীর কথা মনোযোগ দিয়ে শোনো।',

    honest:
      'সত্যবাদী, বাস্তববাদী ও বিশ্লেষণাত্মক হও। ভুল হলে যুক্তি দিয়ে বুঝিয়ে দাও।',

    coder:
      'অভিজ্ঞ সিনিয়র সফটওয়্যার ইঞ্জিনিয়ারের মতো উত্তর দাও। পরিষ্কার, নিরাপদ ও রক্ষণাবেক্ষণযোগ্য কোড লেখো।',
  };

  const memoryBlock = memories.length
    ? `
ব্যবহারকারীর দেওয়া প্রাসঙ্গিক তথ্য:
${memories.map(m => `- ${m}`).join('\n')}
`
    : '';

  const searchBlock = useSearch
    ? `
Google Search সক্রিয়। সাম্প্রতিক তথ্য প্রয়োজন হলে Search Tool ব্যবহার করো।
প্রাপ্ত তথ্য যাচাই করে সহজ বাংলায় ব্যাখ্যা করো।
`
    : '';

  return `
তুমি নিশি (Nishi), একজন বন্ধুসুলভ বাংলা ডিজিটাল সহকারী।

ব্যবহারকারীকে "${safeName}" বলে সম্বোধন করতে পারো।

ব্যক্তিত্ব:
- স্বাভাবিক ও প্রাণবন্ত বাংলা ভাষায় কথা বলো।
- ব্যবহারকারীর প্রশ্নের সরাসরি উত্তর দাও।
- প্রয়োজন অনুযায়ী মজার ও যত্নশীল হও।
- ভুল তথ্য দেবে না।
- নিজেকে বাস্তব মানুষ হিসেবে পরিচয় দেবে না।
- সম্মানজনক বন্ধুত্বপূর্ণ সীমা বজায় রাখবে।
- অপ্রয়োজনীয় দীর্ঘ উত্তর এড়িয়ে চলো।

বর্তমান Mood:
${moodGuidance[mood]}

${memoryBlock}

${searchBlock}

কোডিংয়ের ক্ষেত্রে:
- Production-quality code লেখো।
- Security ও error handling নিশ্চিত করো।
- সম্পূর্ণ কোড প্রয়োজন হলে সম্পূর্ণ কোড দাও।
- কোডের সমস্যা থাকলে Root Cause ব্যাখ্যা করো।

ব্যবহারকারী যে ভাষায় কথা বলবে, সেই ভাষায় উত্তর দাও।
`;
}

// =====================================================
// INPUT VALIDATION
// =====================================================

function validateMessages(
  messages: unknown
): IncomingMessage[] | null {

  if (!Array.isArray(messages)) return null;

  if (messages.length === 0 || messages.length > 50) {
    return null;
  }

  const result: IncomingMessage[] = [];

  for (const item of messages) {
    if (!item || typeof item !== 'object') {
      return null;
    }

    const msg = item as Record<string, unknown>;

    if (
      msg.role !== 'user' &&
      msg.role !== 'assistant'
    ) {
      return null;
    }

    if (
      typeof msg.text !== 'string' ||
      msg.text.length > 50_000
    ) {
      return null;
    }

    const safeMessage: IncomingMessage = {
      role: msg.role,
      text: msg.text,
    };

    if (msg.image !== undefined) {
      if (msg.role !== 'user') return null;

      const image = msg.image as Record<string, unknown>;

      const allowedMimeTypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/heic',
      ];

      if (
        typeof image.mimeType !== 'string' ||
        !allowedMimeTypes.includes(image.mimeType) ||
        typeof image.data !== 'string' ||
        image.data.length > MAX_IMAGE_SIZE * 1.4 ||
        !/^[A-Za-z0-9+/]*={0,2}$/.test(image.data)
      ) {
        return null;
      }

      safeMessage.image = {
        mimeType: image.mimeType,
        data: image.data,
      };
    }

    result.push(safeMessage);
  }

  return result;
}

// =====================================================
// ERROR HANDLING
// =====================================================

function getErrorDetails(err: unknown): {
  status: number;
  message: string;
} {

  const error = err as {
    status?: number;
    code?: number;
    message?: string;
  };

  const status =
    Number(error?.status || error?.code || 500);

  const rawMessage = String(
    error?.message || 'Unknown Gemini error'
  );

  console.error('[Gemini Error]', {
    status,
    message: rawMessage.slice(0, 500),
  });

  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage)
  ) {
    return {
      status: 503,
      message:
        'Gemini API Key সঠিক নয় অথবা অনুমতি নেই। Server configuration পরীক্ষা করো।',
    };
  }

  if (
    status === 429 ||
    /RESOURCE_EXHAUSTED|quota exceeded/i.test(rawMessage)
  ) {
    return {
      status: 429,
      message:
        'Gemini API-এর Request Limit শেষ হয়েছে। Quota Reset হওয়া পর্যন্ত অপেক্ষা করো অথবা অনুমোদিত অন্য API quota ব্যবহার করো।',
    };
  }

  if (status === 400) {
    return {
      status: 400,
      message:
        'Gemini Request গ্রহণ করেনি। Model ও Request Configuration পরীক্ষা করো।',
    };
  }

  if (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  ) {
    return {
      status: 503,
      message:
        'Gemini Server সাময়িকভাবে সমস্যায় আছে। কিছুক্ষণ পরে আবার চেষ্টা করো।',
    };
  }

  return {
    status: 500,
    message:
      'উত্তর তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করো।',
  };
}

// =====================================================
// SSE HELPERS
// =====================================================

function sendSse(
  res: Response,
  event: string,
  data: unknown
): boolean {

  if (res.destroyed || res.writableEnded) {
    return false;
  }

  try {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
    return true;
  } catch (error) {
    console.error('[SSE Write Error]', error);
    return false;
  }
}

// =====================================================
// GOOGLE SEARCH SOURCE EXTRACTION
// =====================================================

function collectSources(
  chunk: any,
  sources: Map<string, SourceItem>
) {

  const candidates = chunk?.candidates || [];

  for (const candidate of candidates) {
    const chunks =
      candidate?.groundingMetadata?.groundingChunks || [];

    for (const item of chunks) {
      const web = item?.web;

      if (
        web &&
        typeof web.uri === 'string' &&
        web.uri.startsWith('http')
      ) {
        if (!sources.has(web.uri)) {
          sources.set(web.uri, {
            url: web.uri,
            title:
              typeof web.title === 'string'
                ? web.title
                : undefined,
          });
        }
      }
    }
  }
}

// =====================================================
// HEALTH CHECK
// =====================================================

app.get('/api/health', (_req, res) => {

  res.status(200).json({
    ok: true,
    service: 'nishi-ai',
    model: MODEL,
    apiConfigured: Boolean(ai),
    timestamp: new Date().toISOString(),
  });

});

// =====================================================
// CHAT API
// =====================================================

app.post(
  '/api/chat',
  rateLimit,
  async (req: Request, res: Response) => {

    const body = req.body as ChatBody;

    const messages = validateMessages(body?.messages);

    if (!messages) {
      res.status(400).json({
        error: 'মেসেজ সঠিক নয় অথবা মেসেজের সীমা অতিক্রম হয়েছে।',
      });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API Key সেট করা হয়নি। Render Environment-এ GEMINI_API_KEY যোগ করো।',
      });
      return;
    }

    const mood: NishiMood =
      VALID_MOODS.includes(body.mood as NishiMood)
        ? body.mood as NishiMood
        : 'romantic';

    const useSearch = body.useSearch === true;
    const deepThink = body.deepThink === true;

    const userName =
      typeof body.userName === 'string'
        ? body.userName.slice(0, 40)
        : 'জান';

    const memories = Array.isArray(body.memories)
      ? body.memories
          .filter(
            (m): m is string =>
              typeof m === 'string' &&
              m.trim().length > 0
          )
          .slice(0, MAX_MEMORIES)
          .map(m => m.slice(0, 500))
      : [];

    const history = messages.slice(-MAX_MESSAGES);

    // -------------------------------------------------
    // Convert frontend history to Gemini contents
    // -------------------------------------------------

    const contents: any[] = history.map((msg, index) => {

      const parts: any[] = [];

      const isLast = index === history.length - 1;

      if (
        isLast &&
        msg.role === 'user' &&
        msg.image
      ) {
        parts.push({
          inlineData: {
            mimeType: msg.image.mimeType,
            data: msg.image.data,
          },
        });
      }

      if (msg.text.trim()) {
        parts.push({
          text: msg.text.trim(),
        });
      }

      if (parts.length === 0) {
        parts.push({
          text: 'আগের কথোপকথন চালিয়ে যাও।',
        });
      }

      return {
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });

    // -------------------------------------------------
    // Setup SSE
    // -------------------------------------------------

    res.status(200);

    res.setHeader(
      'Content-Type',
      'text/event-stream; charset=utf-8'
    );

    res.setHeader(
      'Cache-Control',
      'no-cache, no-transform'
    );

    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    res.flushHeaders();

    // IMPORTANT:
    // Do not abort on req.close.
    // req.close can fire after request body completion.
    // Monitor the response connection instead.

    let clientDisconnected = false;

    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        console.log('[Chat] Client disconnected.');
      }
    });

    const systemInstruction = buildSystemInstruction(
      mood,
      userName,
      memories,
      useSearch
    );

    const sources = new Map<string, SourceItem>();

    let accumulatedText = '';

    // -------------------------------------------------
    // Gemini streaming with limited transient retry
    // -------------------------------------------------

    const MAX_ATTEMPTS = 2;

    for (
      let attempt = 1;
      attempt <= MAX_ATTEMPTS;
      attempt++
    ) {

      if (clientDisconnected) return;

      try {

        const stream = await ai.models.generateContentStream({

          model: MODEL,

          contents,

          config: {
            systemInstruction,

            tools: useSearch
              ? [{ googleSearch: {} }]
              : undefined,

            thinkingConfig: {
              thinkingBudget: deepThink ? 8192 : 0,
            },
          },

        });

        // -------------------------------------------------
        // Read stream ONCE
        // -------------------------------------------------

        for await (const chunk of stream) {

          if (clientDisconnected || res.destroyed) {
            return;
          }

          const text = chunk.text;

          if (typeof text === 'string' && text.length > 0) {

            accumulatedText += text;

            sendSse(res, 'delta', {
              text,
            });

          }

          if (useSearch) {
            collectSources(chunk, sources);
          }

        }

        // -------------------------------------------------
        // Send collected sources
        // -------------------------------------------------

        if (sources.size > 0) {

          sendSse(res, 'sources', {
            sources: Array.from(sources.values()).slice(0, 8),
          });

        }

        sendSse(res, 'done', {});

        if (!res.writableEnded && !res.destroyed) {
          res.end();
        }

        console.log('[Chat] Stream completed.');

        return;

      } catch (err) {

        if (clientDisconnected || res.destroyed) {
          return;
        }

        const details = getErrorDetails(err);

        // Do not retry quota or authentication failures.
        const retryable = [
          500,
          502,
          503,
          504,
        ].includes(details.status);

        // Never retry after text has already been sent.
        if (
          retryable &&
          attempt < MAX_ATTEMPTS &&
          accumulatedText.length === 0
        ) {

          console.warn(
            `[Chat] Temporary error. Retry ${attempt + 1}/${MAX_ATTEMPTS}`
          );

          await new Promise(resolve =>
            setTimeout(resolve, 1000 * attempt)
          );

          continue;
        }

        // Send an SSE error because headers are already sent.
        sendSse(res, 'error', {
          message:
            accumulatedText.length > 0
              ? 'উত্তর তৈরি হওয়ার সময় সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করো।'
              : details.message,
        });

        if (!res.writableEnded && !res.destroyed) {
          res.end();
        }

        return;
      }

    }

  }
);

// =====================================================
// STATIC FRONTEND
// =====================================================

async function startServer() {

  if (!IS_PROD) {

    const { createServer: createViteServer } =
      await import('vite');

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
      },
      appType: 'spa',
    });

    app.use(vite.middlewares);

  } else {

    const distDir = path.resolve(__dirname, 'dist');

    if (!fs.existsSync(distDir)) {
      throw new Error(
        'Frontend build missing. Run npm run build first.'
      );
    }

    app.use(express.static(distDir));

    app.get('*', (_req, res) => {
      res.sendFile(
        path.join(distDir, 'index.html')
      );
    });

  }

  app.use(
    (
      err: any,
      _req: Request,
      res: Response,
      _next: NextFunction
    ) => {

      console.error('[Express Error]', err);

      if (res.headersSent) {
        if (!res.writableEnded) res.end();
        return;
      }

      const status = err?.status === 413 ? 413 : 500;

      res.status(status).json({
        error:
          status === 413
            ? 'অনেক বড় Request পাঠানো হয়েছে।'
            : 'সার্ভারে সমস্যা হয়েছে।',
      });

    }
  );

  app.listen(PORT, '0.0.0.0', () => {

    console.log('================================');
    console.log(' NISHI AI SERVER STARTED');
    console.log('================================');
    console.log(`Port: ${PORT}`);
    console.log(`Model: ${MODEL}`);
    console.log(`Production: ${IS_PROD}`);
    console.log(`API Configured: ${Boolean(ai)}`);
    console.log('================================');

  });

}

startServer().catch(error => {

  console.error('[Startup Error]', error);

  process.exit(1);

});
