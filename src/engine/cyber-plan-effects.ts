import { pixelEffectTargetLabels, type CyberDirectorPlan, type CyberPlanBeat, type PixelEffect, type PixelEffectTarget } from "@foundation/contracts";
import type { DirectorFact } from "./cyber-director-facts.js";
import { extractEffectJson, readPixelEffect } from "./effect-input.js";

/** 每期最多现场设计的关键时刻与定制卡片数，控制文本调用次数。 */
export const maxMomentEffects = 5;
export const maxRestyledCards = 2;
/** 一个特效请求最多尝试几次（含把校验错误发回修正的次数）。 */
export const maxEffectAttempts = 3;

const restylable = new Set(["quote", "checklist", "compare", "big-number"]);

/** 编剧在方案里点名的一个定制特效：所在节拍、用途、画面要求与上下文。 */
export interface PlanEffectRequest {
  /** 导演方案 beats 的下标，也是素材表里的键。 */
  index: number;
  target: PixelEffectTarget;
  request: string;
  /** 这个节拍覆盖的句序号范围（含）。 */
  lineStart: number;
  lineEnd: number;
  /** 这个节拍期间的口播句。 */
  lines: string[];
  keywords: string[];
  /** 卡片节拍的数据（关键时刻为空对象），给设计师参考字段内容。 */
  data: Record<string, unknown>;
}

/**
 * 列出方案中需要现场设计的特效：fx 节拍（关键时刻）最多 maxMomentEffects 个，带 effect 要求的卡片最多 maxRestyledCards 个。
 *
 * @param plan - 导演方案。
 * @returns 特效请求。
 */
export function planEffectRequests(plan: CyberDirectorPlan): PlanEffectRequest[] {
  const requests: PlanEffectRequest[] = [];
  let moments = 0;
  let cards = 0;
  plan.beats.forEach((beat, index) => {
    const request = requestText(beat);
    if (!request) return;
    const isMoment = beat.kind === "fx";
    if (isMoment ? moments >= maxMomentEffects : !restylable.has(beat.kind) || cards >= maxRestyledCards) return;
    if (isMoment) moments += 1; else cards += 1;
    const span = plan.lines.slice(Math.max(0, beat.line), Math.max(beat.line, beat.untilLine) + 1);
    const { kind: _kind, line: _line, untilLine: _until, effect: _effect, request: _request, ...data } = beat;
    requests.push({ index, target: isMoment ? "moment" : beat.kind as PixelEffectTarget, request,
      lineStart: Math.max(0, beat.line), lineEnd: Math.max(beat.line, beat.untilLine), lines: span.map((line) => line.text), keywords: span.flatMap((line) => line.keywords).slice(0, 6), data: isMoment ? {} : data });
  });
  return requests;
}

/**
 * 定制特效在规格中的编号。
 *
 * @param index - 导演方案 beats 的下标。
 * @returns 编号，例如 ai-b12。
 */
export function planEffectId(index: number): string {
  return `ai-b${index + 1}`;
}

/**
 * 发给特效设计专家的用户消息：用途、画面要求、口播与卡片数据；修正时附上一版回复与校验错误。
 *
 * @param plan - 导演方案（取片名与频道）。
 * @param request - 特效请求。
 * @param previous - 上一次未通过校验的回复与错误。
 * @param facts - 这段口播引用的资料数据；设计时数字与文字必须取自这里。
 * @returns 用户消息正文。
 */
export function effectRequestMessage(plan: CyberDirectorPlan, request: PlanEffectRequest, previous: { raw: string; error: string } | null,
  facts: readonly DirectorFact[] = []): string {
  const lines = [
    `本期：《${plan.title}》（频道：${plan.channel}）`,
    `用途（target）：${request.target}（${pixelEffectTargetLabels[request.target]}）`,
    `编剧要的画面：${request.request}`,
    `这段口播（共 ${request.lines.length} 句，每句约 3 秒）：${request.lines.join(" / ")}`,
    facts.length ? `资料数据（画面里出现的数字与文字必须取自这里，不要改动数值）：${JSON.stringify(facts)}` : "",
    request.keywords.length ? `关键词：${request.keywords.join("、")}` : "",
    request.target === "moment" ? "这是关键时刻特效：画面完全由你设计，压在场景之上，持续这几句口播；不要压住顶部章节条（y<17）和底部字幕区（y>232）。"
      : `这张卡片的数据（按规范 2.4 的绑定字段引用，不要把内容写死）：${JSON.stringify(request.data)}`,
  ].filter(Boolean);
  if (previous) lines.push(`上一版没有通过校验：${previous.error}\n上一版回复：\n${previous.raw.slice(0, 12_000)}\n请修正这个问题，输出完整的 effect.json。`);
  return lines.join("\n");
}

/**
 * 解析并校验设计师的回复，编号改为规格内编号、标记为不参与轮换。
 *
 * @param reply - 模型回复。
 * @param request - 特效请求。
 * @returns 特效。
 * @throws {Error} 回复不是合规的 effect.json 或用途不符时抛出。
 */
export function readDesignedEffect(reply: string, request: PlanEffectRequest): PixelEffect {
  const value = extractEffectJson(reply) as Record<string, unknown>;
  const effect = readPixelEffect({ ...value, id: planEffectId(request.index) });
  if (effect.target !== request.target) throw new Error(`target 必须是 "${request.target}"。`);
  return { ...effect, enabled: false };
}

/**
 * 节拍里的特效要求：fx 写在 request，卡片写在 effect。
 *
 * @returns 去掉首尾空白、最多 120 字的要求；没有时为空字符串。
 */
function requestText(beat: CyberPlanBeat): string {
  const value = beat.kind === "fx" ? beat.request : beat.effect;
  return typeof value === "string" ? [...value.trim()].slice(0, 120).join("") : "";
}
