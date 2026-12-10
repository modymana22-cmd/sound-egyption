import {
  DeliveryStyleId,
  PauseDefinition,
  ParsedScriptToken,
  StyleOption,
  VoiceOption,
} from "../types/studio";

export const DEFAULT_SCRIPT = `تَخَيَّل تِدخُل مَكان ضُلمة خالِص... [وقفة قصيرة]
ومَعَ ذلِك تِشوفُه بِالوُضوح دِه!

مَفيش نور؟ [وقفة] مَفيش مُشكِلة...
الصورة طالْعة كإنّها في عِزّ الشَّمس!

[وقفة نَفَس]
ضُلمة تامّة... [وقفة] بَس عيونْها مِش بِتِغمَض.`;

export const PAUSE_DEFINITIONS: PauseDefinition[] = [
  {
    kind: "short",
    tag: "[وقفة قصيرة]",
    buttonLabelAr: "وقفة قصيرة",
    labelAr: "وقفة قصيرة",
    durationSec: 0.5,
  },
  {
    kind: "medium",
    tag: "[وقفة]",
    buttonLabelAr: "وقفة عادية",
    labelAr: "وقفة عادية",
    durationSec: 0.9,
  },
  {
    kind: "breath",
    tag: "[وقفة نَفَس]",
    buttonLabelAr: "وقفة نَفَس",
    labelAr: "وقفة نَفَس",
    durationSec: 1.1,
  },
  {
    kind: "long",
    tag: "[وقفة طويلة]",
    buttonLabelAr: "وقفة طويلة",
    labelAr: "وقفة طويلة",
    durationSec: 1.4,
  },
];

export const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: "Puck",
    nameAr: "باك (Puck)",
    genderAr: "رجالي",
    toneAr: "شبابي",
    quoteAr: "«حيوي وقريب من المستمع بعفوية مصرية»",
    bestForAr: "مناسب لـ: ريلز وتيك توك وسوشيال ميديا",
  },
  {
    id: "Charon",
    nameAr: "شارون (Charon)",
    genderAr: "رجالي",
    toneAr: "عميق",
    quoteAr: "«رخيم وهادئ بحضور سينمائي واثق»",
    bestForAr: "مناسب لـ: إعلانات التقنية والأمان الليلي",
  },
  {
    id: "Fenrir",
    nameAr: "فنرير (Fenrir)",
    genderAr: "رجالي",
    toneAr: "حازم",
    quoteAr: "«قوي ومؤثر بنبرة حاسمة وواضحة»",
    bestForAr: "مناسب لـ: التشويق والختام الدرامي",
  },
  {
    id: "Kore",
    nameAr: "كوري (Kore)",
    genderAr: "نسائي",
    toneAr: "واثق",
    quoteAr: "«صوت نقي ومتزن بوضوح إذاعي»",
    bestForAr: "مناسب لـ: العلامات العصرية والمنتجات الذكية",
  },
  {
    id: "Zephyr",
    nameAr: "زفير (Zephyr)",
    genderAr: "نسائي",
    toneAr: "ناعم",
    quoteAr: "«دافئ وسلس يبرز تفاصيل الإحساس»",
    bestForAr: "مناسب لـ: السرد الهادئ والإعلانات الفاخرة",
  },
];

export const STYLE_OPTIONS: StyleOption[] = [
  {
    id: "cinematic",
    nameAr: "إعلان سينمائي تشويقي",
    quoteAr: "«بداية هادئة غامضة، كشف مبهر، وختام واثق»",
    directionHintAr:
      "توجيه ناطق مصري أصيل لإعلان تشويقي بلهجة قاهرية، جيم مصرية، وقفات سينمائية، وختام حاد وواضح.",
  },
  {
    id: "narrator",
    nameAr: "راوي فخم ومتزن",
    quoteAr: "«نبرة رزينة عالية الوضوح مع وقفات محكمة»",
  },
  {
    id: "reels",
    nameAr: "ريلز عصري وجذاب",
    quoteAr: "«طاقة قريبة وحماسية تخطف الانتباه من أول ثانية»",
  },
  {
    id: "whisper",
    nameAr: "همس درامي غامض",
    quoteAr: "«قرب شديد من الميكروفون وتشويق ليلي خالص»",
  },
];

const TAG_MAP = new Map<string, PauseDefinition>(
  PAUSE_DEFINITIONS.map((def) => [def.tag, def])
);

export function sanitizeSpokenText(raw: string): string {
  return raw
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[()<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseScript(script: string): {
  tokens: ParsedScriptToken[];
  speechCount: number;
  explicitPauseCount: number;
  totalBasePauseSec: number;
  wordCount: number;
  estimatedReadSec: number;
} {
  const tokens: ParsedScriptToken[] = [];
  const pauseRegex = /(\[وقفة قصيرة\]|\[وقفة نَفَس\]|\[وقفة طويلة\]|\[وقفة\])/g;

  const rawParts = script.split(pauseRegex);
  let speechIndex = 0;
  let pauseIndex = 0;
  let explicitPauseCount = 0;
  let totalBasePauseSec = 0;
  let wordCount = 0;
  let pendingBreath = false;

  for (const part of rawParts) {
    if (!part) continue;

    const pauseDef = TAG_MAP.get(part);
    if (pauseDef) {
      pauseIndex += 1;
      explicitPauseCount += 1;
      totalBasePauseSec += pauseDef.durationSec;
      pendingBreath = pauseDef.kind === "breath";
      tokens.push({
        id: `pause-${pauseIndex}`,
        type: "pause",
        text: "",
        rawText: pauseDef.tag,
        pauseKind: pauseDef.kind,
        pauseLabel: pauseDef.labelAr,
        baseDurationSec: pauseDef.durationSec,
      });
      continue;
    }

    const paragraphs = part.split(/\n\s*\n+/);
    paragraphs.forEach((para, idx) => {
      const cleaned = sanitizeSpokenText(para);
      if (cleaned.length > 0) {
        speechIndex += 1;
        const words = cleaned.split(/\s+/).filter(Boolean).length;
        wordCount += words;
        tokens.push({
          id: `speech-${speechIndex}`,
          type: "speech",
          text: cleaned,
          rawText: para.trim(),
          hasLeadingBreath: pendingBreath,
        });
        pendingBreath = false;

        if (idx < paragraphs.length - 1) {
          const nextHasText = paragraphs
            .slice(idx + 1)
            .some((p) => sanitizeSpokenText(p).length > 0);
          if (nextHasText) {
            pauseIndex += 1;
            totalBasePauseSec += 0.35;
            tokens.push({
              id: `pause-${pauseIndex}`,
              type: "pause",
              text: "",
              rawText: "فاصل فقرة",
              pauseKind: "paragraph",
              pauseLabel: "انتقال فقرة",
              baseDurationSec: 0.35,
            });
          }
        }
      }
    });
  }

  // Average Egyptian commercial voiceover pace (~2.3 words/sec) + pauses
  const estimatedReadSec = wordCount / 2.3 + totalBasePauseSec;

  return {
    tokens,
    speechCount: speechIndex,
    explicitPauseCount,
    totalBasePauseSec,
    wordCount,
    estimatedReadSec,
  };
}

export function buildStylePreviewText(styleId: DeliveryStyleId, note: string): string {
  const styleLabel = STYLE_OPTIONS.find((s) => s.id === styleId)?.nameAr ?? styleId;
  const trimmed = note.trim();
  return trimmed
    ? `اللهجة المصرية العامية القاهرية · ${styleLabel} · ملاحظة: ${trimmed}`
    : `اللهجة المصرية العامية القاهرية · ${styleLabel}`;
}
