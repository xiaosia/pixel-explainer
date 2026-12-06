import type { PixelEpisode, PixelSpeechSpan, PixelSubtitle } from "@foundation/contracts";
import { readPixelBeats } from "./episode-beats.js";
import { readPixelCharacterLook, readPixelPalette } from "./episode-look.js";
import { readList, readRecord, readSpan, readText } from "./validation-primitives.js";

/** 单期像素讲解允许的最长时长，避免误配置导致超长逐帧渲染。 */
export const pixelEpisodeMaxDurationMs = 60 * 60_000;

/**
 * 校验一期像素讲解时间轴；手写文件和文本模型输出都必须经过这里。
 *
 * @param value - 未信任的单期规格。
 * @returns 规范化、按时间排序的单期规格。
 * @throws {Error} 版本、时长、外观、字幕、说话区间或组件事件不合法时抛出。
 */
export function readPixelEpisode(value: unknown): PixelEpisode {
  const record = readRecord(value, "像素讲解规格");
  if (record.version !== 1) throw new Error("像素讲解规格版本必须为 1。");
  const durationMs = record.durationMs;
  if (!Number.isSafeInteger(durationMs) || (durationMs as number) < 1_000
    || (durationMs as number) > pixelEpisodeMaxDurationMs) {
    throw new Error("像素讲解总时长必须在 1 秒到 10 分钟之间。");
  }
  const duration = durationMs as number;
  const background = readRecord(record.background, "背景");
  return {
    version: 1,
    title: readText(record.title, "标题", 40),
    durationMs: duration,
    palette: readPixelPalette(record.palette),
    character: readPixelCharacterLook(record.character),
    background: { assetId: background.assetId == null ? null : readText(background.assetId, "背景资产", 80) },
    speech: readSpeech(record.speech, duration),
    subtitles: readPixelSubtitles(record.subtitles, duration),
    beats: readPixelBeats(record.beats, duration),
  };
}

/**
 * 校验人物说话区间。
 *
 * @param value - 未信任的区间数组。
 * @param durationMs - 单期总时长。
 * @returns 按开始时间排序的区间。
 * @throws {Error} 区间越界时抛出。
 */
function readSpeech(value: unknown, durationMs: number): PixelSpeechSpan[] {
  return readList(value, "说话区间", 0, 200)
    .map((item, index) => readSpan(readRecord(item, "说话区间"), durationMs, `第 ${index + 1} 个说话区间`))
    .sort((left, right) => left.startMs - right.startMs);
}

/**
 * 校验单行字幕，并要求字幕之间不重叠。
 *
 * @param value - 未信任的字幕数组。
 * @param durationMs - 单期总时长。
 * @returns 按开始时间排序的字幕。
 * @throws {Error} 文本超出单行宽度、关键词不在文本内或时间重叠时抛出。
 */
export function readPixelSubtitles(value: unknown, durationMs: number): PixelSubtitle[] {
  const subtitles = readList(value, "字幕", 1, 10_000).map((item, index) => {
    const label = `第 ${index + 1} 条字幕`;
    const record = readRecord(item, label);
    const text = readText(record.text, label, 22);
    const keywords = readList(record.keywords ?? [], `${label}关键词`, 0, 4)
      .map((word) => readText(word, `${label}关键词`, 10));
    if (keywords.some((word) => !text.includes(word))) throw new Error(`${label}关键词必须出现在字幕文本中。`);
    return { ...readSpan(record, durationMs, label), text, keywords };
  }).sort((left, right) => left.startMs - right.startMs);
  subtitles.forEach((item, index) => {
    if (index > 0 && item.startMs < subtitles[index - 1]!.endMs) throw new Error("字幕时间不能重叠。");
  });
  return subtitles;
}
