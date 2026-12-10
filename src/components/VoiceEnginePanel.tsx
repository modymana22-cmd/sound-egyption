import { AlertTriangle, Loader2, Mic, Sparkles, Zap } from "lucide-react";
import { STYLE_OPTIONS, VOICE_OPTIONS } from "../lib/scriptParser";
import { DeliveryStyleId, EngineMode, VoiceId } from "../types/studio";

interface VoiceEnginePanelProps {
  voiceId: VoiceId;
  onChangeVoice: (v: VoiceId) => void;
  styleId: DeliveryStyleId;
  onChangeStyle: (s: DeliveryStyleId) => void;
  note: string;
  onChangeNote: (n: string) => void;
  engine: EngineMode;
  onChangeEngine: (e: EngineMode) => void;
  isGenerating: boolean;
  errorMsg: string | null;
  fallbackNotice: string | null;
  onGenerate: () => void;
}

export function VoiceEnginePanel({
  voiceId,
  onChangeVoice,
  styleId,
  onChangeStyle,
  note,
  onChangeNote,
  engine,
  onChangeEngine,
  isGenerating,
  errorMsg,
  fallbackNotice,
  onGenerate,
}: VoiceEnginePanelProps) {
  return (
    <section
      id="voice-engine"
      className="rounded-xl border border-white/10 bg-[#121418] p-6"
    >
      <div className="border-b border-white/10 pb-4">
        <h2 className="font-display text-xl font-bold text-[#F2EFEA]">
          02. اختيار الصوت والأداء
        </h2>
        <p className="mt-1 text-sm text-[#A4A7AE]">
          اختر المُعلّق الصوتي وأسلوب الإلقاء القاهري ومحرك الأداء الصوتي.
        </p>
      </div>

      {/* أ) المُعلّق الصوتي - Radio Group with 5 voices */}
      <div className="mt-5">
        <div className="mb-3 text-sm font-semibold text-[#F2EFEA]">
          أ) المُعلّق الصوتي
        </div>
        <div
          role="radiogroup"
          aria-label="المُعلّق الصوتي"
          className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5"
        >
          {VOICE_OPTIONS.map((v) => {
            const active = voiceId === v.id;
            return (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChangeVoice(v.id)}
                className={`flex flex-col justify-between rounded-lg border p-3.5 text-right transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B] ${
                  active
                    ? "border-[#E5A93B] bg-[#E5A93B]/10"
                    : "border-white/10 bg-[#0A0B0D] hover:border-white/25"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#F2EFEA]">
                      {v.nameAr}
                    </span>
                    <span
                      className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-full border ${
                        active
                          ? "border-[#E5A93B] bg-[#E5A93B]"
                          : "border-white/30 bg-transparent"
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                  <div
                    className={`mt-1 text-xs font-medium ${
                      active ? "text-[#E5A93B]" : "text-[#8A8F99]"
                    }`}
                  >
                    {v.genderAr} {v.toneAr}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#D5D2CC]">
                    {v.quoteAr}
                  </p>
                </div>
                <p className="mt-2.5 border-t border-white/10 pt-2 text-[11px] leading-relaxed text-[#8A8F99]">
                  {v.bestForAr}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* ب) أسلوب الإلقاء */}
      <div className="mt-6">
        <div className="mb-3 text-sm font-semibold text-[#F2EFEA]">
          ب) أسلوب الإلقاء بالعامية المصرية القاهرية
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STYLE_OPTIONS.map((s) => {
            const active = styleId === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onChangeStyle(s.id)}
                className={`flex flex-col items-start justify-between rounded-lg border p-3.5 text-right transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B] ${
                  active
                    ? "border-[#E5A93B] bg-[#E5A93B]/10"
                    : "border-white/10 bg-[#0A0B0D] hover:border-white/25"
                }`}
              >
                <div>
                  <span
                    className={`text-sm font-semibold ${
                      active ? "text-[#E5A93B]" : "text-[#F2EFEA]"
                    }`}
                  >
                    {s.nameAr}
                  </span>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#D5D2CC]">
                    {s.quoteAr}
                  </p>
                </div>
                {s.directionHintAr && (
                  <p className="mt-2 border-t border-white/10 pt-2 text-[11px] leading-relaxed text-[#8A8F99]">
                    {s.directionHintAr}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ج) محرك الأداء الصوتي + د) ملاحظة إضافية للمُعلّق */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="text-sm font-semibold text-[#F2EFEA]">
            ج) محرك الأداء الصوتي
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onChangeEngine("expressive")}
              className={`flex items-start gap-2.5 rounded-lg border p-3 text-right transition-colors ${
                engine === "expressive"
                  ? "border-[#E5A93B] bg-[#E5A93B]/10"
                  : "border-white/10 bg-[#0A0B0D] hover:border-white/25"
              }`}
            >
              <Sparkles
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  engine === "expressive" ? "text-[#E5A93B]" : "text-[#8A8F99]"
                }`}
                aria-hidden="true"
              />
              <div>
                <div className="text-sm font-semibold text-[#F2EFEA]">
                  تعبيري سينمائي (الافتراضي)
                </div>
                <div className="mt-0.5 text-xs text-[#A4A7AE]">
                  يدعم وسوم التنفس الطبيعي عند [وقفة نَفَس] مع تحويل تلقائي عند 429 أو 404
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onChangeEngine("standard")}
              className={`flex items-start gap-2.5 rounded-lg border p-3 text-right transition-colors ${
                engine === "standard"
                  ? "border-[#E5A93B] bg-[#E5A93B]/10"
                  : "border-white/10 bg-[#0A0B0D] hover:border-white/25"
              }`}
            >
              <Zap
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  engine === "standard" ? "text-[#E5A93B]" : "text-[#8A8F99]"
                }`}
                aria-hidden="true"
              />
              <div>
                <div className="text-sm font-semibold text-[#F2EFEA]">
                  قياسي سريع
                </div>
                <div className="mt-0.5 text-xs text-[#A4A7AE]">
                  أداء سريع ومستقر لتفادي قيود الحصة اليومية
                </div>
              </div>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <label
            htmlFor="narrator-note"
            className="block text-sm font-semibold text-[#F2EFEA]"
          >
            د) ملاحظة إضافية للمُعلّق (اختياري)
          </label>
          <input
            id="narrator-note"
            type="text"
            dir="rtl"
            value={note}
            onChange={(e) => onChangeNote(e.target.value)}
            maxLength={250}
            placeholder="مثل: خفّض صوتك أكتر في الجملة الأخيرة..."
            className="mt-2.5 w-full rounded-lg border border-white/10 bg-[#0A0B0D] px-4 py-3 text-sm text-[#F2EFEA] placeholder:text-[#6B7280] focus:border-[#E5A93B] focus:outline-none"
          />
        </div>
      </div>

      {/* Inline feedback (fallback notice / error) & Generate Action */}
      {fallbackNotice && (
        <div
          role="status"
          className="mt-5 flex items-center gap-2.5 rounded-lg border border-[#E5A93B]/40 bg-[#E5A93B]/10 px-4 py-3 text-sm text-[#F5CA76]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#E5A93B]" aria-hidden="true" />
          <span>{fallbackNotice}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-5 flex items-center gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
        <p className="text-xs text-[#8A8F99]">
          يتم التوليد الصوتي عبر الخادم ثم ضبط الماستر والوقفات وإعادة الترميز محلياً في المتصفح.
        </p>

        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating}
          className="inline-flex min-h-[44px] items-center gap-2.5 rounded-lg bg-[#E5A93B] px-6 py-2.5 text-sm font-semibold text-[#0A0B0D] whitespace-nowrap shrink-0 transition-colors hover:bg-[#EEB955] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B]"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>جاري التوليد والمعالجة...</span>
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>توليد المقطع الصوتي</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
