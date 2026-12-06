import type { CyberEpisode, PixelSound, PixelSoundTrigger, SoundCue } from "@foundation/contracts";
import { buildZzfxSamples } from "./zzfx-synth.js";

/** ZzFX 音效的最大长度（毫秒）：防止异常参数撑出超长音频。 */
const maxSoundMs = 3_000;

/**
 * 从规格里推导每种触发事件发生的时刻：角色的跳起、递出、抛出、拿到、变身、欢呼、垂头、惊讶，以及隐喻道具的逐项出现、判定与金币堆崩散。
 *
 * @param episode - 赛博规格。
 * @returns 各触发事件的时刻（毫秒）；没有发生的事件为空数组。
 */
export function soundEvents(episode: CyberEpisode): Record<PixelSoundTrigger, number[]> {
  const events: Record<PixelSoundTrigger, number[]> = { "actor.get": [], "actor.upgrade": [], "actor.give": [], "actor.jump": [], "actor.throw": [],
    "actor.cheer": [], "actor.slump": [], "actor.surprise": [], "metaphor.item": [], "metaphor.verdict": [], "metaphor.drain": [] };
  for (const beat of episode.beats) {
    if (beat.kind === "actor") {
      for (const action of beat.actions) {
        if (action.kind === "jump") events["actor.jump"].push(action.atMs);
        else if (action.kind === "give") events["actor.give"].push(action.atMs);
        else if (action.kind === "throw") events["actor.throw"].push(action.atMs);
        else if (action.kind === "hold" && action.effect === "pop") events["actor.get"].push(action.atMs);
        else if (action.kind === "hold" && action.effect === "morph") events["actor.upgrade"].push(action.atMs);
        else if (action.kind === "pose" && action.pose === "cheer") events["actor.cheer"].push(action.atMs);
        else if (action.kind === "pose" && action.pose === "slump") events["actor.slump"].push(action.atMs);
        else if (action.kind === "emote" && action.emote === "!") events["actor.surprise"].push(action.atMs);
      }
    } else if (beat.kind === "metaphor") {
      if (beat.variant === "coin-pile") events["metaphor.drain"].push(...beat.items.map((item) => item.atMs));
      else events["metaphor.item"].push(...beat.items.map((item) => item.atMs));
      if (beat.verdictAtMs !== null) events["metaphor.verdict"].push(beat.verdictAtMs);
    }
  }
  return events;
}

/**
 * 把音效库里已启用的 ZzFX 音效排到时间线上：同一事件有多个启用音效时轮流使用，避免重复单调；
 * sample 音效暂不播放（预留）。
 *
 * @param episode - 赛博规格，sounds 为空或缺省时没有库音效。
 * @returns 库音效的音效节拍；同一触发事件为一组，互不去重。
 */
export function librarySoundCues(episode: CyberEpisode): SoundCue[] {
  const byTrigger = new Map<PixelSoundTrigger, PixelSound[]>();
  for (const sound of episode.sounds ?? []) {
    if (!sound.enabled || sound.engine.kind !== "zzfx") continue;
    byTrigger.set(sound.trigger, [...byTrigger.get(sound.trigger) ?? [], sound]);
  }
  if (!byTrigger.size) return [];
  const events = soundEvents(episode);
  return [...byTrigger].flatMap(([trigger, sounds]) => events[trigger].map((atMs, index): SoundCue => {
    const sound = sounds[index % sounds.length]!;
    return { kind: "zzfx", atMs, pitch: 0, gain: sound.volume, params: sound.engine.kind === "zzfx" ? sound.engine.params : [], group: trigger };
  }));
}

/**
 * 估算一个 ZzFX 音效的长度，用来在界面上提示异常参数。
 *
 * @param params - ZzFX 参数数组。
 * @param sampleRate - 采样率。
 * @returns 音效长度（毫秒），封顶 maxSoundMs。
 */
export function zzfxLengthMs(params: readonly number[], sampleRate = 44_100): number {
  return Math.min(maxSoundMs, Math.round(buildZzfxSamples(params, sampleRate).length * 1_000 / sampleRate));
}
