import { useEffect, useRef, useState } from "react";
import {
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { MasteredTake, TimelineSegment } from "../types/studio";

interface WaveformPreviewProps {
  activeTake: MasteredTake | null;
  isPlaying: boolean;
  isMuted: boolean;
  currentTimeSec: number;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onSeek: (sec: number) => void;
  onGenerateFirst: () => void;
  isGenerating: boolean;
}

const NIGHT_SCENE_PATH =
  "/src/assets/images/night_preview_scene_1796910040173.jpg";

function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}

export function WaveformPreview({
  activeTake,
  isPlaying,
  isMuted,
  currentTimeSec,
  onTogglePlay,
  onToggleMute,
  onSeek,
  onGenerateFirst,
  isGenerating,
}: WaveformPreviewProps) {
  const [sceneImgError, setSceneImgError] = useState(false);
  const [showScene, setShowScene] = useState(true);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const duration = activeTake?.actualDurationSec ?? 0;
  const progress =
    duration > 0 ? Math.min(1, Math.max(0, currentTimeSec / duration)) : 0;

  const activeSegment: TimelineSegment | null =
    activeTake?.timeline.find(
      (seg) => currentTimeSec >= seg.startSec && currentTimeSec < seg.endSec
    ) ??
    (activeTake &&
    currentTimeSec >= duration &&
    activeTake.timeline.length > 0
      ? activeTake.timeline[activeTake.timeline.length - 1]
      : null);

  // Dynamic nocturnal illumination tied to active sentence / pauses
  const getSceneBrightness = () => {
    if (!activeTake || !activeSegment) return 0.45;
    if (activeSegment.type === "pause") return 0.34;
    const text = activeSegment.text;
    if (
      text.includes("شَّمس") ||
      text.includes("شمس") ||
      text.includes("وُضوح") ||
      text.includes("وضوح")
    ) {
      return 1.08;
    }
    if (
      text.includes("ضُلمة") ||
      text.includes("ضلمة") ||
      text.includes("نور")
    ) {
      return 0.38;
    }
    return isPlaying ? 0.86 : 0.66;
  };

  const brightness = getSceneBrightness();

  // Draw crisp HiDPI Canvas Waveform + Time Ruler (left-to-right)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(300, Math.floor(rect.width));
    const height = Math.max(100, Math.floor(rect.height));

    if (
      canvas.width !== Math.floor(width * dpr) ||
      canvas.height !== Math.floor(height * dpr)
    ) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const rulerHeight = 22;
    const waveTop = rulerHeight + 6;
    const waveHeight = height - waveTop - 8;
    const waveMid = waveTop + waveHeight / 2;

    // Background fill
    ctx.fillStyle = "#121418";
    ctx.fillRect(0, 0, width, height);

    // Subtle ruler band
    ctx.fillStyle = "#0A0B0D";
    ctx.fillRect(0, 0, width, rulerHeight);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, rulerHeight);
    ctx.lineTo(width, rulerHeight);
    ctx.stroke();

    // Pause segment regions shading
    const totalSec = duration > 0 ? duration : 17;
    if (activeTake) {
      for (const seg of activeTake.timeline) {
        if (seg.type === "pause") {
          const x1 = (seg.startSec / totalSec) * width;
          const x2 = (seg.endSec / totalSec) * width;
          ctx.fillStyle = "rgba(229, 169, 59, 0.06)";
          ctx.fillRect(x1, rulerHeight + 1, Math.max(1, x2 - x1), height - rulerHeight - 1);
        }
      }
    }

    // Time ruler ticks & second labels (LTR)
    const tickStep = totalSec <= 10 ? 1 : totalSec <= 20 ? 2 : 5;
    ctx.font = '10px "IBM Plex Mono", monospace';
    ctx.textBaseline = "middle";

    for (let s = 0; s <= Math.floor(totalSec); s += 1) {
      const x = (s / totalSec) * width;
      const isMajor = s % tickStep === 0;
      ctx.strokeStyle = isMajor
        ? "rgba(255,255,255,0.28)"
        : "rgba(255,255,255,0.10)";
      ctx.beginPath();
      ctx.moveTo(x, isMajor ? rulerHeight - 8 : rulerHeight - 4);
      ctx.lineTo(x, rulerHeight);
      ctx.stroke();

      if (isMajor && x < width - 20) {
        ctx.fillStyle = "rgba(242,239,234,0.65)";
        ctx.fillText(`${s}s`, x + 3, rulerHeight / 2);
      }
    }

    // Waveform bars
    const peaks = activeTake?.waveformPeaks ?? new Array(140).fill(0.1);
    const barCount = peaks.length;
    const stepX = width / barCount;
    const barWidth = Math.max(1.5, stepX * 0.65);

    for (let i = 0; i < barCount; i++) {
      const peak = peaks[i];
      const barRatio = i / barCount;
      const x = i * stepX + (stepX - barWidth) / 2;
      const amp = Math.max(3, peak * (waveHeight * 0.9));
      const y = waveMid - amp / 2;

      const isPassed = activeTake ? barRatio <= progress : false;
      ctx.fillStyle = !activeTake
        ? "rgba(255,255,255,0.14)"
        : isPassed
          ? "#E5A93B"
          : "rgba(255,255,255,0.22)";
      ctx.fillRect(x, y, barWidth, amp);
    }

    // Playhead cursor line
    if (activeTake) {
      const playX = Math.max(1, Math.min(width - 1, progress * width));
      ctx.strokeStyle = "#F2EFEA";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playX, rulerHeight);
      ctx.lineTo(playX, height);
      ctx.stroke();

      ctx.fillStyle = "#E5A93B";
      ctx.beginPath();
      ctx.arc(playX, rulerHeight, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }, [activeTake, progress, duration]);

  const scrubFromClientX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas || !activeTake || duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  return (
    <div className="space-y-5">
      {/* Header bar with toggle for Night Preview Scene */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#A4A7AE]">
          {activeTake ? (
            <>
              <span>النموذج المستخدم: </span>
              <span className="font-mono-tabular text-[#E5A93B]">
                {activeTake.modelUsed}
              </span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                المدة الخام: {activeTake.rawDurationSec.toFixed(1)} ث
              </span>
            </>
          ) : (
            <span>مشهد المعاينة الليلي ومخطط الموجة التفاعلي</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowScene((prev) => !prev)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0B0D] px-3 py-1.5 text-xs font-medium text-[#F2EFEA] whitespace-nowrap shrink-0 transition-colors hover:border-[#E5A93B]/60 hover:text-[#E5A93B]"
        >
          {showScene ? (
            <>
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إخفاء مشهد المعاينة</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إظهار مشهد المعاينة</span>
            </>
          )}
        </button>
      </div>

      {/* Synchronized Night Preview Scene */}
      {showScene && (
        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0A0B0D]">
          <div className="relative aspect-[16/8] min-h-[220px] w-full overflow-hidden">
            {!sceneImgError ? (
              <img
                src={NIGHT_SCENE_PATH}
                alt="مشهد معاينة ليلي يتفاعل إضاءته مع التعليق الصوتي"
                referrerPolicy="no-referrer"
                onError={() => setSceneImgError(true)}
                style={{
                  filter: `brightness(${brightness}) contrast(1.06)`,
                  transition: "filter 420ms cubic-bezier(0.16, 1, 0.3, 1)",
                }}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                style={{
                  opacity: brightness,
                  transition: "opacity 420ms cubic-bezier(0.16, 1, 0.3, 1)",
                }}
                className="h-full w-full bg-gradient-to-b from-[#171B22] via-[#0E1015] to-[#0A0B0D]"
              />
            )}

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0B0D] via-[#0A0B0D]/45 to-transparent" />

            <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 py-3.5 text-xs text-[#D5D2CC]">
              <span>مشهد المعاينة الليلي المتزامن</span>
              {activeTake ? (
                <span className="font-mono-tabular text-[#E5A93B]">
                  {activeTake.voiceNameAr} · {activeTake.styleNameAr}
                </span>
              ) : (
                <span className="text-[#8A8F99]">في انتظار التوليد</span>
              )}
            </div>

            {/* Synchronized Active Sentence */}
            <div className="absolute inset-x-0 bottom-0 p-6 text-center">
              {activeTake ? (
                activeSegment ? (
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-[#E5A93B]">
                      {activeSegment.type === "speech"
                        ? activeSegment.label
                        : `${activeSegment.label} (${activeSegment.durationSec.toFixed(2)} ث)`}
                    </div>
                    <p className="mx-auto max-w-2xl font-display text-lg font-semibold leading-relaxed text-[#F2EFEA] sm:text-2xl">
                      {activeSegment.type === "speech"
                        ? activeSegment.text
                        : "· · · صمت درامي · · ·"}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-[#A4A7AE]">
                    اضغط تشغيل أو مسافة (Space) لمعاينة التعليق الصوتي مع المشهد
                  </p>
                )
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-[#D5D2CC]">
                    ولّد المقطع الصوتي لتفعيل المشهد الليلي المتزامن ومخطط الموجة
                  </p>
                  <button
                    type="button"
                    onClick={onGenerateFirst}
                    disabled={isGenerating}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E5A93B] px-4 py-2 text-xs font-semibold text-[#0A0B0D] transition-colors hover:bg-[#EEB955] disabled:opacity-60"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isGenerating ? "جاري التوليد..." : "توليد المقطع الصوتي"}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Canvas Waveform Player */}
      <div className="rounded-xl border border-white/10 bg-[#0A0B0D] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onTogglePlay}
              disabled={!activeTake}
              aria-label={isPlaying ? "إيقاف مؤقت" : "تشغيل"}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#E5A93B] text-[#0A0B0D] transition-colors hover:bg-[#EEB955] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5A93B]"
            >
              {isPlaying ? (
                <Pause className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Play className="h-5 w-5 translate-x-[-1px]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSeek(0)}
              disabled={!activeTake}
              aria-label="إعادة من البداية"
              title="إعادة"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-[#121418] text-[#A4A7AE] transition-colors hover:border-white/25 hover:text-[#F2EFEA] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              disabled={!activeTake}
              aria-label={isMuted ? "إلغاء الكتم" : "كتم الصوت"}
              title={isMuted ? "إلغاء الكتم" : "كتم"}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                isMuted
                  ? "border-[#E5A93B]/60 bg-[#E5A93B]/12 text-[#E5A93B]"
                  : "border-white/10 bg-[#121418] text-[#A4A7AE] hover:border-white/25 hover:text-[#F2EFEA]"
              }`}
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <div className="pr-2">
              <div className="font-mono-tabular text-base font-semibold text-[#F2EFEA]">
                {formatTime(currentTimeSec)}{" "}
                <span className="text-[#8A8F99]">/ {formatTime(duration)}</span>
              </div>
              <div className="text-xs text-[#8A8F99]">
                اختصار Space للتشغيل والإيقاف
              </div>
            </div>
          </div>

          {activeTake && (
            <div className="text-xs text-[#A4A7AE]">
              <span>44.1 kHz</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                سرعة النطق: {activeTake.speechSpeedRatio.toFixed(2)}x
              </span>
            </div>
          )}
        </div>

        {/* Canvas Waveform with Time Ruler (LTR chronological scrub surface) */}
        <div dir="ltr" className="mt-5">
          <canvas
            ref={canvasRef}
            role="slider"
            aria-label="مشغّل الموجة الصوتية التفاعلي"
            aria-valuemin={0}
            aria-valuemax={Number(duration.toFixed(1))}
            aria-valuenow={Number(currentTimeSec.toFixed(1))}
            tabIndex={activeTake ? 0 : -1}
            onPointerDown={(e) => {
              if (!activeTake) return;
              setIsScrubbing(true);
              e.currentTarget.setPointerCapture(e.pointerId);
              scrubFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!isScrubbing || !activeTake) return;
              scrubFromClientX(e.clientX);
            }}
            onPointerUp={() => setIsScrubbing(false)}
            onPointerCancel={() => setIsScrubbing(false)}
            onKeyDown={(e) => {
              if (!activeTake) return;
              if (e.key === "ArrowRight") {
                e.preventDefault();
                onSeek(Math.min(duration, currentTimeSec + 1));
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                onSeek(Math.max(0, currentTimeSec - 1));
              }
            }}
            className={`h-28 w-full rounded-lg border border-white/10 touch-none ${
              activeTake ? "cursor-pointer" : "opacity-60"
            }`}
          />
        </div>

        {/* Clickable Timeline Table of Sentences & Pauses */}
        {activeTake && activeTake.timeline.length > 0 && (
          <div className="mt-5 border-t border-white/10 pt-4">
            <div className="mb-3 text-xs font-semibold text-[#A4A7AE]">
              جدول تسلسل الجمل والوقفات (انقر للانتقال الفوري)
            </div>
            <div className="overflow-x-auto rounded-lg border border-white/10 bg-[#121418]">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[#8A8F99]">
                    <th className="px-3.5 py-2.5 font-medium">المقطع</th>
                    <th className="px-3.5 py-2.5 font-medium">المحتوى / النوع</th>
                    <th className="px-3.5 py-2.5 font-medium">البداية</th>
                    <th className="px-3.5 py-2.5 font-medium">المدة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {activeTake.timeline.map((seg) => {
                    const isCurrent = activeSegment?.id === seg.id;
                    return (
                      <tr
                        key={seg.id}
                        onClick={() => onSeek(seg.startSec + 0.01)}
                        className={`cursor-pointer transition-colors ${
                          isCurrent
                            ? "bg-[#E5A93B]/12 text-[#F2EFEA]"
                            : "text-[#A4A7AE] hover:bg-white/[0.03] hover:text-[#F2EFEA]"
                        }`}
                      >
                        <td
                          className={`whitespace-nowrap px-3.5 py-2.5 font-semibold ${
                            seg.type === "pause"
                              ? "text-[#E5A93B]"
                              : "text-[#F2EFEA]"
                          }`}
                        >
                          {seg.label}
                        </td>
                        <td className="max-w-xs truncate px-3.5 py-2.5">
                          {seg.type === "speech" ? seg.text : `فاصل صمت (${seg.text})`}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono-tabular">
                          {formatTime(seg.startSec)}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono-tabular">
                          {seg.durationSec.toFixed(2)} ث
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
