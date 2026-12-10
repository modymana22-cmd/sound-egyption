/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HeroSection } from "./components/HeroSection";
import { MasterControls } from "./components/MasterControls";
import { Navbar } from "./components/Navbar";
import { ScriptEditor } from "./components/ScriptEditor";
import { TakesHistory } from "./components/TakesHistory";
import { VoiceEnginePanel } from "./components/VoiceEnginePanel";
import { WaveformPreview } from "./components/WaveformPreview";
import { buildMasterMix, decodeBase64Wav } from "./lib/audioEngine";
import {
  DEFAULT_SCRIPT,
  parseScript,
  STYLE_OPTIONS,
  VOICE_OPTIONS,
} from "./lib/scriptParser";
import {
  DeliveryStyleId,
  EngineMode,
  MasteredTake,
  MasterSettings,
  RawSpeechClip,
  VoiceId,
} from "./types/studio";

const INITIAL_MASTER_SETTINGS: MasterSettings = {
  targetDurationSec: 17.0,
  pauseScale: 1.0,
  backgroundBed: "clean",
  bedLevel: 16,
  mp3Bitrate: 192,
};

export default function App() {
  // Defaults: Puck (باك), cinematic (إعلان سينمائي تشويقي), expressive (تعبيري سينمائي)
  const [script, setScript] = useState<string>(DEFAULT_SCRIPT);
  const [voiceId, setVoiceId] = useState<VoiceId>("Puck");
  const [styleId, setStyleId] = useState<DeliveryStyleId>("cinematic");
  const [note, setNote] = useState<string>("");
  const [engine, setEngine] = useState<EngineMode>("expressive");
  const [masterSettings, setMasterSettings] = useState<MasterSettings>(
    INITIAL_MASTER_SETTINGS
  );

  const [takes, setTakes] = useState<MasteredTake[]>([]);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const generatingLockRef = useRef(false);
  const takesRef = useRef<MasteredTake[]>([]);
  takesRef.current = takes;

  const parsedScript = useMemo(() => parseScript(script), [script]);

  const activeTake = useMemo(
    () => takes.find((t) => t.id === activeTakeId) ?? null,
    [takes, activeTakeId]
  );

  // Revoke all blob URLs on unmount
  useEffect(() => {
    return () => {
      for (const take of takesRef.current) {
        URL.revokeObjectURL(take.wavUrl);
        URL.revokeObjectURL(take.mp3Url);
      }
    };
  }, []);

  // Sync audio element source & mute state
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = isMuted;
  }, [isMuted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!activeTake) {
      audio.pause();
      audio.removeAttribute("src");
      setIsPlaying(false);
      setCurrentTimeSec(0);
      return;
    }

    const wasPlaying = !audio.paused;
    const prevTime = audio.currentTime;
    audio.src = activeTake.wavUrl;
    audio.muted = isMuted;
    audio.load();

    if (prevTime > 0 && prevTime < activeTake.actualDurationSec) {
      audio.currentTime = prevTime;
      setCurrentTimeSec(prevTime);
    } else {
      setCurrentTimeSec(0);
    }

    if (wasPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    }
  }, [activeTake?.wavUrl, activeTake?.id]);

  // Smooth 60fps playhead sync while playing
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      if (audioRef.current) {
        setCurrentTimeSec(audioRef.current.currentTime);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !activeTake) return;
    if (audio.paused) {
      if (audio.currentTime >= activeTake.actualDurationSec - 0.05) {
        audio.currentTime = 0;
        setCurrentTimeSec(0);
      }
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [activeTake]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const handleSeek = useCallback(
    (sec: number) => {
      const audio = audioRef.current;
      if (!audio || !activeTake) return;
      const clamped = Math.max(0, Math.min(activeTake.actualDurationSec, sec));
      audio.currentTime = clamped;
      setCurrentTimeSec(clamped);
    },
    [activeTake]
  );

  // Spacebar shortcut for Play/Pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toUpperCase() ?? "";
      if (
        tag === "TEXTAREA" ||
        tag === "INPUT" ||
        tag === "SELECT" ||
        tag === "BUTTON" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (!activeTake) return;
      e.preventDefault();
      togglePlay();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTake, togglePlay]);

  // Local instant re-mastering & MP3 re-encoding whenever masterSettings change
  useEffect(() => {
    if (!activeTakeId) return;
    const current = takesRef.current.find((t) => t.id === activeTakeId);
    if (!current) return;

    const s = current.masterSettings;
    if (
      s.targetDurationSec === masterSettings.targetDurationSec &&
      s.pauseScale === masterSettings.pauseScale &&
      s.backgroundBed === masterSettings.backgroundBed &&
      s.bedLevel === masterSettings.bedLevel &&
      s.mp3Bitrate === masterSettings.mp3Bitrate
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      const latest = takesRef.current.find((t) => t.id === activeTakeId);
      if (!latest) return;

      const mastered = buildMasterMix(latest.rawClips, latest.tokens, masterSettings);
      const nextWavUrl = URL.createObjectURL(mastered.wavBlob);
      const nextMp3Url = URL.createObjectURL(mastered.mp3Blob);

      const oldWavUrl = latest.wavUrl;
      const oldMp3Url = latest.mp3Url;

      setTakes((prev) =>
        prev.map((item) =>
          item.id === activeTakeId
            ? {
                ...item,
                masterSettings: { ...masterSettings },
                masterPcm44k: mastered.masterPcm44k,
                actualDurationSec: mastered.actualDurationSec,
                speechSpeedRatio: mastered.speechSpeedRatio,
                totalPauseSec: mastered.totalPauseSec,
                timeline: mastered.timeline,
                waveformPeaks: mastered.waveformPeaks,
                wavUrl: nextWavUrl,
                mp3Url: nextMp3Url,
                wavSizeBytes: mastered.wavBlob.size,
                mp3SizeBytes: mastered.mp3Blob.size,
              }
            : item
        )
      );

      window.setTimeout(() => {
        URL.revokeObjectURL(oldWavUrl);
        URL.revokeObjectURL(oldMp3Url);
      }, 250);
    }, 45);

    return () => window.clearTimeout(timer);
  }, [masterSettings, activeTakeId]);

  const handleGenerate = useCallback(async () => {
    if (generatingLockRef.current) return;

    const { tokens } = parseScript(script);
    const speechTokens = tokens.filter((t) => t.type === "speech");
    if (speechTokens.length === 0) {
      setErrorMsg("أدخل نصاً عربياً صالحاً قبل التوليد.");
      return;
    }

    generatingLockRef.current = true;
    setIsGenerating(true);
    setErrorMsg(null);
    setFallbackNotice(null);

    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          segments: speechTokens.map((s) => ({
            id: s.id,
            text: s.text,
            hasLeadingBreath: Boolean(s.hasLeadingBreath),
          })),
          voice: voiceId,
          styleId,
          note,
          engine,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "فشل توليد الصوت من الخادم.");
      }

      if (data.fallbackUsed && data.fallbackReason) {
        setFallbackNotice(data.fallbackReason);
      }

      const rawClips: RawSpeechClip[] = [];
      for (const seg of data.segments as Array<{ id: string; wavBase64: string }>) {
        const decoded = decodeBase64Wav(seg.wavBase64);
        const tokenText = speechTokens.find((t) => t.id === seg.id)?.text ?? "";
        rawClips.push({
          id: seg.id,
          text: tokenText,
          pcmSamples: decoded.samples,
          sampleRate: decoded.sampleRate,
          durationSec: decoded.samples.length / decoded.sampleRate,
        });
      }

      const settingsSnapshot = { ...masterSettings };
      const mastered = buildMasterMix(rawClips, tokens, settingsSnapshot);
      const wavUrl = URL.createObjectURL(mastered.wavBlob);
      const mp3Url = URL.createObjectURL(mastered.mp3Blob);

      const voiceNameAr =
        VOICE_OPTIONS.find((v) => v.id === voiceId)?.nameAr ?? voiceId;
      const styleNameAr =
        STYLE_OPTIONS.find((s) => s.id === styleId)?.nameAr ?? styleId;

      const now = new Date();
      const createdAt = now.toLocaleTimeString("ar-EG", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      const newTake: MasteredTake = {
        id: `take-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt,
        voiceId,
        voiceNameAr,
        styleId,
        styleNameAr,
        requestedEngine: engine,
        actualEngine: data.actualEngine ?? engine,
        modelUsed: data.modelUsed ?? "gemini-3.8-flash-tts",
        rawDurationSec:
          typeof data.rawDurationSec === "number"
            ? data.rawDurationSec
            : rawClips.reduce((acc, c) => acc + c.durationSec, 0),
        fallbackUsed: Boolean(data.fallbackUsed),
        fallbackReason: data.fallbackReason ?? null,
        note: note.trim(),
        scriptSnapshot: script,
        styleInstruction: data.styleInstruction ?? "",
        rawClips,
        tokens,
        masterSettings: settingsSnapshot,
        masterPcm44k: mastered.masterPcm44k,
        actualDurationSec: mastered.actualDurationSec,
        speechSpeedRatio: mastered.speechSpeedRatio,
        totalPauseSec: mastered.totalPauseSec,
        timeline: mastered.timeline,
        waveformPeaks: mastered.waveformPeaks,
        wavUrl,
        mp3Url,
        wavSizeBytes: mastered.wavBlob.size,
        mp3SizeBytes: mastered.mp3Blob.size,
      };

      setTakes((prev) => [newTake, ...prev]);
      setActiveTakeId(newTake.id);
      setCurrentTimeSec(0);

      document
        .getElementById("preview-master")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "حدث خطأ غير متوقع أثناء توليد الصوت."
      );
    } finally {
      generatingLockRef.current = false;
      setIsGenerating(false);
    }
  }, [script, voiceId, styleId, note, engine, masterSettings]);

  const handleSelectTake = useCallback((id: string) => {
    const found = takesRef.current.find((t) => t.id === id);
    if (!found) return;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTimeSec(0);
    setMasterSettings({ ...found.masterSettings });
    setActiveTakeId(id);
  }, []);

  const handleDeleteTake = useCallback(
    (id: string) => {
      const target = takesRef.current.find((t) => t.id === id);
      if (target) {
        URL.revokeObjectURL(target.wavUrl);
        URL.revokeObjectURL(target.mp3Url);
      }

      const remaining = takesRef.current.filter((t) => t.id !== id);
      setTakes(remaining);

      if (activeTakeId === id) {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        }
        setIsPlaying(false);
        setCurrentTimeSec(0);
        if (remaining.length > 0) {
          setMasterSettings({ ...remaining[0].masterSettings });
          setActiveTakeId(remaining[0].id);
        } else {
          setActiveTakeId(null);
        }
      }
    },
    [activeTakeId]
  );

  return (
    <div className="min-h-screen bg-[#0A0B0D] text-[#F2EFEA]">
      <audio
        ref={audioRef}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          if (activeTake) {
            setCurrentTimeSec(activeTake.actualDurationSec);
          }
        }}
        className="hidden"
      />

      <Navbar isGenerating={isGenerating} onQuickGenerate={handleGenerate} />

      <main>
        <HeroSection
          targetDurationSec={masterSettings.targetDurationSec}
          speechCount={parsedScript.speechCount}
          pauseCount={parsedScript.explicitPauseCount}
          activeTake={activeTake}
          isGenerating={isGenerating}
          onGenerate={handleGenerate}
        />

        <div className="mx-auto max-w-[1280px] space-y-10 px-6 py-10">
          {/* Preview & Master */}
          <section
            id="preview-master"
            className="rounded-xl border border-white/10 bg-[#14171C] p-6"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#F2EFEA]">
                  المعاينة والماستر النهائي
                </h2>
                <p className="mt-1 text-sm text-[#A4A7AE]">
                  مشغّل موجة صوتية تفاعلي ومشهد ليلي متزامن مع ضبط المدة والوقفات والخلفية وإعادة ترميز MP3 محلياً.
                </p>
              </div>
              {activeTake && (
                <div className="text-xs text-[#A4A7AE]">
                  <span>النسخة النشطة: {activeTake.voiceNameAr}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>{activeTake.styleNameAr}</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-[#E5A93B]">
                    {activeTake.actualDurationSec.toFixed(1)} ث
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <WaveformPreview
                  activeTake={activeTake}
                  isPlaying={isPlaying}
                  isMuted={isMuted}
                  currentTimeSec={currentTimeSec}
                  onTogglePlay={togglePlay}
                  onToggleMute={toggleMute}
                  onSeek={handleSeek}
                  onGenerateFirst={handleGenerate}
                  isGenerating={isGenerating}
                />
              </div>

              <div className="lg:col-span-4">
                <MasterControls
                  settings={masterSettings}
                  onChangeSettings={setMasterSettings}
                  activeTake={activeTake}
                />
              </div>
            </div>
          </section>

          {/* 01. Script & Pauses */}
          <ScriptEditor
            script={script}
            onChangeScript={setScript}
            styleId={styleId}
            note={note}
          />

          {/* 02. Voice & Delivery Engine */}
          <VoiceEnginePanel
            voiceId={voiceId}
            onChangeVoice={setVoiceId}
            styleId={styleId}
            onChangeStyle={setStyleId}
            note={note}
            onChangeNote={setNote}
            engine={engine}
            onChangeEngine={setEngine}
            isGenerating={isGenerating}
            errorMsg={errorMsg}
            fallbackNotice={fallbackNotice}
            onGenerate={handleGenerate}
          />

          {/* 03. Session Recording History */}
          <TakesHistory
            takes={takes}
            activeTakeId={activeTakeId}
            onSelectTake={handleSelectTake}
            onDeleteTake={handleDeleteTake}
            onGenerateFirst={handleGenerate}
            isGenerating={isGenerating}
          />
        </div>
      </main>

      <footer className="border-t border-white/10 bg-[#0A0B0D] py-6">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-[#8A8F99]">
          <span>استوديو صَوت · التصدير بصيغتي MP3 و WAV (44.1 kHz)</span>
          <span>اختصار لوحة المفاتيح: مسافة (Space) للتشغيل والإيقاف</span>
        </div>
      </footer>
    </div>
  );
}
