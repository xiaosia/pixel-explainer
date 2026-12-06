import type { SoundCue, SoundCueKind } from "@foundation/contracts";
import { buildZzfxSamples } from "./zzfx-synth.js";

/** 合成采样率。 */
export const soundTrackRate = 44_100;
const rate = soundTrackRate;

type Voice = (samples: Float32Array, startMs: number, pitch: number, gain: number) => void;

/**
 * 音效类型到合成函数的映射。全部用正弦与低通噪声，带几毫秒的起音，避免方波和瞬时起振带来的刺耳感。
 */
const voices: Record<Exclude<SoundCueKind, "zzfx">, Voice> = {
  impact: (samples, start, _, gain) => { sweep(samples, start, 220, 120, 48, 0.42 * gain, 10); noise(samples, start, 90, 0.06 * gain, 30, 0.08); },
  pop: (samples, start, pitch, gain) => sweep(samples, start, 90, pitch * 0.85, pitch, 0.13 * gain, 32),
  tick: (samples, start, _, gain) => tone(samples, start, 14, 1_150, 0.035 * gain, 120),
  glitch: (samples, start, _, gain) => { noise(samples, start - 80, 180, 0.07 * gain, 14, 0.12); tone(samples, start - 40, 120, 196, 0.04 * gain, 12); },
  alert: (samples, start, pitch, gain) => tone(samples, start, 140, pitch * 0.75, 0.07 * gain, 10),
  click: (samples, start, _, gain) => { tone(samples, start, 22, 1_300, 0.06 * gain, 90); noise(samples, start, 16, 0.03 * gain, 120, 0.3); },
  chime: (samples, start, _, gain) => { tone(samples, start, 420, 1_046, 0.08 * gain, 6); tone(samples, start + 90, 520, 1_568, 0.07 * gain, 5); },
  whoosh: (samples, start, _, gain) => swell(samples, start - 160, 320, 0.06 * gain),
};

/**
 * 按音效时间表合成单声道采样：很轻的低频铺底，再叠加各节拍音效；音效层整体过一道低通，削掉刺耳的高频。
 * 预览与导出共用，同一输入总是得到同一结果。
 *
 * @param durationMs - 总时长。
 * @param cues - 音效节拍。
 * @returns 采样率为 soundTrackRate 的浮点采样。
 */
export function synthesizeSoundTrack(durationMs: number, cues: readonly SoundCue[]): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.ceil(durationMs * rate / 1_000));
  const effects = new Float32Array(samples.length);
  for (const cue of cues) {
    if (cue.kind === "zzfx") mixZzfx(effects, cue);
    else voices[cue.kind](effects, cue.atMs, cue.pitch, cue.gain ?? 1);
  }
  lowPass(effects, 0.35);
  const bed = cues.length ? Math.max(...cues.map((cue) => cue.gain ?? 1)) : 0;
  for (let index = 0; index < samples.length; index += 1) {
    const t = index / rate;
    samples[index] = bed * 0.025 * Math.sin(2 * Math.PI * 55 * t) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 0.25 * t)) + effects[index]!;
  }
  return samples;
}

/** 起音包络：前 4 毫秒线性淡入，再按 decay 指数衰减。 */
function envelope(index: number, decay: number): number {
  const t = index / rate;
  return Math.min(1, t / 0.004) * Math.exp(-decay * t);
}

/** 叠加一个正弦音。 */
function tone(samples: Float32Array, startMs: number, lengthMs: number, frequency: number, gain: number, decay: number): void {
  const start = Math.floor(startMs * rate / 1_000);
  const length = Math.floor(lengthMs * rate / 1_000);
  for (let index = 0; index < length && start + index < samples.length; index += 1) {
    if (start + index < 0) continue;
    samples[start + index]! += Math.sin(2 * Math.PI * frequency * index / rate) * gain * envelope(index, decay);
  }
}

/** 叠加一个频率从 from 滑到 to 的正弦音（相位连续）。 */
function sweep(samples: Float32Array, startMs: number, lengthMs: number, from: number, to: number, gain: number, decay: number): void {
  const start = Math.floor(startMs * rate / 1_000);
  const length = Math.floor(lengthMs * rate / 1_000);
  let phase = 0;
  for (let index = 0; index < length && start + index < samples.length; index += 1) {
    phase += 2 * Math.PI * (from + (to - from) * index / length) / rate;
    if (start + index >= 0) samples[start + index]! += Math.sin(phase) * gain * envelope(index, decay);
  }
}

/** 叠加一段固定种子的低通噪声；smooth 越小越闷。 */
function noise(samples: Float32Array, startMs: number, lengthMs: number, gain: number, decay: number, smooth: number): void {
  const start = Math.floor(startMs * rate / 1_000);
  const length = Math.floor(lengthMs * rate / 1_000);
  let seed = Math.abs(start) + 1;
  let value = 0;
  for (let index = 0; index < length && start + index < samples.length; index += 1) {
    seed = (Math.imul(seed, 1_103_515_245) + 12_345) >>> 0;
    value += ((seed / 4_294_967_296) * 2 - 1 - value) * smooth;
    if (start + index >= 0) samples[start + index]! += value * 3 * gain * envelope(index, decay);
  }
}

/** 转场的“呼”声：低通噪声先渐强再渐弱，低通逐渐打开。 */
function swell(samples: Float32Array, startMs: number, lengthMs: number, gain: number): void {
  const start = Math.floor(startMs * rate / 1_000);
  const length = Math.floor(lengthMs * rate / 1_000);
  let seed = Math.abs(start) + 7;
  let value = 0;
  for (let index = 0; index < length && start + index < samples.length; index += 1) {
    const p = index / length;
    seed = (Math.imul(seed, 1_103_515_245) + 12_345) >>> 0;
    value += ((seed / 4_294_967_296) * 2 - 1 - value) * (0.02 + 0.1 * p);
    if (start + index >= 0) samples[start + index]! += value * 4 * gain * Math.sin(Math.PI * p);
  }
}

/** 单极点低通，原地处理；系数越小越闷。 */
function lowPass(samples: Float32Array, factor: number): void {
  let value = 0;
  for (let index = 0; index < samples.length; index += 1) {
    value += (samples[index]! - value) * factor;
    samples[index] = value;
  }
}

/** ZzFX 主音量，与原版默认一致。 */
const zzfxMaster = 0.3;
/** 单个 ZzFX 音效的最大长度（毫秒）。 */
const zzfxMaxMs = 3_000;

/**
 * 把一个 ZzFX 音效节拍混进音效层：按参数生成采样，限制最大长度，乘以主音量与节拍音量后叠加。
 *
 * @param samples - 音效层采样。
 * @param cue - zzfx 音效节拍，params 为 ZzFX 参数数组。
 * @returns 不返回值。
 */
function mixZzfx(samples: Float32Array, cue: SoundCue): void {
  const wave = buildZzfxSamples(cue.params ?? [], rate);
  const start = Math.floor(cue.atMs * rate / 1_000);
  const length = Math.min(wave.length, Math.floor(zzfxMaxMs * rate / 1_000));
  const gain = zzfxMaster * (cue.gain ?? 1);
  for (let index = 0; index < length && start + index < samples.length; index += 1) {
    if (start + index >= 0) samples[start + index]! += wave[index]! * gain;
  }
}
