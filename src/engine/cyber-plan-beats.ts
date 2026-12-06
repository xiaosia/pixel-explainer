import type { CyberPlanBeat } from "@foundation/contracts";
import { convertActor, convertCrowd } from "./cyber-plan-cast.js";
import { convertPropTimeline, convertUi } from "./cyber-plan-ui.js";

/** 节拍换算上下文：句子时间与位置映射。 */
export interface PlanTiming {
  start(line: number): number;
  end(line: number): number;
  durationMs: number;
}

type Converter = (beat: CyberPlanBeat, timing: PlanTiming) => Record<string, unknown>;

const positions: Record<string, number> = { left: 120, center: 240, right: 360 };
const sizes: Record<string, number> = { small: 56, medium: 96, large: 150 };

/**
 * 读取可选的句子锚点并换算为开始时间。
 *
 * @param value - 方案中的句子序号。
 * @param timing - 时间上下文。
 * @param fallback - 缺省时使用的毫秒。
 * @returns 毫秒。
 */
function at(value: unknown, timing: PlanTiming, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? timing.start(Math.round(value)) : fallback;
}

/**
 * 把数字或数字形式的字符串转成数值，去掉千分位逗号；无法转换时原样返回交给校验报错。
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
 * 把模型写长的文字截到组件允许的长度，避免一个字段超长导致整个节拍被丢弃。
 *
 * @param value - 方案中的文字。
 * @param max - 最大字符数。
 * @returns 截断后的文字；不是字符串时原样返回交给校验报错。
 */
function clip(value: unknown, max: number): unknown {
  return typeof value === "string" ? [...value.trim()].slice(0, max).join("") : value;
}

/**
 * 截断一组 { text } 对象的文字。
 *
 * @param value - 方案中的数组。
 * @param max - 最大字符数。
 * @returns 新数组；不是数组时原样返回。
 */
function clipTexts(value: unknown, max: number): unknown {
  return Array.isArray(value) ? value.map((item) => item && typeof item === "object" ? { ...item, text: clip((item as { text?: unknown }).text, max) } : item) : value;
}

/**
 * 截断对比面板一侧的标题与说明。
 *
 * @param value - 方案中的一侧。
 * @returns 新对象；不是对象时原样返回。
 */
function clipSide(value: unknown): unknown {
  if (!value || typeof value !== "object") return value;
  const side = value as { title?: unknown; text?: unknown };
  return { ...side, title: clip(side.title, 10), text: clip(side.text, 24) };
}

/**
 * 把时间点限制在区间内部。
 *
 * @param value - 时间点。
 * @param start - 区间开始。
 * @param end - 区间结束。
 * @returns 位于 [start+1, end-1] 的时间点。
 */
function inside(value: number, start: number, end: number): number {
  return Math.min(end - 1, Math.max(start + 1, value));
}

/** 节拍类型到换算函数的映射：把句子锚点换算成毫秒并补全默认值。 */
export const planConverters: Partial<Record<CyberPlanBeat["kind"], Converter>> = {
  actor: convertActor,
  crowd: convertCrowd,
  ui: convertUi,
  prop: (beat, timing) => {
    const span = { startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine) };
    const morph = beat.morphTo as { propId?: unknown; line?: unknown } | undefined;
    return { ...span, propId: beat.propId, x: positions[String(beat.position)] ?? 240, y: 128, size: sizes[String(beat.size)] ?? 96,
      enter: beat.enter, motion: beat.motion, label: clip(beat.label, 12),
      morphTo: morph?.propId ? { propId: morph.propId, atMs: inside(at(morph.line, timing, span.startMs + 1), span.startMs, span.endMs) } : null,
      ...convertPropTimeline(beat, timing, span) };
  },
  "title-card": (beat, timing) => {
    const atMs = timing.start(beat.line);
    return { atMs, endMs: Math.min(timing.end(beat.untilLine), atMs + 2_600), kicker: clip(beat.kicker, 10), title: clip(beat.title, 14) };
  },
  quote: (beat, timing) => ({ startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine), text: clip(beat.text, 48), source: beat.source }),
  checklist: (beat, timing) => {
    const span = { startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine) };
    const items = Array.isArray(beat.items) ? beat.items as Record<string, unknown>[] : [];
    return { ...span, title: clip(beat.title, 12), items: items.slice(0, 5).map((item, index) => ({ text: clip(item.text, 14),
      atMs: inside(at(item.line, timing, span.startMs + 300 + index * 500), span.startMs, span.endMs) })) };
  },
  compare: (beat, timing) => {
    const span = { startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine) };
    const verdict = beat.verdict === "left" || beat.verdict === "right" ? beat.verdict : null;
    return { ...span, left: clipSide(beat.left), right: clipSide(beat.right), verdict,
      verdictAtMs: verdict ? inside(at(beat.verdictLine, timing, span.endMs - 800), span.startMs, span.endMs) : null };
  },
  metaphor: (beat, timing) => {
    const span = { startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine) };
    const items = Array.isArray(beat.items) ? beat.items as Record<string, unknown>[] : [];
    const verdict = typeof beat.verdict === "number" ? beat.verdict : null;
    return { ...span, variant: beat.variant, title: clip(beat.title, 12),
      items: items.slice(0, 3).map((item, index) => ({ text: clip(item.text, 12),
        atMs: inside(at(item.line, timing, span.startMs + 400 + index * 600), span.startMs, span.endMs) })),
      verdict, verdictAtMs: verdict !== null ? inside(at(beat.verdictLine, timing, span.endMs - 800), span.startMs, span.endMs) : null,
      slots: (Array.isArray(beat.slots) ? beat.slots : []).slice(0, 4).map((slot) => typeof slot === "string" ? slot.trim().toLowerCase() : "") };
  },
  "big-number": (beat, timing) => {
    const span = { startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine) };
    return { ...span, from: numeric(beat.from ?? 0), to: numeric(beat.to), decimals: numeric(beat.decimals ?? 0), prefix: beat.prefix, suffix: beat.suffix,
      label: beat.label, countMs: Math.max(200, Math.min(1_400, Math.round((span.endMs - span.startMs) * 0.6))) };
  },
  stamp: (beat, timing) => ({ atMs: timing.start(beat.line), endMs: timing.end(beat.untilLine), text: clip(beat.text, 10),
    tone: beat.tone ?? "orange", x: positions[String(beat.position)] ?? 240, y: 90 }),
  "growth-chart": (beat, timing) => {
    const span = { startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine) };
    const values = Array.isArray(beat.values) ? beat.values.map(numeric) : [];
    const surgeFrom = Math.min(values.length, Math.max(0, Math.round(Number(beat.surgeFrom ?? values.length))));
    const surgeStartMs = inside(at(beat.surgeLine, timing, span.startMs + (span.endMs - span.startMs) * 0.6), span.startMs, span.endMs);
    const revealStepMs = Math.max(20, Math.min(400, Math.floor((surgeStartMs - span.startMs - 400) / Math.max(1, surgeFrom))));
    const stamp = (value: unknown) => {
      const fields = value as { index?: number; line?: unknown; text?: unknown } | null | undefined;
      return fields ? { index: numeric(fields.index), text: clip(fields.text, 8), atMs: inside(at(fields.line, timing, span.endMs - 600), span.startMs, span.endMs) } : null;
    };
    return { ...span, values, revealStepMs, surgeFrom, surgeStartMs, surgeStepMs: 180, counterLabel: clip(beat.counterLabel ?? "DAY", 6),
      counterPrefix: beat.counterPrefix ?? "", highlight: stamp(beat.highlight), finalStamp: stamp(beat.finalStamp) };
  },
  terminal: (beat, timing) => {
    const span = { startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine) };
    return { ...span, title: clip(beat.title ?? "TERMINAL://", 24), lines: clipTexts(beat.lines, 20), question: clip(beat.question, 16), answer: beat.answer,
      clickAtMs: inside(at(beat.clickLine, timing, span.endMs - 900), span.startMs, span.endMs), result: (clipTexts([beat.result], 20) as unknown[])[0] };
  },
  alert: (beat, timing) => ({ startMs: timing.start(beat.line), endMs: Math.min(timing.end(beat.untilLine), timing.start(beat.line) + 1_000) }),
  achievement: (beat, timing) => {
    const atMs = timing.start(beat.line);
    return { atMs, endMs: Math.min(timing.durationMs, Math.max(timing.end(beat.untilLine), atMs + 1_700)), headline: clip(beat.headline ?? "ACCESS GRANTED", 16),
      text: clip(beat.text, 16), collect: beat.collect !== false };
  },
  "coin-drop": (beat, timing) => ({ atMs: timing.start(beat.line), endMs: timing.end(beat.untilLine), label: clip(beat.label, 12) }),
  fx: (beat, timing) => ({ startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine) }),
  "coin-split": (beat, timing) => {
    const span = { startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine) };
    const generations = Math.min(8, Math.max(1, Math.round(Number(beat.generations) || 6)));
    return { ...span, generations, label: clip(beat.label ?? "×{count}", 24),
      stepMs: Math.min(1_000, Math.max(120, Math.floor((span.endMs - span.startMs) / (generations + 1)))) };
  },
};
