import { Check, Download, Mic, Trash2 } from "lucide-react";
import { MasteredTake } from "../types/studio";

interface TakesHistoryProps {
  takes: MasteredTake[];
  activeTakeId: string | null;
  onSelectTake: (id: string) => void;
  onDeleteTake: (id: string) => void;
  onGenerateFirst: () => void;
  isGenerating: boolean;
}

export function TakesHistory({
  takes,
  activeTakeId,
  onSelectTake,
  onDeleteTake,
  onGenerateFirst,
  isGenerating,
}: TakesHistoryProps) {
  return (
    <section
      id="takes-history"
      className="rounded-xl border border-white/10 bg-[#121418] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#F2EFEA]">
            03. سجل التسجيلات والمقارنة
          </h2>
          <p className="mt-1 text-sm text-[#A4A7AE]">
            جميع التسجيلات المُولّدة في الجلسة للتبديل بينها، الاستماع، المقارنة، تحميل MP3 لكل نسخة، أو حذفها.
          </p>
        </div>

        <span className="font-mono-tabular text-xs text-[#8A8F99]">
          {takes.length} {takes.length === 1 ? "نسخة" : "نسخ"} في الجلسة
        </span>
      </div>

      {takes.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-white/15 bg-[#0A0B0D] px-6 py-10 text-center">
          <Mic className="h-8 w-8 text-[#8A8F99]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[#F2EFEA]">
            لا توجد تسجيلات محفوظة في هذه الجلسة بعد
          </p>
          <p className="mt-1 max-w-md text-xs text-[#8A8F99]">
            بعد توليد أول مقطع صوتي، يمكنك تجربة أصوات وأساليب مختلفة والمقارنة بينها هنا بضغطة واحدة.
          </p>
          <button
            type="button"
            onClick={onGenerateFirst}
            disabled={isGenerating}
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E5A93B] px-4 py-2 text-xs font-semibold text-[#0A0B0D] transition-colors hover:bg-[#EEB955] disabled:opacity-60"
          >
            <Mic className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isGenerating ? "جاري التوليد..." : "توليد أول نسخة"}</span>
          </button>
        </div>
      ) : (
        <div className="mt-5 divide-y divide-white/10 rounded-lg border border-white/10 bg-[#0A0B0D]">
          {takes.map((take, idx) => {
            const isActive = take.id === activeTakeId;
            return (
              <div
                key={take.id}
                className={`flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 transition-colors ${
                  isActive ? "bg-[#E5A93B]/8" : "hover:bg-white/[0.02]"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-mono-tabular text-xs text-[#8A8F99]">
                      #{takes.length - idx}
                    </span>
                    <span className="font-display font-semibold text-[#F2EFEA]">
                      {take.voiceNameAr}
                    </span>
                    <span className="text-[#8A8F99]" aria-hidden="true">·</span>
                    <span className="text-[#D5D2CC]">{take.styleNameAr}</span>
                    <span className="text-[#8A8F99]" aria-hidden="true">·</span>
                    <span className="font-mono-tabular text-xs text-[#E5A93B]">
                      {take.actualDurationSec.toFixed(1)} ث
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#8A8F99]">
                    <span>
                      {take.actualEngine === "expressive" ? "تعبيري سينمائي" : "قياسي سريع"}
                      {take.fallbackUsed ? " (تحويل تلقائي)" : ""}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{take.modelUsed}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      MP3 {take.masterSettings.mp3Bitrate}k
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{take.createdAt}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectTake(take.id)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                      isActive
                        ? "border-[#E5A93B] bg-[#E5A93B] text-[#0A0B0D]"
                        : "border-white/15 bg-[#121418] text-[#F2EFEA] hover:border-[#E5A93B]/60 hover:text-[#E5A93B]"
                    }`}
                  >
                    {isActive && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>{isActive ? "مفعّلة الآن" : "تفعيل واستماع"}</span>
                  </button>

                  <a
                    href={take.mp3Url}
                    download={`sawt-${take.voiceId.toLowerCase()}-${take.id.slice(-4)}.mp3`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-white/10 bg-[#121418] px-3 py-1.5 font-mono-tabular text-xs text-[#D5D2CC] hover:border-white/25 hover:text-[#F2EFEA]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>MP3</span>
                  </a>

                  <a
                    href={take.wavUrl}
                    download={`sawt-${take.voiceId.toLowerCase()}-${take.id.slice(-4)}.wav`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-white/10 bg-[#121418] px-3 py-1.5 font-mono-tabular text-xs text-[#D5D2CC] hover:border-white/25 hover:text-[#F2EFEA]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>WAV</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => onDeleteTake(take.id)}
                    aria-label="حذف هذه النسخة"
                    className="inline-flex min-h-[38px] w-[38px] items-center justify-center rounded-md border border-white/10 bg-[#121418] text-[#8A8F99] transition-colors hover:border-red-500/40 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
