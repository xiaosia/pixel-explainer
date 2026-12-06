import { defaultOpeningOptions, defaultOpeningTemplate, type PixelOpeningOptions, type PixelOpeningTemplate } from "@foundation/contracts";
import type { CyberBeat, CyberCharacter, CyberDirectorPlan, LibraryCharacter, CyberEpisode, CyberLineVoice, CyberPlanAssets, PixelExplainerTransitionRules, PixelSubtitle } from "@foundation/contracts";
import { readCyberBeats } from "./cyber-beats-input.js";
import { readCyberEpisode } from "./cyber-episode-input.js";
import { planConverters, type PlanTiming } from "./cyber-plan-beats.js";
import { separateOverlays } from "./cyber-plan-overlap.js";
import { pruneKitReferences } from "./cyber-plan-ui.js";
import { planEffectId } from "./cyber-plan-effects.js";
import { directEpisode } from "./cyber-plan-direction.js";
import { buildScenes } from "./cyber-plan-scenes.js";
import { splitLineSubtitles } from "./cyber-plan-subtitles.js";

/** 句间停顿、片头与片尾留白。 */
export const planLineGapMs = 180;
export const planLeadMs = 300;
export const planTailMs = 900;

/** 编译结果：规格与被丢弃节拍的说明。 */
export interface CyberPlanCompileResult {
  episode: CyberEpisode;
  warnings: string[];
}

/**
 * 把导演方案与逐句配音时长编译成赛博规格：句子锚点换算为毫秒（开场钩子之后留出片头时间），连续同地点的句子合成一个场景，
 * 长句切成多条字幕；不合格的节拍单独丢弃并记录说明；再自动补角色反应与推拉镜头，最后对整期规格做严格校验。
 *
 * @param plan - 已校验的导演方案。
 * @param voices - 与口播句一一对应的配音结果；assetId 为空的是还没配音的草稿时长，不放进人声轨。
 * @param assets - 已生成的地点背景与道具图片。
 * @param rules - 全局转场规则，缺省用默认规则。
 * @param library - 角色库，按编号索引；方案里引用库角色时把外观快照写进规格。
 * @param opening - 项目选用的开头模板（为 null 时不插片头）与片头设置（含署名，始终写进规格）。
 * @returns 规格与警告。
 * @throws {Error} 配音数量不符或整期规格仍不合法时抛出。
 */
export function compileCyberPlan(plan: CyberDirectorPlan, voices: readonly CyberLineVoice[], assets: CyberPlanAssets,
  rules?: PixelExplainerTransitionRules, library: ReadonlyMap<string, LibraryCharacter> = new Map(),
  opening: { template: PixelOpeningTemplate | null; options: PixelOpeningOptions } = { template: defaultOpeningTemplate, options: defaultOpeningOptions }): CyberPlanCompileResult {
  if (voices.length !== plan.lines.length) throw new Error("配音数量与口播句数量不一致。");
  const starts: number[] = [];
  const template = opening.template;
  const openingMs = template ? opening.options.durationMs : 0;
  const openingAt = template ? Math.min(plan.opening?.hookLines ?? 0, plan.lines.length - 1) : -1;
  let openingStart = -1;
  let cursor = planLeadMs;
  voices.forEach((voice, index) => {
    if (index === openingAt) {
      openingStart = index === 0 ? 0 : cursor;
      cursor = openingStart + openingMs + planLineGapMs;
    }
    starts.push(cursor);
    cursor += voice.durationMs + planLineGapMs;
  });
  const durationMs = cursor - planLineGapMs + planTailMs;
  const timing: PlanTiming = {
    start: (line) => starts[clamp(line, starts.length)]!,
    end: (line) => starts[clamp(line, starts.length)]! + voices[clamp(line, voices.length)]!.durationMs,
    durationMs,
  };
  const warnings: string[] = [];
  const knownProps = new Set(plan.props.map((prop) => prop.id));
  const converted = plan.beats.flatMap((beat, index) => {
    const convert = planConverters[beat.kind];
    if (!convert) { warnings.push(`第 ${index + 1} 个节拍类型 ${beat.kind} 不支持，已跳过。`); return []; }
    const candidate = { id: `b${index + 1}`, kind: beat.kind, ...convert(beat, timing) } as Record<string, unknown>;
    const designed = assets.effects?.[String(index)];
    if (beat.kind === "fx") {
      if (!designed) return [];
      const span = plan.lines.slice(clamp(beat.line, plan.lines.length), clamp(beat.untilLine, plan.lines.length) + 1);
      Object.assign(candidate, { effectId: planEffectId(index), text: span.map((line) => line.text).join(" "), keywords: span.flatMap((line) => line.keywords) });
    } else if (designed) candidate.effectId = planEffectId(index);
    return [{ index, candidate }];
  });
  const cast = (plan.cast ?? []).map(({ library: libraryId, ...character }): CyberCharacter => {
    const entry = libraryId ? library.get(libraryId) : undefined;
    if (libraryId && !entry) warnings.push(`角色 ${character.name} 引用的角色库角色不存在，改用代码骨架。`);
    return entry ? { ...character, figure: entry.figure } : character;
  });
  const knownCast = new Set(cast.map((item) => item.id));
  const beats = separateOverlays(converted, warnings).flatMap(({ index, candidate }): CyberBeat[] => {
    for (const id of [candidate.propId, (candidate.morphTo as { propId?: string } | null | undefined)?.propId]) {
      if (typeof id === "string" && !knownProps.has(id)) { warnings.push(`第 ${index + 1} 个节拍引用了不存在的道具，已跳过。`); return []; }
    }
    if (candidate.kind === "prop") pruneKitReferences(candidate, plan.props.find((prop) => prop.id === candidate.propId), warnings, index);
    if (candidate.kind === "metaphor") {
      const slots = Array.isArray(candidate.slots) ? candidate.slots as string[] : [];
      const resolved = slots.map((slot) => knownProps.has(slot) || knownCast.has(slot) ? slot : "");
      if (resolved.some((slot, position) => slots[position] && !slot)) warnings.push(`第 ${index + 1} 个节拍的图片位引用了不存在的角色或道具，已改用默认形象。`);
      candidate.slots = resolved;
    }
    if (candidate.kind === "actor") {
      if (!knownCast.has(String(candidate.characterId))) { warnings.push(`第 ${index + 1} 个节拍引用了不存在的角色，已跳过。`); return []; }
      candidate.actions = keepKnownReferences(candidate.actions, knownCast, knownProps);
    }
    try { return readCyberBeats([candidate], durationMs); }
    catch (error) { warnings.push(`第 ${index + 1} 个节拍已跳过：${error instanceof Error ? error.message : "数据不合法"}`); return []; }
  });
  const subtitles: PixelSubtitle[] = plan.lines.flatMap((line, index) => splitLineSubtitles(line.text, line.keywords, timing.start(index), timing.end(index)));
  const scenes = buildScenes(plan, starts, durationMs, assets, rules);
  directEpisode(beats, scenes, starts);
  if (template && openingStart >= 0) beats.push({ id: "opening", kind: "opening", startMs: openingStart, endMs: openingStart + openingMs,
    template: `${template.look}-${template.accent}`, title: plan.title, tagline: plan.opening?.tagline ?? "", chapters: plan.chapters.slice(0, 8) });
  const usedEffects = new Set(beats.flatMap((beat) => "effectId" in beat && beat.effectId ? [beat.effectId] : []));
  const customEffects = Object.entries(assets.effects ?? {}).map(([index, effect]) => ({ ...effect, id: planEffectId(Number(index)) }))
    .filter((effect) => usedEffects.has(effect.id));
  const episode = readCyberEpisode({
    version: 2, theme: "cyber", title: plan.title, channel: plan.channel, durationMs, chapters: plan.chapters,
    props: plan.props.map((prop) => ({ ...prop, assetId: assets.props[prop.id] ?? null,
      ...(prop.states ? { states: prop.states.map((state, index) => ({ ...state, assetId: assets.props[index ? `${prop.id}#${state.id}` : prop.id] ?? null })) } : {}) })), cast,
    scenes, beats, subtitles,
    narration: voices.flatMap((voice, index) => voice.assetId ? [{ assetId: voice.assetId, startMs: starts[index]!, durationMs: voice.durationMs }] : []),
    opening: opening.options,
    ...(customEffects.length ? { customEffects } : {}),
  });
  return { episode, warnings };
}

/**
 * 去掉引用了不存在角色或道具的动作，保留其余动作。
 *
 * @param actions - 已换算的动作。
 * @param cast - 角色编号。
 * @param props - 道具编号。
 * @returns 可用的动作。
 */
function keepKnownReferences(actions: unknown, cast: ReadonlySet<string>, props: ReadonlySet<string>): unknown[] {
  return (Array.isArray(actions) ? actions : []).filter((action: { kind?: string; propId?: string | null; to?: string }) =>
    (action.kind !== "give" || cast.has(String(action.to))) && (!action.propId || props.has(action.propId)));
}

/**
 * 把序号限制在数组范围内。
 *
 * @param index - 序号。
 * @param length - 数组长度。
 * @returns 合法序号。
 */
function clamp(index: number, length: number): number {
  return Math.min(length - 1, Math.max(0, index));
}
