import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import type { SoundCue } from "@foundation/contracts";
import { soundTrackRate, synthesizeSoundTrack } from "@foundation/pixel-explainer";

export interface NarrationTrackClip {
  filePath: string;
  startMs: number;
}

/**
 * 按音效时间表合成 16 位单声道 PCM WAV。
 */
export function writeSoundTrack(file: string, durationMs: number, cues: readonly SoundCue[]): void {
  const samples = synthesizeSoundTrack(durationMs, cues);
  writeFileSync(file, encodeWav(samples));
}

/**
 * 若存在逐句人声音频，使用 FFmpeg 将人声轨按时间点与 ZzFX 音效轨混音输出。
 */
export function mixNarrationWithSoundTrack(
  sfxWavPath: string,
  narrationClips: readonly NarrationTrackClip[],
  outputWavPath: string,
  ffmpegBin: string,
): void {
  if (narrationClips.length === 0) return;

  const args: string[] = ["-hide_banner", "-loglevel", "error", "-y", "-i", sfxWavPath];
  const filterParts: string[] = ["[0:a]volume=0.85[sfx]"];
  const mixInputs: string[] = ["[sfx]"];

  narrationClips.forEach((clip, idx) => {
    const inputIdx = idx + 1;
    args.push("-i", clip.filePath);
    const delay = Math.max(0, Math.round(clip.startMs));
    const label = `v${idx}`;
    filterParts.push(`[${inputIdx}:a]adelay=${delay}|${delay},volume=1.0[${label}]`);
    mixInputs.push(`[${label}]`);
  });

  filterParts.push(
    `${mixInputs.join("")}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=0:normalize=0[out]`,
  );

  args.push("-filter_complex", filterParts.join(";"), "-map", "[out]", "-ar", "48000", "-ac", "2", outputWavPath);
  const res = spawnSync(ffmpegBin, args, { windowsHide: true, encoding: "utf8" });
  if (res.status !== 0) {
    throw new Error(`人声混音失败：${res.stderr || `退出码 ${res.status}`}`);
  }
}

function encodeWav(samples: Float32Array): Buffer {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples.length * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(soundTrackRate, 24);
  buffer.writeUInt32LE(soundTrackRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]!));
    buffer.writeInt16LE(Math.round(clamped * 32_767), 44 + i * 2);
  }
  return buffer;
}
