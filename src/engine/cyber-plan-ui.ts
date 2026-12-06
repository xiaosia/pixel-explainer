import type { CyberPlanBeat, CyberPlanProp } from "@foundation/contracts";
import type { PlanTiming } from "./cyber-plan-beats.js";

type Fields = Record<string, unknown>;

/** 随台词出现一次就消失的组件显示时长上限（毫秒）。 */
const holdMs: Record<string, number> = { "chapter-bar": 2_000, "float-text": 1_100, "item-get": 3_000, unlock: 3_000, "level-card": 2_500, "level-up": 2_200, combo: 4_000,
  gacha: 4_000, save: 2_500, warning: 3_000, loading: 3_500, pause: 3_000 };

/**
 * 截断文字。
 *
 * @param value - 方案中的文字。
 * @param max - 最大字符数。
 * @returns 截断后的文字；不是字符串时返回空串。
 */
function clip(value: unknown, max: number): string {
  return typeof value === "string" ? [...value.trim()].slice(0, max).join("") : "";
}

/**
 * 编号规范化，与道具、状态、槽位编号在方案里的写法一致。
 *
 * @param value - 方案中的编号。
 * @returns 小写、非字母数字替换为连字符的编号。
 */
function slug(value: unknown): string {
  const cleaned = typeof value === "string" ? value.trim().toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 40) : "";
  return cleaned.replace(/^-+|-+$/gu, "");
}

/**
 * 句序号换算成落在区间内部的毫秒；缺省时用备用值，并保证严格位于区间内。
 *
 * @param line - 方案中的句序号。
 * @param timing - 时间上下文。
 * @param span - 组件显示区间。
 * @param fallback - 没写句序号时使用的毫秒。
 * @returns 位于 [start+1, end-1] 的毫秒。
 */
function within(line: unknown, timing: PlanTiming, span: { startMs: number; endMs: number }, fallback: number): number {
  const value = typeof line === "number" && Number.isFinite(line) ? timing.start(Math.round(line)) : fallback;
  return Math.min(span.endMs - 1, Math.max(span.startMs + 1, value));
}

/**
 * 读取可选的对象数组并限制长度。
 *
 * @param value - 方案中的值。
 * @param max - 最多保留的项数。
 * @returns 对象数组；不是数组时为空数组。
 */
function records(value: unknown, max: number): Fields[] {
  return (Array.isArray(value) ? value : []).slice(0, max).filter((item): item is Fields => Boolean(item) && typeof item === "object");
}

/**
 * 数字或数字形式的字符串转数值，去掉千分位逗号；无法转换时原样返回交给校验报错。
 *
 * @param value - 方案中的数值。
 * @returns 数值或原值。
 */
function numeric(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const parsed = Number(value.replace(/[,，\s]/gu, ""));
  return value.trim() && Number.isFinite(parsed) ? parsed : value;
}

/**
 * 换算界面组件节拍：句序号换成毫秒，一闪而过的组件（章节条、飘字、获得提示、成就）限制显示时长，
 * 随台词出现的项目、计数器数值与选择的时间都限制在显示期间内。
 *
 * @param beat - 方案里的节拍。
 * @param timing - 时间上下文。
 * @returns 可交给校验的界面组件节拍字段。
 */
export function convertUi(beat: CyberPlanBeat, timing: PlanTiming): Fields {
  const component = String(beat.component);
  const startMs = timing.start(beat.line);
  const endMs = Math.min(timing.end(beat.untilLine), startMs + (holdMs[component] ?? Number.MAX_SAFE_INTEGER));
  const span = { startMs, endMs };
  const choice = beat.choice && typeof beat.choice === "object" ? beat.choice as Fields : null;
  return { ...span, component, anchor: beat.anchor, title: clip(beat.title, 16), text: clip(beat.text, 40), icon: clip(beat.icon, 24), tone: beat.tone, level: beat.level,
    items: records(beat.items, 8).map((item, index) => ({ text: clip(item.text, 16), atMs: within(item.line, timing, span, startMs + 300 + index * 500) })),
    values: records(beat.values, 6).map((value, index) => ({ atMs: within(value.line, timing, span, startMs + 300 + index * 700), from: numeric(value.from) ?? null,
      to: numeric(value.to), decimals: numeric(value.decimals ?? 0), prefix: clip(value.prefix, 6), suffix: clip(value.suffix, 6) })),
    choice: choice ? { pick: choice.pick, atMs: within(choice.line, timing, span, endMs - 700) } : null };
}

/**
 * 换算道具节拍上的状态切换、槽位变化与退场方式；没写这些字段时返回空对象，道具保持旧版行为。
 *
 * @param beat - 方案里的道具节拍。
 * @param timing - 时间上下文。
 * @param span - 道具显示区间。
 * @returns 可展开进道具节拍的时间线字段。
 */
export function convertPropTimeline(beat: CyberPlanBeat, timing: PlanTiming, span: { startMs: number; endMs: number }): Fields {
  const result: Fields = {};
  if (beat.exit != null) result.exit = beat.exit;
  if (Array.isArray(beat.stateChanges)) {
    result.stateChanges = records(beat.stateChanges, 12).map((change) => ({ atMs: within(change.line, timing, span, span.startMs + 1),
      stateId: slug(change.state ?? change.stateId), fx: change.fx ?? "crossfade" }));
  }
  if (Array.isArray(beat.slotChanges)) {
    result.slotChanges = records(beat.slotChanges, 40).map((change) => ({ atMs: within(change.line, timing, span, span.startMs + 1), slotId: slug(change.slot ?? change.slotId),
      text: clip(change.text, 24), from: change.from == null ? null : numeric(change.from), to: change.to == null ? null : numeric(change.to),
      cells: change.cells == null ? null : numeric(change.cells), decimals: numeric(change.decimals ?? 0), prefix: clip(change.prefix, 6), suffix: clip(change.suffix, 6) }));
  }
  return result;
}

/**
 * 去掉道具节拍里引用了不存在的状态或槽位、或内容与槽位类型不符的切换与变化，并记下警告；道具本身与其余变化照常保留。
 * 导演偶尔会写错状态或槽位编号，不能因为一处笔误让整期时间轴编译失败。
 *
 * @param candidate - 已换算的道具节拍候选，会被原地修改。
 * @param prop - 节拍引用的方案道具；找不到时去掉全部状态切换与槽位变化。
 * @param warnings - 收集说明。
 * @param index - 节拍在方案里的下标，用于说明。
 * @returns 不返回值。
 */
export function pruneKitReferences(candidate: Fields, prop: CyberPlanProp | undefined, warnings: string[], index: number): void {
  const states = new Set((prop?.states ?? []).map((state) => state.id));
  const slots = new Map((prop?.slots ?? []).map((slot) => [slot.id, slot.kind]));
  const drop = (why: string) => warnings.push(`第 ${index + 1} 个节拍的${why}，已忽略这一项。`);
  if (Array.isArray(candidate.stateChanges)) {
    candidate.stateChanges = (candidate.stateChanges as Fields[]).filter((change) => {
      if (states.has(String(change.stateId))) return true;
      drop(`道具没有状态 ${String(change.stateId)}`);
      return false;
    });
  }
  if (Array.isArray(candidate.slotChanges)) {
    candidate.slotChanges = (candidate.slotChanges as Fields[]).filter((change) => {
      const kind = slots.get(String(change.slotId));
      if (!kind) { drop(`道具没有槽位 ${String(change.slotId)}`); return false; }
      const missing = kind === "number" ? change.to == null : kind === "grid" ? change.cells == null : !change.text;
      if (missing) drop(`槽位 ${String(change.slotId)} 缺少${kind === "number" ? "目标数字" : kind === "grid" ? "格数" : "文字"}`);
      return !missing;
    });
  }
}
