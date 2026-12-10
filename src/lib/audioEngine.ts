import { Mp3Encoder } from "@breezystack/lamejs";
import {
  BackgroundBedId,
  MasterSettings,
  Mp3Bitrate,
  ParsedScriptToken,
  RawSpeechClip,
  TimelineSegment,
} from "../types/studio";

export const MASTER_SAMPLE_RATE = 44100;

/**
 * Decodes a base64 WAV file (returned by Gemini TTS unary API) into trimmed mono Float32Array PCM.
 */
export function decodeBase64Wav(base64: string): { samples: Float32Array; sampleRate: number } {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);

  // Validate RIFF/WAVE header
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== "RIFF" || wave !== "WAVE") {
    throw new Error("تنسيق الصوت المستلم غير مدعوم.");
  }

  let offset = 12;
  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= bytes.length) {
    const chunkId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    const chunkSize = view.getUint32(offset + 4, true);

    if (chunkId === "fmt ") {
      numChannels = view.getUint16(offset + 10, true);
      sampleRate = view.getUint32(offset + 12, true);
      bitsPerSample = view.getUint16(offset + 22, true);
    } else if (chunkId === "data") {
      dataOffset = offset + 8;
      dataSize = Math.min(chunkSize, bytes.length - dataOffset);
      break;
    }

    offset += 8 + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || dataSize <= 0) {
    throw new Error("بيانات الصوت داخل ملف WAV فارغة.");
  }

  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  const totalFrames = Math.floor(dataSize / (bytesPerSample * numChannels));
  const mono = new Float32Array(totalFrames);

  for (let frame = 0; frame < totalFrames; frame++) {
    let sum = 0;
    for (let ch = 0; ch < numChannels; ch++) {
      const bytePos = dataOffset + (frame * numChannels + ch) * bytesPerSample;
      if (bitsPerSample === 16) {
        sum += view.getInt16(bytePos, true) / 32768;
      } else if (bitsPerSample === 32) {
        sum += view.getFloat32(bytePos, true);
      } else {
        sum += (bytes[bytePos] - 128) / 128;
      }
    }
    mono[frame] = sum / numChannels;
  }

  const trimmed = trimSilenceAndFade(mono, sampleRate);
  return { samples: trimmed, sampleRate };
}

function trimSilenceAndFade(samples: Float32Array, sampleRate: number): Float32Array {
  const threshold = 0.0045; // ~ -47 dB
  const padSamples = Math.floor(sampleRate * 0.02); // 20ms pad

  let start = 0;
  while (start < samples.length && Math.abs(samples[start]) < threshold) {
    start++;
  }
  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) < threshold) {
    end--;
  }

  if (end <= start) {
    return samples;
  }

  const sliceStart = Math.max(0, start - padSamples);
  const sliceEnd = Math.min(samples.length, end + padSamples);
  const out = samples.slice(sliceStart, sliceEnd);

  // Normalize gentle peak per clip to keep segment loudness consistent
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    const abs = Math.abs(out[i]);
    if (abs > peak) peak = abs;
  }
  if (peak > 0.02 && peak < 0.72) {
    const gain = Math.min(1.6, 0.78 / peak);
    for (let i = 0; i < out.length; i++) {
      out[i] *= gain;
    }
  }

  // Smooth 10ms fade-in/out to prevent clicks
  const fadeLen = Math.min(Math.floor(sampleRate * 0.01), Math.floor(out.length / 4));
  for (let i = 0; i < fadeLen; i++) {
    const w = i / fadeLen;
    out[i] *= w;
    out[out.length - 1 - i] *= w;
  }

  return out;
}

/**
 * Cubic Catmull-Rom resampling to target sample rate (e.g. 24000 -> 44100 Hz).
 */
export function resampleLinearOrCubic(
  input: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate || input.length < 4) {
    return input.slice();
  }
  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(outLength);

  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const t = pos - idx;

    const p0 = input[Math.max(0, idx - 1)];
    const p1 = input[Math.min(input.length - 1, idx)];
    const p2 = input[Math.min(input.length - 1, idx + 1)];
    const p3 = input[Math.min(input.length - 1, idx + 2)];

    const t2 = t * t;
    const t3 = t2 * t;

    output[i] =
      0.5 *
      (2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }

  return output;
}

/**
 * Pitch-preserving WSOLA time-scaling (speed > 1.0 compresses duration without shifting pitch).
 */
export function timeScalePreservePitch(
  input: Float32Array,
  sampleRate: number,
  speedRatio: number
): Float32Array {
  if (Math.abs(speedRatio - 1) < 0.01 || input.length < sampleRate * 0.1) {
    return input;
  }

  const winSize = Math.floor(sampleRate * 0.032); // 32ms Hann window
  const halfWin = Math.floor(winSize / 2);
  const searchRadius = Math.floor(sampleRate * 0.008); // +/- 8ms
  const synHop = halfWin;
  const anaHop = Math.max(64, Math.round(synHop * speedRatio));

  const hann = new Float32Array(winSize);
  for (let i = 0; i < winSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (winSize - 1)));
  }

  const outLen = Math.max(winSize, Math.round(input.length / speedRatio));
  const out = new Float32Array(outLen + winSize);
  const norm = new Float32Array(outLen + winSize);

  // Copy first window
  for (let i = 0; i < winSize && i < input.length; i++) {
    out[i] += input[i] * hann[i];
    norm[i] += hann[i];
  }

  let outPos = synHop;
  let nominalInPos = anaHop;

  while (outPos < outLen && nominalInPos + winSize < input.length) {
    // Find best offset near nominalInPos maximizing correlation with tail of previous output
    let bestOffset = 0;
    let bestScore = -Infinity;

    const minOff = Math.max(-searchRadius, -nominalInPos);
    const maxOff = Math.min(searchRadius, input.length - winSize - nominalInPos - 1);

    for (let delta = minOff; delta <= maxOff; delta += 4) {
      let corr = 0;
      const candStart = nominalInPos + delta;
      for (let k = 0; k < halfWin; k += 4) {
        corr += out[outPos + k] * input[candStart + k];
      }
      if (corr > bestScore) {
        bestScore = corr;
        bestOffset = delta;
      }
    }

    const chosenStart = nominalInPos + bestOffset;
    for (let i = 0; i < winSize && chosenStart + i < input.length; i++) {
      out[outPos + i] += input[chosenStart + i] * hann[i];
      norm[outPos + i] += hann[i];
    }

    outPos += synHop;
    nominalInPos += anaHop;
  }

  const result = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    result[i] = norm[i] > 1e-4 ? out[i] / norm[i] : out[i];
  }
  return result;
}

/**
 * Generates deterministic studio background audio beds at 44.1 kHz.
 */
function generateBackgroundBed(
  bedId: BackgroundBedId,
  totalSamples: number,
  sampleRate: number
): Float32Array {
  const bed = new Float32Array(totalSamples);
  if (bedId === "clean") return bed;

  if (bedId === "pulse") {
    // Cinematic suspense pulse: warm 55Hz/110Hz sub-bass + soft 70 BPM heartbeat pulse + subtle harmonic pad
    const beatPeriod = 0.857; // ~70 BPM
    let noiseState = 0;
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const beatPhase = (t % beatPeriod) / beatPeriod;

      // Soft rounded thump at beat start
      const thumpEnv = Math.exp(-beatPhase * 8.5) * (1 - Math.exp(-beatPhase * 65));
      const subThump = Math.sin(2 * Math.PI * (55 - beatPhase * 12) * t) * thumpEnv * 0.62;

      // Secondary ghost pulse on offbeat
      const offPhase = ((t + beatPeriod * 0.5) % beatPeriod) / beatPeriod;
      const offEnv = Math.exp(-offPhase * 11) * (1 - Math.exp(-offPhase * 55));
      const offPulse = Math.sin(2 * Math.PI * 110 * t) * offEnv * 0.16;

      // Warm dark pad sustain (A1 + E2 + B2)
      const lfo = 0.72 + 0.28 * Math.sin(2 * Math.PI * 0.14 * t);
      const pad =
        (Math.sin(2 * Math.PI * 110 * t) * 0.22 +
          Math.sin(2 * Math.PI * 164.81 * t) * 0.14 +
          Math.sin(2 * Math.PI * 246.94 * t) * 0.08) *
        lfo;

      // Very soft filtered air shimmer
      const white = Math.sin(i * 12.9898) * 43758.5453;
      const rnd = (white - Math.floor(white)) * 2 - 1;
      noiseState = noiseState * 0.985 + rnd * 0.015;

      bed[i] = subThump + offPulse + pad + noiseState * 0.12;
    }
  } else if (bedId === "night") {
    // Quiet nocturnal ambient pad: lush low-passed minor-9th drone + soft night air
    let pink = 0;
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const swell = 0.75 + 0.25 * Math.sin(2 * Math.PI * 0.09 * t);
      const pad =
        (Math.sin(2 * Math.PI * 98.0 * t) * 0.24 +
          Math.sin(2 * Math.PI * 146.83 * t) * 0.18 +
          Math.sin(2 * Math.PI * 174.61 * t) * 0.14 +
          Math.sin(2 * Math.PI * 220.0 * t) * 0.09) *
        swell;

      const white = Math.sin(i * 78.233) * 19341.123;
      const rnd = (white - Math.floor(white)) * 2 - 1;
      pink = pink * 0.992 + rnd * 0.008;

      bed[i] = pad + pink * 0.18;
    }
  }

  // Smooth intro/outro fade on bed
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.45), Math.floor(totalSamples / 4));
  for (let i = 0; i < fadeSamples; i++) {
    const g = i / fadeSamples;
    bed[i] *= g;
    bed[totalSamples - 1 - i] *= g;
  }

  return bed;
}

export interface MasterOutput {
  masterPcm44k: Float32Array;
  actualDurationSec: number;
  speechSpeedRatio: number;
  totalPauseSec: number;
  timeline: TimelineSegment[];
  waveformPeaks: number[];
  wavBlob: Blob;
  mp3Blob: Blob;
}

export function buildMasterMix(
  rawClips: RawSpeechClip[],
  tokens: ParsedScriptToken[],
  settings: MasterSettings
): MasterOutput {
  const sampleRate = MASTER_SAMPLE_RATE;
  const clipMap = new Map<string, RawSpeechClip>(rawClips.map((c) => [c.id, c]));

  // Resample all raw speech clips to 44.1 kHz once
  const speechTokens = tokens.filter((t) => t.type === "speech" && clipMap.has(t.id));
  const resampledMap = new Map<string, Float32Array>();
  let totalSpeechSec = 0;

  for (const tok of speechTokens) {
    const raw = clipMap.get(tok.id)!;
    const pcm44 = resampleLinearOrCubic(raw.pcmSamples, raw.sampleRate, sampleRate);
    resampledMap.set(tok.id, pcm44);
    totalSpeechSec += pcm44.length / sampleRate;
  }

  const pauseTokens = tokens.filter((t) => t.type === "pause");
  const scaledPauses = pauseTokens.map((t) => (t.baseDurationSec ?? 0.8) * settings.pauseScale);
  const sumScaledPauses = scaledPauses.reduce((acc, v) => acc + v, 0);

  let introPadSec = 0.22;
  let outroPadSec = 0.45;
  let finalPauses = [...scaledPauses];
  let speechSpeedRatio = 1.0;

  const targetSec = Math.max(5, Math.min(30, settings.targetDurationSec));
  const desiredTotal = totalSpeechSec + sumScaledPauses + introPadSec + outroPadSec;
  const delta = targetSec - desiredTotal;

  if (delta >= 0) {
    // Expand pauses & subtle breathing room without altering speech speed or pitch
    const maxExtraPad = Math.min(1.4, delta * 0.22);
    introPadSec = Math.min(0.6, introPadSec + maxExtraPad * 0.3);
    outroPadSec = Math.min(1.8, outroPadSec + maxExtraPad * 0.7);

    const remainingForPauses = targetSec - (totalSpeechSec + introPadSec + outroPadSec);
    if (finalPauses.length > 0 && sumScaledPauses > 0) {
      const factor = remainingForPauses / sumScaledPauses;
      finalPauses = finalPauses.map((p) => p * factor);
    } else {
      // No internal pauses: place remaining in outro
      outroPadSec = Math.max(0.2, targetSec - totalSpeechSec - introPadSec);
    }
  } else {
    // Need shorter total duration: first compress pads & pauses while keeping pitch 100% original
    const minIntro = 0.06;
    const minOutro = 0.14;
    const minEachPause = 0.08;
    const minTotalPauses = finalPauses.length * minEachPause;

    const availableForPausesAndPads = targetSec - totalSpeechSec;
    if (availableForPausesAndPads >= minIntro + minOutro + minTotalPauses) {
      // Speech fits at 1.00x! Only compress pauses proportionally
      introPadSec = minIntro;
      outroPadSec = minOutro;
      const budgetForPauses = availableForPausesAndPads - introPadSec - outroPadSec;
      if (finalPauses.length > 0 && sumScaledPauses > 0) {
        const shrinkFactor = budgetForPauses / sumScaledPauses;
        finalPauses = finalPauses.map((p) => Math.max(minEachPause, p * shrinkFactor));
        // Exact normalization after clamp
        const clampedSum = finalPauses.reduce((a, b) => a + b, 0);
        if (clampedSum > 0) {
          const fix = budgetForPauses / clampedSum;
          finalPauses = finalPauses.map((p) => p * fix);
        }
      } else {
        outroPadSec = Math.max(minOutro, availableForPausesAndPads - introPadSec);
      }
    } else {
      // Even with minimal pauses, speech exceeds targetSec -> apply pitch-preserving WSOLA
      introPadSec = minIntro;
      outroPadSec = minOutro;
      finalPauses = finalPauses.map(() => minEachPause);
      const availableForSpeech = Math.max(1.5, targetSec - introPadSec - outroPadSec - minTotalPauses);
      speechSpeedRatio = totalSpeechSec / availableForSpeech;
    }
  }

  // Build final speech clips (untouched if speechSpeedRatio === 1.0)
  const finalSpeechMap = new Map<string, Float32Array>();
  for (const tok of speechTokens) {
    const basePcm = resampledMap.get(tok.id)!;
    const processed =
      Math.abs(speechSpeedRatio - 1) < 0.01
        ? basePcm
        : timeScalePreservePitch(basePcm, sampleRate, speechSpeedRatio);
    finalSpeechMap.set(tok.id, processed);
  }

  // Assemble timeline & voice track
  const timeline: TimelineSegment[] = [];
  const pieces: Array<{ type: "speech" | "silence"; samples?: Float32Array; sampleCount: number }> = [];

  let cursorSec = 0;
  const introSamples = Math.round(introPadSec * sampleRate);
  if (introSamples > 0) {
    pieces.push({ type: "silence", sampleCount: introSamples });
    cursorSec += introSamples / sampleRate;
  }

  let pauseIdx = 0;
  let speechIdx = 0;

  for (const tok of tokens) {
    if (tok.type === "speech") {
      const pcm = finalSpeechMap.get(tok.id);
      if (!pcm) continue;
      speechIdx += 1;
      const dur = pcm.length / sampleRate;
      timeline.push({
        id: tok.id,
        type: "speech",
        label: `جملة ${speechIdx}`,
        text: tok.text,
        startSec: cursorSec,
        endSec: cursorSec + dur,
        durationSec: dur,
      });
      pieces.push({ type: "speech", samples: pcm, sampleCount: pcm.length });
      cursorSec += dur;
    } else {
      const pDur = finalPauses[pauseIdx] ?? 0.5;
      pauseIdx += 1;
      const pSamples = Math.max(0, Math.round(pDur * sampleRate));
      const actualDur = pSamples / sampleRate;
      timeline.push({
        id: tok.id,
        type: "pause",
        label: tok.pauseLabel ?? "وقفة",
        text: tok.rawText,
        startSec: cursorSec,
        endSec: cursorSec + actualDur,
        durationSec: actualDur,
        pauseKind: tok.pauseKind,
      });
      if (pSamples > 0) {
        pieces.push({ type: "silence", sampleCount: pSamples });
        cursorSec += actualDur;
      }
    }
  }

  const outroSamples = Math.max(0, Math.round(outroPadSec * sampleRate));
  if (outroSamples > 0) {
    pieces.push({ type: "silence", sampleCount: outroSamples });
    cursorSec += outroSamples / sampleRate;
  }

  const totalSamples = pieces.reduce((acc, p) => acc + p.sampleCount, 0);
  const voiceTrack = new Float32Array(totalSamples);
  const speechMask = new Uint8Array(totalSamples);

  let writePos = 0;
  for (const piece of pieces) {
    if (piece.type === "speech" && piece.samples) {
      voiceTrack.set(piece.samples, writePos);
      speechMask.fill(1, writePos, writePos + piece.sampleCount);
    }
    writePos += piece.sampleCount;
  }

  // Mix with optional background bed & automatic ducking
  const bedTrack = generateBackgroundBed(settings.backgroundBed, totalSamples, sampleRate);
  const bedMasterGain = Math.max(0.05, Math.min(0.28, settings.bedLevel / 100));
  const masterPcm44k = new Float32Array(totalSamples);

  // Asymmetric ducking envelope coefficients
  const attackCoeff = Math.exp(-1 / (sampleRate * 0.08));
  const releaseCoeff = Math.exp(-1 / (sampleRate * 0.34));
  let duckEnv = 1.0;

  for (let i = 0; i < totalSamples; i++) {
    const targetDuck = speechMask[i] === 1 ? 0.24 : 1.0;
    const coeff = targetDuck < duckEnv ? attackCoeff : releaseCoeff;
    duckEnv = coeff * duckEnv + (1 - coeff) * targetDuck;

    const mixed = voiceTrack[i] * 0.92 + bedTrack[i] * bedMasterGain * duckEnv;
    // Soft broadcast ceiling limiter (-0.8 dBFS)
    masterPcm44k[i] = Math.abs(mixed) > 0.85 ? Math.tanh(mixed * 1.06) * 0.91 : mixed;
  }

  const totalPauseSec = finalPauses.reduce((acc, v) => acc + v, 0);
  const actualDurationSec = totalSamples / sampleRate;
  const waveformPeaks = computeWaveformPeaks(masterPcm44k, 160);
  const wavBlob = encodeWavBlob(masterPcm44k, sampleRate);
  const mp3Blob = encodeMp3Blob(masterPcm44k, sampleRate, settings.mp3Bitrate);

  return {
    masterPcm44k,
    actualDurationSec,
    speechSpeedRatio,
    totalPauseSec,
    timeline,
    waveformPeaks,
    wavBlob,
    mp3Blob,
  };
}

export function computeWaveformPeaks(samples: Float32Array, barCount: number): number[] {
  const peaks: number[] = [];
  if (samples.length === 0) return new Array(barCount).fill(0.05);
  const blockSize = Math.max(1, Math.floor(samples.length / barCount));
  for (let b = 0; b < barCount; b++) {
    const start = b * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    let maxVal = 0;
    for (let i = start; i < end; i++) {
      const v = Math.abs(samples[i]);
      if (v > maxVal) maxVal = v;
    }
    peaks.push(Math.min(1, Math.max(0.04, maxVal)));
  }
  return peaks;
}

export function encodeWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

export function encodeMp3Blob(
  samples: Float32Array,
  sampleRate: number,
  bitrate: Mp3Bitrate
): Blob {
  const pcm16 = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }

  const encoder = new Mp3Encoder(1, sampleRate, bitrate);
  const chunkSize = 1152;
  const mp3Parts: Uint8Array[] = [];

  for (let i = 0; i < pcm16.length; i += chunkSize) {
    const chunk = pcm16.subarray(i, i + chunkSize);
    const encoded = encoder.encodeBuffer(chunk);
    if (encoded.length > 0) {
      mp3Parts.push(new Uint8Array(encoded));
    }
  }

  const flushed = encoder.flush();
  if (flushed.length > 0) {
    mp3Parts.push(new Uint8Array(flushed));
  }

  const blobParts: BlobPart[] = mp3Parts.map((part) => {
    const copy = new Uint8Array(part.byteLength);
    copy.set(part);
    return copy.buffer;
  });

  return new Blob(blobParts, { type: "audio/mpeg" });
}
