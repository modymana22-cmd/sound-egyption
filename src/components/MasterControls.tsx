import { Download, Music, Volume2 } from "lucide-react";
import {
  BackgroundBedId,
  MasteredTake,
  MasterSettings,
  Mp3Bitrate,
} from "../types/studio";

interface MasterControlsProps {
  settings: MasterSettings;
  onChangeSettings: (next: MasterSettings) => void;
  activeTake: MasteredTake | null;
}

const DURATION_PRESETS = [5, 10, 17, 25];
const MP3_BITRATES: Mp3Bitrate[] = [128, 192, 320];
const BED_OPTIONS: Array<{ id: BackgroundBedId; label: string; desc: string }> = [
  { id: "clean", label: "صافي", desc: "صوت المعلق فقط بدون خلفية" },
  { id: "pulse", label: "نبض", desc: "نبض تشويقي خفيف ينخفض أثناء الكلام" },
  { id: "night", label: "ليلي", desc: "جو ليلي هادئ ينخفض أثناء الكلام" },
];

function formatKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function MasterControls({
  settings,
  onChangeSettings,
  activeTake,
}: MasterControlsProps) {
  const update = (patch: Partial<MasterSettings>) => {
    onChangeSettings({ ...settings, ...patch });
  };

  return (
    <aside className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0A0B0D] p-5">
      <div className="space-y-6">
        <div className="border-b border-white/10 pb-3.5">
          <h3 className="font-display text-lg font-bold text-[#F2EFEA]">
            ضبط الماستر والمدة النهائية
          </h3>
          <p className="mt-1 text-xs text-[#A4A7AE]">
            تُعيد الترميز محلياً فوراً بدون استهلاك طلب API جديد.
          </p>
        </div>

        {/* Target Duration 5s - 30s */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="target-duration" className="text-sm font-semibold text-[#F2EFEA]">
              المدة النهائية
            </label>
            <span className="font-mono-tabular text-sm font-semibold text-[#E5A93B]">
              {settings.targetDurationSec.toFixed(1)} ث
            </span>
          </div>

          <input
            id="target-duration"
            type="range"
            min={5}
            max={30}
            step={0.5}
            value={settings.targetDurationSec}
            onChange={(e) => update({ targetDurationSec: Number(e.target.value) })}
            className="studio-slider w-full"
          />

          <div className="grid grid-cols-4 gap-2">
            {DURATION_PRESETS.map((sec) => {
              const active = Math.abs(settings.targetDurationSec - sec) < 0.05;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => update({ targetDurationSec: sec })}
                  className={`min-h-[36px] rounded-md border font-mono-tabular text-xs font-medium transition-colors ${
                    active
                      ? "border-[#E5A93B] bg-[#E5A93B]/15 text-[#E5A93B]"
                      : "border-white/10 bg-[#121418] text-[#A4A7AE] hover:border-white/25 hover:text-[#F2EFEA]"
                  }`}
                >
                  {sec}ث
                </button>
              );
            })}
          </div>

          {activeTake && (
            <div className="flex items-center justify-between text-xs text-[#8A8F99]">
              <span>
                {activeTake.speechSpeedRatio <= 1.01
                  ? "توزيع تلقائي للوقفات دون تغيير نبرة الصوت"
                  : `تناسب زمني مع حفظ النبرة (${activeTake.speechSpeedRatio.toFixed(2)}x)`}
              </span>
              <span className="font-mono-tabular">
                الوقفات: {activeTake.totalPauseSec.toFixed(1)} ث
              </span>
            </div>
          )}
        </div>

        {/* Pause Width 0.60x - 1.80x */}
        <div className="space-y-2.5 border-t border-white/10 pt-5">
          <div className="flex items-center justify-between">
            <label htmlFor="pause-scale" className="text-sm font-semibold text-[#F2EFEA]">
              اتساع الوقفات
            </label>
            <span className="font-mono-tabular text-sm font-semibold text-[#E5A93B]">
              {settings.pauseScale.toFixed(2)}x
            </span>
          </div>

          <input
            id="pause-scale"
            type="range"
            min={0.6}
            max={1.8}
            step={0.05}
            value={settings.pauseScale}
            onChange={(e) => update({ pauseScale: Number(e.target.value) })}
            className="studio-slider w-full"
          />

          <div className="flex justify-between font-mono-tabular text-[11px] text-[#8A8F99]">
            <span>0.60x</span>
            <span>1.00x</span>
            <span>1.80x</span>
          </div>
        </div>

        {/* Background Bed & Auto-Ducking (5% - 28%) */}
        <div className="space-y-3 border-t border-white/10 pt-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F2EFEA]">
            <Music className="h-4 w-4 text-[#E5A93B]" aria-hidden="true" />
            <span>خلفية صوتية اختيارية</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {BED_OPTIONS.map((bed) => {
              const active = settings.backgroundBed === bed.id;
              return (
                <button
                  key={bed.id}
                  type="button"
                  title={bed.desc}
                  onClick={() => update({ backgroundBed: bed.id })}
                  className={`min-h-[38px] rounded-lg border px-2 py-2 text-center text-xs font-semibold transition-colors ${
                    active
                      ? "border-[#E5A93B] bg-[#E5A93B]/15 text-[#E5A93B]"
                      : "border-white/10 bg-[#121418] text-[#A4A7AE] hover:border-white/25 hover:text-[#F2EFEA]"
                  }`}
                >
                  {bed.label}
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-[#8A8F99]">
            {BED_OPTIONS.find((b) => b.id === settings.backgroundBed)?.desc}
          </p>

          {settings.backgroundBed !== "clean" && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-[#A4A7AE]">
                  <Volume2 className="h-3.5 w-3.5 text-[#E5A93B]" aria-hidden="true" />
                  <span>مستوى الخلفية (Ducking تلقائي)</span>
                </span>
                <span className="font-mono-tabular font-semibold text-[#F2EFEA]">
                  {settings.bedLevel}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={28}
                step={1}
                value={settings.bedLevel}
                onChange={(e) => update({ bedLevel: Number(e.target.value) })}
                aria-label="مستوى الخلفية الصوتية"
                className="studio-slider w-full"
              />
              <div className="flex justify-between font-mono-tabular text-[10px] text-[#8A8F99]">
                <span>5%</span>
                <span>16%</span>
                <span>28%</span>
              </div>
            </div>
          )}
        </div>

        {/* MP3 Bitrate */}
        <div className="space-y-3 border-t border-white/10 pt-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#F2EFEA]">جودة ملف MP3</span>
            <span className="font-mono-tabular text-xs text-[#8A8F99]">44.1 kHz</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {MP3_BITRATES.map((rate) => {
              const active = settings.mp3Bitrate === rate;
              return (
                <button
                  key={rate}
                  type="button"
                  onClick={() => update({ mp3Bitrate: rate })}
                  className={`min-h-[38px] rounded-md border font-mono-tabular text-xs font-semibold transition-colors ${
                    active
                      ? "border-[#E5A93B] bg-[#E5A93B]/15 text-[#E5A93B]"
                      : "border-white/10 bg-[#121418] text-[#A4A7AE] hover:border-white/25 hover:text-[#F2EFEA]"
                  }`}
                >
                  {rate}k
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Download Buttons */}
      <div className="mt-6 space-y-2.5 border-t border-white/10 pt-5">
        <a
          href={activeTake?.mp3Url ?? undefined}
          download={activeTake ? `sawt-${activeTake.voiceId.toLowerCase()}-${settings.mp3Bitrate}k.mp3` : undefined}
          aria-disabled={!activeTake}
          onClick={(e) => {
            if (!activeTake) e.preventDefault();
          }}
          className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
            activeTake
              ? "bg-[#E5A93B] text-[#0A0B0D] hover:bg-[#EEB955]"
              : "cursor-not-allowed bg-white/10 text-[#8A8F99]"
          }`}
        >
          <span className="flex items-center gap-2">
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>تحميل MP3</span>
          </span>
          {activeTake && (
            <span className="font-mono-tabular text-xs">
              {formatKb(activeTake.mp3SizeBytes)}
            </span>
          )}
        </a>

        <a
          href={activeTake?.wavUrl ?? undefined}
          download={activeTake ? `sawt-${activeTake.voiceId.toLowerCase()}-44k.wav` : undefined}
          aria-disabled={!activeTake}
          onClick={(e) => {
            if (!activeTake) e.preventDefault();
          }}
          className={`flex min-h-[42px] w-full items-center justify-between rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
            activeTake
              ? "border-white/15 bg-[#121418] text-[#F2EFEA] hover:border-[#E5A93B]/60 hover:text-[#E5A93B]"
              : "cursor-not-allowed border-white/5 bg-[#121418]/50 text-[#6B7280]"
          }`}
        >
          <span className="flex items-center gap-2">
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>WAV خام</span>
          </span>
          {activeTake && (
            <span className="font-mono-tabular text-xs text-[#8A8F99]">
              {formatKb(activeTake.wavSizeBytes)}
            </span>
          )}
        </a>
      </div>
    </aside>
  );
}
