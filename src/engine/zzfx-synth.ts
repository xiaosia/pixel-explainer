/*
 * 本文件的合成算法移植自 ZzFX（Zuper Zmall Zound Zynth v1.4.0）的 buildSamples。
 * https://github.com/KilledByAPixel/ZzFX
 *
 * ZzFX MIT License
 * Copyright (c) 2019 - Frank Force
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * 与原版的差别：去掉了播放与 AudioContext，只保留生成采样的纯计算；随机性参数固定按 0 处理，
 * 同一组参数总是得到同一段采样，预览与导出一致。
 */

const PI2 = Math.PI * 2;

/** ZzFX 的 21 个参数，缺省或为 null 的项用原版缺省值（随机性除外，固定为 0）。 */
interface ZzfxParameters {
  volume: number; frequency: number; attack: number; sustain: number; release: number; shape: number; shapeCurve: number;
  slide: number; deltaSlide: number; pitchJump: number; pitchJumpTime: number; repeatTime: number; noise: number; modulation: number;
  bitCrush: number; delay: number; sustainVolume: number; decay: number; tremolo: number; filter: number;
}

/**
 * 按原版顺序把参数数组解成具名参数。
 *
 * @param p - ZzFX 参数数组，可以比 21 项短。
 * @returns 具名参数。
 */
function named(p: readonly number[]): ZzfxParameters {
  const at = (index: number, fallback: number) => Number.isFinite(p[index]) ? p[index]! : fallback;
  return { volume: at(0, 1), frequency: at(2, 220), attack: at(3, 0), sustain: at(4, 0), release: at(5, 0.1), shape: at(6, 0), shapeCurve: at(7, 1),
    slide: at(8, 0), deltaSlide: at(9, 0), pitchJump: at(10, 0), pitchJumpTime: at(11, 0), repeatTime: at(12, 0), noise: at(13, 0),
    modulation: at(14, 0), bitCrush: at(15, 0), delay: at(16, 0), sustainVolume: at(17, 1), decay: at(18, 0), tremolo: at(19, 0), filter: at(20, 0) };
}

/**
 * 生成一段 ZzFX 音效的采样（单声道，未乘主音量）。
 *
 * @param params - ZzFX 参数数组，顺序同原版：音量、随机性（忽略）、频率、起音、持续、释放、波形、曲线、滑音、滑音加速、
 * 跳音、跳音时间、重复、噪声、调制、位压缩、延迟、持续音量、衰减、颤音、滤波。
 * @param sampleRate - 采样率。
 * @returns 浮点采样；参数导致长度为 0 时为空数组。
 */
export function buildZzfxSamples(params: readonly number[], sampleRate: number): Float32Array<ArrayBuffer> {
  const o = named(params);
  const sign = (v: number) => v < 0 ? -1 : 1;
  let slide = o.slide * 500 * PI2 / sampleRate / sampleRate;
  const startSlide = slide;
  let frequency = o.frequency * PI2 / sampleRate;
  let startFrequency = frequency;
  let modOffset = 0; let repeat = 0; let crush = 0; let jump = 1;
  let t = 0; let s = 0;
  const w = PI2 * Math.abs(o.filter) * 2 / sampleRate;
  const cos = Math.cos(w); const alpha = Math.sin(w) / 2 / 2;
  const a0 = 1 + alpha; const a1 = -2 * cos / a0; const a2 = (1 - alpha) / a0;
  const b0 = (1 + sign(o.filter) * cos) / 2 / a0; const b1 = -(sign(o.filter) + cos) / a0; const b2 = b0;
  let x1 = 0; let x2 = 0; let y1 = 0; let y2 = 0;
  const attack = o.attack * sampleRate || 9;
  const decay = o.decay * sampleRate; const sustain = o.sustain * sampleRate; const release = o.release * sampleRate;
  const delay = o.delay * sampleRate;
  const deltaSlide = o.deltaSlide * 500 * PI2 / sampleRate ** 3;
  const modulation = o.modulation * PI2 / sampleRate;
  const pitchJump = o.pitchJump * PI2 / sampleRate;
  const pitchJumpTime = o.pitchJumpTime * sampleRate;
  const repeatTime = o.repeatTime * sampleRate | 0;
  const length = attack + decay + sustain + release + delay | 0;
  const b = new Float32Array(length > 0 ? length : 0);
  const crushEvery = o.bitCrush * 100 | 0;
  for (let i = 0; i < length; b[i++] = s * o.volume) {
    if (!(++crush % crushEvery)) {
      s = wave(o.shape, t, o.shapeCurve);
      s = (repeatTime ? 1 - o.tremolo + o.tremolo * Math.sin(PI2 * i / repeatTime) : 1) * (o.shape > 4 ? s : sign(s) * Math.abs(s) ** o.shapeCurve)
        * envelope(i, length, attack, decay, sustain, release, delay, o.sustainVolume);
      s = delay ? s / 2 + (delay > i ? 0 : (i < length - delay ? 1 : (length - i) / delay) * b[i - delay | 0]! / 2 / o.volume) : s;
      if (o.filter) { const y = b2 * x2 + b1 * (x2 = x1) + b0 * (x1 = s) - a2 * y2 - a1 * (y2 = y1); s = y1 = y; }
    }
    const f = (frequency += slide += deltaSlide) * Math.cos(modulation * modOffset++);
    t += f + f * o.noise * (i * i * PI2 % 2 - 1);
    if (jump && ++jump > pitchJumpTime) { frequency += pitchJump; startFrequency += pitchJump; jump = 0; }
    if (repeatTime && !(++repeat % repeatTime)) { frequency = startFrequency; slide = startSlide; jump ||= 1; }
  }
  return b;
}

/**
 * 波形：0 正弦，1 三角，2 锯齿，3 截断正切，4 噪声，5 占空比方波。
 *
 * @param shape - 波形编号。
 * @param t - 相位。
 * @param curve - 曲线参数（方波占空比用）。
 * @returns 波形值。
 */
function wave(shape: number, t: number, curve: number): number {
  if (!shape) return Math.sin(t);
  if (shape <= 1) return 1 - 4 * Math.abs(Math.round(t / PI2) - t / PI2);
  if (shape <= 2) return 1 - (2 * t / PI2 % 2 + 2) % 2;
  if (shape <= 3) return Math.max(Math.min(Math.tan(t), 1), -1);
  if (shape <= 4) return Math.sin(t ** 3);
  return t / PI2 % 1 < curve / 2 ? 1 : -1;
}

/**
 * 音量包络：起音、衰减、持续、释放，释放之后为 0。
 *
 * @param i - 采样序号。
 * @param length - 总长度。
 * @param attack - 起音长度。
 * @param decay - 衰减长度。
 * @param sustain - 持续长度。
 * @param release - 释放长度。
 * @param delay - 延迟长度。
 * @param sustainVolume - 持续音量。
 * @returns 包络系数。
 */
function envelope(i: number, length: number, attack: number, decay: number, sustain: number, release: number, delay: number, sustainVolume: number): number {
  if (i < attack) return i / attack;
  if (i < attack + decay) return 1 - (i - attack) / decay * (1 - sustainVolume);
  if (i < attack + decay + sustain) return sustainVolume;
  if (i < length - delay) return (length - i - delay) / release * sustainVolume;
  return 0;
}
