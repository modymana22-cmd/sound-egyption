export type VoiceId = "Puck" | "Charon" | "Fenrir" | "Kore" | "Zephyr";

export type DeliveryStyleId = "cinematic" | "narrator" | "reels" | "whisper";

export type EngineMode = "standard" | "expressive";

export type BackgroundBedId = "clean" | "pulse" | "night";

export type Mp3Bitrate = 128 | 192 | 320;

export type PauseKind = "short" | "medium" | "breath" | "long" | "paragraph";

export interface VoiceOption {
  id: VoiceId;
  nameAr: string;
  genderAr: string;
  toneAr: string;
  quoteAr: string;
  bestForAr: string;
}

export interface StyleOption {
  id: DeliveryStyleId;
  nameAr: string;
  quoteAr: string;
  directionHintAr?: string;
}

export interface PauseDefinition {
  kind: Exclude<PauseKind, "paragraph">;
  tag: string;
  buttonLabelAr: string;
  labelAr: string;
  durationSec: number;
}

export interface ParsedScriptToken {
  id: string;
  type: "speech" | "pause";
  text: string;
  rawText: string;
  hasLeadingBreath?: boolean;
  pauseKind?: PauseKind;
  pauseLabel?: string;
  baseDurationSec?: number;
}

export interface TimelineSegment {
  id: string;
  type: "speech" | "pause";
  label: string;
  text: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  pauseKind?: PauseKind;
}

export interface RawSpeechClip {
  id: string;
  text: string;
  pcmSamples: Float32Array;
  sampleRate: number;
  durationSec: number;
}

export interface MasterSettings {
  targetDurationSec: number;
  pauseScale: number;
  backgroundBed: BackgroundBedId;
  bedLevel: number; // 5 to 28 (%)
  mp3Bitrate: Mp3Bitrate;
}

export interface MasteredTake {
  id: string;
  createdAt: string;
  voiceId: VoiceId;
  voiceNameAr: string;
  styleId: DeliveryStyleId;
  styleNameAr: string;
  requestedEngine: EngineMode;
  actualEngine: EngineMode;
  modelUsed: string;
  rawDurationSec: number;
  fallbackUsed: boolean;
  fallbackReason: string | null;
  note: string;
  scriptSnapshot: string;
  styleInstruction: string;
  rawClips: RawSpeechClip[];
  tokens: ParsedScriptToken[];
  masterSettings: MasterSettings;
  masterPcm44k: Float32Array;
  actualDurationSec: number;
  speechSpeedRatio: number;
  totalPauseSec: number;
  timeline: TimelineSegment[];
  waveformPeaks: number[];
  wavUrl: string;
  mp3Url: string;
  mp3SizeBytes: number;
  wavSizeBytes: number;
}
