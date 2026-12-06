import type { CyberBeat, CyberDecor, CyberEpisode, CyberNarrationClip, CyberProp, CyberScene, ExplainerEpisode, PixelEffect } from "@foundation/contracts";
import { readCyberBeats } from "./cyber-beats-input.js";
import { readCamera } from "./cyber-camera-input.js";
import { readPropKit, requirePropKitReferences } from "./cyber-prop-kit-input.js";
import { readPixelUiKit } from "./ui-kit-input.js";
import { readCast, requireCastReferences } from "./cyber-cast-input.js";
import { readRenderStyle } from "./effects-input.js";
import { readOpeningOptions } from "./opening-input.js";
import { readPixelEffect } from "./effect-input.js";
import { readAmbience, readPixelAtmosphere } from "./atmosphere-input.js";
import { requireEffectReferences } from "./cyber-effect-references.js";
import { readPixelSound } from "./sound-input.js";
import { pixelEpisodeMaxDurationMs, readPixelEpisode, readPixelSubtitles } from "./episode-input.js";
import { readChoice, readList, readNumber, readRecord, readSpan, readText, readTime } from "./validation-primitives.js";

/**
 * 按版本校验任意像素讲解规格：v2 为赛博主题，其余按 v1 经典主题校验。
 *
 * @param value - 未信任的规格。
 * @returns 规范化后的规格。
 * @throws {Error} 规格不合法时抛出。
 */
export function readExplainerEpisode(value: unknown): ExplainerEpisode {
  return readRecord(value, "像素讲解规格").version === 2 ? readCyberEpisode(value) : readPixelEpisode(value);
}

/**
 * 校验赛博主题规格；手写文件和文本模型输出都必须经过这里。
 *
 * @param value - 未信任的规格。
 * @returns 规范化、按时间排序的规格。
 * @throws {Error} 章节、场景、节拍或字幕不合法时抛出。
 */
export function readCyberEpisode(value: unknown): CyberEpisode {
  const record = readRecord(value, "赛博讲解规格");
  if (record.version !== 2 || record.theme !== "cyber") throw new Error("赛博讲解规格必须为 version 2、theme cyber。");
  const durationMs = Math.round(readNumber(record.durationMs, 1_000, pixelEpisodeMaxDurationMs, "总时长"));
  const chapters = readList(record.chapters, "章节", 1, 8).map((item, index) => readText(item, `第 ${index + 1} 个章节`, 10));
  const props = readProps(record.props ?? []);
  const beats = readCyberBeats(record.beats, durationMs);
  requirePropReferences(beats, props);
  requirePropKitReferences(beats, props);
  const cast = readCast(record.cast ?? []);
  requireCastReferences(beats, cast, new Set(props.map((prop) => prop.id)));
  const customEffects = record.customEffects === undefined ? [] : readList(record.customEffects, "定制特效", 0, 40).map(readPixelEffect);
  requireEffectReferences(beats, customEffects);
  return {
    version: 2,
    theme: "cyber",
    title: readText(record.title, "标题", 20),
    channel: readText(record.channel, "频道名", 12),
    durationMs,
    chapters,
    props,
    cast,
    scenes: requireDecorProps(readScenes(record.scenes, durationMs, chapters.length), props),
    beats,
    subtitles: readPixelSubtitles(record.subtitles, durationMs),
    narration: readNarration(record.narration ?? [], durationMs),
    ...(record.style === undefined ? {} : { style: readRenderStyle(record.style) }),
    ...(record.opening === undefined ? {} : { opening: readOpeningOptions(record.opening) }),
    ...(record.effects === undefined ? {} : { effects: readList(record.effects, "库特效", 0, 200).map(readPixelEffect) }),
    ...(record.sounds === undefined ? {} : { sounds: readList(record.sounds, "库音效", 0, 200).map(readPixelSound) }),
    ...(record.atmospheres === undefined ? {} : { atmospheres: readList(record.atmospheres, "库光效", 0, 100).map(readPixelAtmosphere) }),
    ...(customEffects.length ? { customEffects } : {}),
    ...(record.uiKit === undefined ? {} : { uiKit: readPixelUiKit(record.uiKit) }),
  };
}

/**
 * 校验人声片段：资产 ID 与在时间轴上的位置。
 *
 * @param value - 未信任的片段数组。
 * @param durationMs - 单期总时长。
 * @returns 按开始时间排序的片段。
 * @throws {Error} 资产缺失或时间越界时抛出。
 */
function readNarration(value: unknown, durationMs: number): CyberNarrationClip[] {
  return readList(value, "人声片段", 0, 5_000).map((item, index) => {
    const fields = readRecord(item, `第 ${index + 1} 段人声`);
    return { assetId: readText(fields.assetId, `第 ${index + 1} 段人声资产`, 80),
      startMs: readTime(fields.startMs, durationMs, `第 ${index + 1} 段人声开始时间`),
      durationMs: Math.round(readNumber(fields.durationMs, 1, durationMs, `第 ${index + 1} 段人声时长`)) };
  }).sort((left, right) => left.startMs - right.startMs);
}

/**
 * 校验道具表：编号唯一，提示词可以为空。
 *
 * @param value - 未信任的道具数组。
 * @returns 道具表。
 * @throws {Error} 编号重复或字段不合法时抛出。
 */
function readProps(value: unknown): CyberProp[] {
  const ids = new Set<string>();
  return readList(value, "道具", 0, 2_000).map((item, index) => {
    const label = `第 ${index + 1} 个道具`;
    const fields = readRecord(item, label);
    const id = readText(fields.id, `${label}编号`, 40);
    if (ids.has(id)) throw new Error(`${label}编号重复。`);
    ids.add(id);
    return { id, name: readText(fields.name, `${label}名称`, 12),
      prompt: typeof fields.prompt === "string" ? fields.prompt.trim().slice(0, 600) : "",
      assetId: fields.assetId == null ? null : readText(fields.assetId, `${label}图片资产`, 80), ...readPropKit(fields, label) };
  });
}

/**
 * 校验场景陈设：引用的道具、脚底位置、地面高度与高度。
 *
 * @param value - 未信任的陈设数组。
 * @param label - 所属场景名。
 * @returns 陈设列表。
 * @throws {Error} 字段不合法时抛出。
 */
function readDecor(value: unknown, label: string): CyberDecor[] {
  return readList(value, `${label}陈设`, 0, 30).map((item, index) => {
    const fields = readRecord(item, `${label}第 ${index + 1} 件陈设`);
    return { propId: readText(fields.propId, `${label}陈设道具`, 40), x: readNumber(fields.x, -40, 520, `${label}陈设横坐标`),
      ground: readNumber(fields.ground, 60, 270, `${label}陈设地面高度`), height: readNumber(fields.height, 8, 200, `${label}陈设高度`) };
  });
}

/**
 * 确认场景陈设引用的道具都在道具表中。
 *
 * @param scenes - 场景。
 * @param props - 道具表。
 * @returns 原场景。
 * @throws {Error} 引用了不存在的道具时抛出。
 */
function requireDecorProps(scenes: CyberScene[], props: CyberProp[]): CyberScene[] {
  const ids = new Set(props.map((prop) => prop.id));
  for (const scene of scenes) for (const item of scene.decor) if (!ids.has(item.propId)) throw new Error(`场景 ${scene.id} 的陈设引用了不存在的道具 ${item.propId}。`);
  for (const scene of scenes) {
    if (scene.shot === "close" && !scene.illustrated && (!scene.focus || !ids.has(scene.focus))) throw new Error(`场景 ${scene.id} 是特写，但没有对准存在的道具。`);
  }
  return scenes;
}

/**
 * 确认道具节拍引用的道具都在道具表中。
 *
 * @param beats - 节拍。
 * @param props - 道具表。
 * @returns 全部存在时正常结束。
 * @throws {Error} 引用了不存在的道具时抛出。
 */
function requirePropReferences(beats: CyberBeat[], props: CyberProp[]): void {
  const ids = new Set(props.map((prop) => prop.id));
  for (const beat of beats) {
    if (beat.kind !== "prop") continue;
    for (const id of [beat.propId, beat.morphTo?.propId]) {
      if (id && !ids.has(id)) throw new Error(`节拍 ${beat.id} 引用了不存在的道具 ${id}。`);
    }
  }
}

/**
 * 校验场景：从 0 开始首尾相接覆盖全片。
 *
 * @param value - 未信任的场景数组。
 * @param durationMs - 单期总时长。
 * @param chapterCount - 章节数。
 * @returns 按时间排序的场景。
 * @throws {Error} 场景不连续、章节越界或镜头不合法时抛出。
 */
function readScenes(value: unknown, durationMs: number, chapterCount: number): CyberScene[] {
  const scenes = readList(value, "场景", 1, 5_000).map((item, index) => {
    const label = `第 ${index + 1} 个场景`;
    const fields = readRecord(item, label);
    const span = readSpan(fields, durationMs, label);
    return {
      id: readText(fields.id, `${label}编号`, 40),
      ...span,
      chapter: Math.round(readNumber(fields.chapter, 0, chapterCount - 1, `${label}章节`)),
      backgroundAssetId: fields.backgroundAssetId == null ? null : readText(fields.backgroundAssetId, `${label}背景资产`, 80),
      backgroundPrompt: typeof fields.backgroundPrompt === "string" ? fields.backgroundPrompt.trim().slice(0, 600) : "",
      ambience: readAmbience(fields.ambience, `${label}氛围`),
      decor: readDecor(fields.decor ?? [], label),
      transition: readChoice(fields.transition ?? "cut", ["cut", "dissolve", "slide", "zoom", "iris", "glitch"] as const, `${label}转场`),
      shot: readChoice(fields.shot ?? "wide", ["wide", "medium", "close"] as const, `${label}景别`),
      focus: fields.focus == null ? null : readText(fields.focus, `${label}焦点`, 40),
      illustrated: fields.illustrated === true,
      camera: readCamera(fields.camera ?? [], span, durationMs, label),
    };
  }).sort((left, right) => left.startMs - right.startMs);
  scenes.forEach((scene, index) => {
    const expected = index === 0 ? 0 : scenes[index - 1]!.endMs;
    if (scene.startMs !== expected) throw new Error("场景必须从 0 开始首尾相接，不能重叠或留空。");
  });
  if (scenes.at(-1)!.endMs !== durationMs) throw new Error("最后一个场景必须在总时长结束。");
  return scenes;
}
