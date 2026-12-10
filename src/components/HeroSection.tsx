import { useState } from "react";
import { Download, Loader2, Mic, SlidersHorizontal } from "lucide-react";
import { MasteredTake } from "../types/studio";

interface HeroSectionProps {
  targetDurationSec: number;
  speechCount: number;
  pauseCount: number;
  activeTake: MasteredTake | null;
  isGenerating: boolean;
  onGenerate: () => void;
}

const HERO_IMAGE_PATH = "/src/assets/images/hero_studio_mic_1796910039716.jpg";

export function HeroSection({
  targetDurationSec,
  speechCount,
  pauseCount,
  activeTake,
  isGenerating,
  onGenerate,
}: HeroSectionProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section id="top" className="border-b border-white/10 bg-[#0A0B0D] py-12 lg:py-16">
      <div className="mx-auto max-w-[1280px] px-6">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
          {/* Text & Primary Controls */}
          <div className="flex flex-col justify-between gap-8 lg:col-span-7">
            <div className="space-y-5">
              <p className="text-sm font-medium text-[#E5A93B]">
                استوديو التعليق الصوتي الإعلاني باللهجة المصرية القاهرية
              </p>

              <h1
                className="font-display text-3xl font-bold leading-[1.22] text-[#F2EFEA] sm:text-4xl lg:text-[2.75rem]"
                style={{ textWrap: "balance" }}
              >
                تعليق صوتي إعلاني بالعامية القاهرية بوقفات محكمة وماستر جاهز للنشر
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-[#A4A7AE]">
                اكتب السكريبت، أدرج وقفات الصمت والتنفس عند موضع المؤشر دون نطق الأقواس أبداً، اختر الخامة الصوتية وأسلوب الإلقاء القاهري، ثم اضبط المدة النهائية وصدّر ملف MP3 و WAV مباشرة من المتصفح.
              </p>
            </div>

            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onGenerate}
                  disabled={isGenerating}
                  className="inline-flex min-h-[46px] items-center gap-2.5 rounded-lg bg-[#E5A93B] px-6 py-3 text-sm font-semibold text-[#0A0B0D] whitespace-nowrap shrink-0 transition-colors hover:bg-[#EEB955] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0B0D]"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>جاري تسجيل المقاطع...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" aria-hidden="true" />
                      <span>توليد المقطع الصوتي</span>
                    </>
                  )}
                </button>

                {activeTake ? (
                  <a
                    href={activeTake.mp3Url}
                    download={`sawt-${activeTake.voiceId.toLowerCase()}-${activeTake.masterSettings.mp3Bitrate}k.mp3`}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-[#E5A93B]/60 bg-[#121418] px-5 py-3 text-sm font-semibold text-[#E5A93B] whitespace-nowrap shrink-0 transition-colors hover:bg-[#E5A93B]/10"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>تحميل MP3</span>
                  </a>
                ) : (
                  <a
                    href="#script-editor"
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-white/15 bg-[#121418] px-5 py-3 text-sm font-medium text-[#F2EFEA] whitespace-nowrap shrink-0 transition-colors hover:border-[#E5A93B]/60 hover:text-[#E5A93B]"
                  >
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                    <span>تعديل النص والوقفات</span>
                  </a>
                )}
              </div>

              {/* 4-column specs strip */}
              <div className="grid grid-cols-2 gap-6 border-t border-white/10 pt-5 sm:grid-cols-4">
                <div>
                  <div className="text-xs text-[#8A8F99]">المدة المستهدفة</div>
                  <div className="mt-1 font-mono-tabular text-lg font-semibold text-[#F2EFEA]">
                    {targetDurationSec.toFixed(1)} ث
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#8A8F99]">الجمل المنطوقة</div>
                  <div className="mt-1 font-mono-tabular text-lg font-semibold text-[#F2EFEA]">
                    {speechCount} جمل
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#8A8F99]">الوقفات الدرامية</div>
                  <div className="mt-1 font-mono-tabular text-lg font-semibold text-[#F2EFEA]">
                    {pauseCount} وقفات
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#8A8F99]">صيغة التصدير</div>
                  <div className="mt-1 font-mono-tabular text-lg font-semibold text-[#E5A93B]">
                    MP3 · WAV
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Studio Microphone Visual */}
          <div className="lg:col-span-5">
            <div className="relative h-full min-h-[260px] overflow-hidden rounded-xl border border-white/10 bg-[#121418]">
              {!imgError ? (
                <img
                  src={HERO_IMAGE_PATH}
                  alt="ميكروفون إذاعي احترافي داخل غرفة تسجيل صوت معتمة بإضاءة كهرمانية"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#14171C] via-[#121418] to-[#0A0B0D] p-8 text-center">
                  <Mic className="h-10 w-10 text-[#E5A93B]" aria-hidden="true" />
                  <p className="text-sm font-medium text-[#A4A7AE]">غرفة التسجيل الصوتي — إضاءة استوديو كهرمانية</p>
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0B0D]/85 via-[#0A0B0D]/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-5 py-4 text-xs text-[#D5D2CC]">
                <span>غرفة الماستر · 44.1 kHz</span>
                <span className="font-mono-tabular text-[#E5A93B]">MP3 / WAV</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
