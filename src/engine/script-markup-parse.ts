import type { CyberDirectorPlan, PixelEffect, PixelEffectTarget } from "@foundation/contracts";
import { attr, childElements } from "./script-markup-attrs.js";
import type { MarkupBodyState } from "./script-markup-beats.js";
import { readMarkupBody } from "./script-markup-body.js";
import { libraryEffect, readInlineEffect } from "./script-markup-effect.js";
import { readMarkupSetup } from "./script-markup-setup.js";
import { parseMarkupTree, type MarkupIssue } from "./script-markup-tree.js";
import { readCyberPlan } from "./cyber-plan-input.js";
import { maxMomentEffects, maxRestyledCards, planEffectId, planEffectRequests } from "./cyber-plan-effects.js";

/** 分镜标记的解析结果：方案（有错误时为 null）、按节拍下标存放的特效与错误清单。 */
export interface ScriptMarkupResult {
  plan: CyberDirectorPlan | null;
  effects: Record<string, PixelEffect>;
  /** 需要特效设计专家按描述现场设计的特效数（关键时刻描述与卡片版式描述）。 */
  designs: number;
  issues: MarkupIssue[];
}

/** 解析时可引用的库内容。 */
export interface ScriptMarkupLibrary {
  effects?: readonly PixelEffect[];
}

/**
 * 解析分镜标记，直接产出导演方案：不经过编剧，节拍时间用句序号，特效来自内嵌 <effect> 或特效库。
 *
 * @param source - 标记原文。
 * @param library - 特效库等可引用的库内容。
 * @returns 方案、特效与错误；只要有错误，plan 就为 null。
 */
export function parseScriptMarkup(source: string, library: ScriptMarkupLibrary = {}): ScriptMarkupResult {
  const { root, issues } = parseMarkupTree(source);
  if (!root) return { plan: null, effects: {}, designs: 0, issues };
  const setup = readMarkupSetup(childElements(root, "setup")[0], issues);
  const state: MarkupBodyState = { setup, lines: [], beats: [], ids: new Map(), effects: new Map(), issues };
  const body = readMarkupBody(root, state);
  if (body.chapters.length > 8) issues.push({ line: root.line, message: `最多 8 个 <chapter>，现在有 ${body.chapters.length} 个。` });
  const effects = resolveEffects(state, library.effects ?? []);
  checkEffectRequests(state, effects);
  if (issues.length) return { plan: null, effects, designs: 0, issues: sorted(issues) };
  try {
    const plan = readCyberPlan({ title: attr(root, "title"), channel: attr(root, "channel"), chapters: body.chapters, locations: setup.locations,
      props: setup.props, cast: setup.cast, ...(body.opening ? { opening: body.opening } : {}), lines: state.lines, beats: state.beats });
    return { plan, effects, designs: planEffectRequests(plan).filter((request) => !effects[String(request.index)]).length, issues: [] };
  } catch (error) {
    return { plan: null, effects, designs: 0, issues: [{ line: root.line, message: error instanceof Error ? error.message : "方案不合法。" }] };
  }
}

/**
 * 把各节拍的特效来源变成特效：内嵌 <effect> 按规范校验，库编号从特效库复制；出错时记到对应行。
 *
 * @param state - 正文解析状态。
 * @param library - 特效库。
 * @returns 节拍下标 → 特效。
 */
function resolveEffects(state: MarkupBodyState, library: readonly PixelEffect[]): Record<string, PixelEffect> {
  const effects: Record<string, PixelEffect> = {};
  for (const [index, { source, line }] of state.effects) {
    const kind = state.beats[index]!.kind;
    const target = (kind === "fx" ? "moment" : kind) as PixelEffectTarget;
    try {
      effects[String(index)] = typeof source === "string" ? libraryEffect(library, source, planEffectId(index), target) : readInlineEffect(source, planEffectId(index), target);
    } catch (error) {
      state.issues.push({ line: typeof source === "string" ? line : source.line, message: `特效：${error instanceof Error ? error.message : "不合规。"}` });
    }
  }
  return effects;
}

/**
 * 检查交给特效设计专家的数量：关键时刻描述与卡片版式描述超出上限时报错，避免多写的被悄悄丢掉。
 *
 * @param state - 正文解析状态。
 * @param effects - 已解析出的特效（这些节拍不需要再设计）。
 * @returns 不返回值。
 */
function checkEffectRequests(state: MarkupBodyState, effects: Record<string, PixelEffect>): void {
  const pending = state.beats.flatMap((beat, index) => effects[String(index)] ? [] : [beat]);
  const moments = pending.filter((beat) => beat.kind === "fx" && beat.request).length;
  const cards = pending.filter((beat) => beat.kind !== "fx" && typeof beat.effect === "string" && beat.effect.trim()).length;
  if (moments > maxMomentEffects) state.issues.push({ line: 1, message: `写了 ${moments} 个只有画面描述的 <fx>，最多 ${maxMomentEffects} 个；其余请改用 use 或 <effect>，或删掉。` });
  if (cards > maxRestyledCards) state.issues.push({ line: 1, message: `写了 ${cards} 张带 effect 版式描述的卡片，最多 ${maxRestyledCards} 张。` });
}

/**
 * 按行号排序错误。
 *
 * @param issues - 错误清单。
 * @returns 排好序的新数组。
 */
function sorted(issues: readonly MarkupIssue[]): MarkupIssue[] {
  return [...issues].sort((left, right) => left.line - right.line);
}
