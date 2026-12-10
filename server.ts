import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// Dedicated TTS client with v1beta (required for speechMetadata & speechConfig)
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ALLOWED_VOICES = new Set(["Puck", "Charon", "Fenrir", "Kore", "Zephyr"]);

const STYLE_INSTRUCTIONS: Record<string, string> = {
  cinematic:
    "Authentic native Egyptian Cairo Arabic (العامية المصرية القاهرية) commercial voiceover with authentic hard Egyptian Jeem (جيم مصرية). Quiet mysterious opening, dazzling reveal, cinematic pauses, and a sharp confident ending. بداية هادئة غامضة، كشف مبهر، وختام حاد وواضح.",
  narrator:
    "Authentic native Egyptian Cairo Arabic (العامية المصرية القاهرية) luxury brand narrator with authentic hard Egyptian Jeem. Poised, authoritative, high-clarity tone with disciplined pauses. نبرة رزينة عالية الوضوح مع وقفات محكمة.",
  reels:
    "Authentic native Egyptian Cairo Arabic (العامية المصرية القاهرية) modern social Reels voiceover with authentic hard Egyptian Jeem. Close, energetic, enthusiastic Cairo delivery that hooks attention from the first second. طاقة قريبة وحماسية تخطف الانتباه من أول ثانية.",
  whisper:
    "Authentic native Egyptian Cairo Arabic (العامية المصرية القاهرية) intimate dramatic whisper with authentic hard Egyptian Jeem. Very close to the microphone, pure nocturnal suspense, soft controlled breathy delivery. قرب شديد من الميكروفون وتشويق ليلي خالص.",
};

interface SegmentInput {
  id: string;
  text: string;
  hasLeadingBreath?: boolean;
}

interface CachedAudio {
  wavBase64: string;
  modelUsed: string;
  rawDurationSec: number;
}

const segmentCache = new Map<string, CachedAudio>();
const MAX_CACHE_SIZE = 120;

function setCache(key: string, value: CachedAudio) {
  if (segmentCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = segmentCache.keys().next().value;
    if (oldestKey) segmentCache.delete(oldestKey);
  }
  segmentCache.set(key, value);
}

function stripAllBracketTags(input: string): string {
  // Never allow bracketed pause markers or angle-bracket tags from user text to reach TTS
  return input
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[()<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function computeWavDurationSec(wavBase64: string): number {
  const buf = Buffer.from(wavBase64, "base64");
  if (buf.length < 44) return 0;

  let offset = 12;
  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let dataSize = 0;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString("ascii", offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === "fmt " && offset + 24 <= buf.length) {
      numChannels = buf.readUInt16LE(offset + 10);
      sampleRate = buf.readUInt32LE(offset + 12);
      bitsPerSample = buf.readUInt16LE(offset + 22);
    } else if (chunkId === "data") {
      dataSize = Math.min(chunkSize, buf.length - (offset + 8));
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  const bytesPerSec = sampleRate * numChannels * Math.max(1, bitsPerSample / 8);
  return bytesPerSec > 0 ? dataSize / bytesPerSec : 0;
}

function isQuotaOrNotFoundError(err: unknown): {
  is429: boolean;
  is404: boolean;
  isAuth: boolean;
  message: string;
} {
  const anyErr = err as {
    status?: number;
    code?: number;
    message?: string;
    error?: { code?: number; message?: string; status?: string };
  };
  const status = anyErr?.status ?? anyErr?.code ?? anyErr?.error?.code;
  const msg = String(anyErr?.message ?? anyErr?.error?.message ?? err ?? "");
  const lower = msg.toLowerCase();

  const is429 =
    status === 429 ||
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota");
  const is404 =
    status === 404 ||
    lower.includes("404") ||
    lower.includes("not_found") ||
    lower.includes("not found");
  const isAuth =
    status === 401 ||
    status === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("permission_denied") ||
    lower.includes("api key not valid");

  return { is429, is404, isAuth, message: msg };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function synthesizeSegment(
  cleanText: string,
  hasLeadingBreath: boolean,
  voiceName: string,
  styleInstruction: string,
  modelName: string
): Promise<{ wavBase64: string; rawDurationSec: number }> {
  // Only gemini-3.8-flash-tts supports <breath> vocal burst tag cleanly
  const textPayload =
    modelName === "gemini-3.8-flash-tts" && hasLeadingBreath
      ? `<breath> ${cleanText}`
      : cleanText;

  const response = await ttsAi.models.generateContent({
    model: modelName,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: textPayload,
            speechMetadata: {
              style: styleInstruction,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio =
    response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error("لم يتم استلام بيانات صوتية من محرك النطق.");
  }

  return {
    wavBase64: base64Audio,
    rawDurationSec: computeWavDurationSec(base64Audio),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/tts", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error:
            "مفتاح GEMINI_API_KEY غير مهيأ على الخادم. يُرجى إضافته من إعدادات البيئة (Settings > Secrets).",
        });
        return;
      }

      const body = req.body as {
        segments?: SegmentInput[];
        voice?: string;
        styleId?: string;
        note?: string;
        engine?: "standard" | "expressive";
      };

      const rawSegments = Array.isArray(body.segments) ? body.segments : [];
      const voice =
        typeof body.voice === "string" && ALLOWED_VOICES.has(body.voice)
          ? body.voice
          : "Puck";
      const styleId =
        typeof body.styleId === "string" && STYLE_INSTRUCTIONS[body.styleId]
          ? body.styleId
          : "cinematic";
      const note =
        typeof body.note === "string" ? body.note.trim().slice(0, 300) : "";
      const requestedEngine =
        body.engine === "standard" ? "standard" : "expressive";

      const sanitizedSegments = rawSegments
        .map((seg) => ({
          id: String(seg.id ?? ""),
          text: stripAllBracketTags(String(seg.text ?? "")),
          hasLeadingBreath: Boolean(seg.hasLeadingBreath),
        }))
        .filter((seg) => seg.id && seg.text.length > 0);

      if (sanitizedSegments.length === 0) {
        res.status(400).json({
          error: "لا يوجد نص صالح للتوليد الصوتي بعد معالجة الوقفات.",
        });
        return;
      }

      if (sanitizedSegments.length > 30) {
        res.status(400).json({
          error:
            "عدد المقاطع النصية كبير جداً في طلب واحد (الحد الأقصى 30 مقطعاً).",
        });
        return;
      }

      const baseStyle = STYLE_INSTRUCTIONS[styleId];
      const styleInstruction = note
        ? `${baseStyle} Additional narrator direction: ${note}`
        : baseStyle;

      let activeEngine: "standard" | "expressive" = requestedEngine;
      let activeModel =
        requestedEngine === "expressive"
          ? "gemini-3.8-flash-tts"
          : "gemini-3.8-flash-lite-tts";
      let fallbackUsed = false;
      let fallbackReason: string | null = null;

      const results: Array<{
        id: string;
        wavBase64: string;
        modelUsed: string;
        rawDurationSec: number;
      }> = [];

      let totalRawDurationSec = 0;

      for (const seg of sanitizedSegments) {
        const cacheKey = `${activeModel}|${voice}|${styleInstruction}|${seg.hasLeadingBreath ? "B" : "N"}|${seg.text}`;
        const cached = segmentCache.get(cacheKey);
        if (cached) {
          results.push({
            id: seg.id,
            wavBase64: cached.wavBase64,
            modelUsed: cached.modelUsed,
            rawDurationSec: cached.rawDurationSec,
          });
          totalRawDurationSec += cached.rawDurationSec;
          continue;
        }

        let synth: { wavBase64: string; rawDurationSec: number } | null = null;
        let usedModel = activeModel;

        try {
          synth = await synthesizeSegment(
            seg.text,
            seg.hasLeadingBreath,
            voice,
            styleInstruction,
            activeModel
          );
        } catch (err) {
          const info = isQuotaOrNotFoundError(err);

          if (info.isAuth) {
            res.status(403).json({
              error:
                "تعذّر التحقق من صلاحية مفتاح API. يُرجى مراجعة المفتاح في Settings > Secrets.",
            });
            return;
          }

          if ((info.is429 || info.is404) && activeEngine === "expressive") {
            activeEngine = "standard";
            activeModel = "gemini-3.8-flash-lite-tts";
            usedModel = activeModel;
            fallbackUsed = true;
            fallbackReason = info.is429
              ? "تم التحويل تلقائياً من «تعبيري سينمائي» إلى «قياسي سريع» بسبب حد الحصة (429)."
              : "تم التحويل تلقائياً من «تعبيري سينمائي» إلى «قياسي سريع» لأن النموذج غير متاح (404).";

            const fbKey = `${activeModel}|${voice}|${styleInstruction}|N|${seg.text}`;
            const fbCached = segmentCache.get(fbKey);
            if (fbCached) {
              synth = {
                wavBase64: fbCached.wavBase64,
                rawDurationSec: fbCached.rawDurationSec,
              };
            } else {
              try {
                synth = await synthesizeSegment(
                  seg.text,
                  false,
                  voice,
                  styleInstruction,
                  activeModel
                );
              } catch (fbErr) {
                const fbInfo = isQuotaOrNotFoundError(fbErr);
                if (fbInfo.is429) {
                  await sleep(1200);
                  synth = await synthesizeSegment(
                    seg.text,
                    false,
                    voice,
                    styleInstruction,
                    activeModel
                  );
                } else {
                  throw fbErr;
                }
              }
            }
          } else if (info.is429) {
            await sleep(1200);
            synth = await synthesizeSegment(
              seg.text,
              seg.hasLeadingBreath,
              voice,
              styleInstruction,
              activeModel
            );
          } else {
            throw err;
          }
        }

        const storedKey = `${usedModel}|${voice}|${styleInstruction}|${
          usedModel === "gemini-3.8-flash-tts" && seg.hasLeadingBreath ? "B" : "N"
        }|${seg.text}`;
        setCache(storedKey, {
          wavBase64: synth.wavBase64,
          modelUsed: usedModel,
          rawDurationSec: synth.rawDurationSec,
        });

        totalRawDurationSec += synth.rawDurationSec;
        results.push({
          id: seg.id,
          wavBase64: synth.wavBase64,
          modelUsed: usedModel,
          rawDurationSec: synth.rawDurationSec,
        });
      }

      res.json({
        segments: results,
        requestedEngine,
        actualEngine: activeEngine,
        modelUsed: activeModel,
        rawDurationSec: Number(totalRawDurationSec.toFixed(3)),
        fallbackUsed,
        fallbackReason,
        styleInstruction,
      });
    } catch (err) {
      const info = isQuotaOrNotFoundError(err);
      console.error("TTS API error:", info.message);
      if (info.is429) {
        res.status(429).json({
          error:
            "تم تجاوز حد الطلبات المؤقت (429). انتظر ثوانٍ قليلة ثم أعد المحاولة، أو استخدم مفتاحاً مدفوعاً في Settings > Secrets.",
        });
        return;
      }
      if (info.isAuth) {
        res.status(403).json({
          error:
            "مفتاح API غير صالح أو يفتقد الصلاحية المطلوبة. راجع Settings > Secrets.",
        });
        return;
      }
      res.status(500).json({
        error: "حدث خطأ أثناء توليد الصوت. تأكد من النص وحاول مرة أخرى.",
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Sawt Studio server listening on http://localhost:${PORT}`);
  });
}

startServer();
