import { allPixelEffectTargets, type PixelEffect, type PixelEffectLayer } from "@foundation/contracts";
import { readChoice, readList, readNumber, readRecord, readText } from "./validation-primitives.js";

const layerTypes = ["panel", "text", "rect", "bar", "icon", "sparks", "flash"] as const;
const whens = ["always", "pending", "judged", "winner", "loser"] as const;
const enters = ["none", "fade", "pop", "slam", "slide-left", "slide-right", "slide-up", "slide-down", "drop", "grow-x", "grow-y", "type"] as const;
const exits = ["none", "fade", "shrink", "slide-left", "slide-right", "slide-up", "slide-down"] as const;
const loops = ["bob", "pulse", "blink", "shake", "sway"] as const;
const icons = ["coin", "gem", "star", "check", "cross", "heart", "lock", "arrow"] as const;
const reveals = ["auto", "fly", "scan", "drop", "none"] as const;

/** 色板名，与舞台 cyber-custom-effect 的色板一致。 */
export const pixelEffectPalette = ["ink", "navy", "steel", "cyan", "ice", "magenta", "pink", "orange", "gold", "green", "red", "white", "dim", "panel", "border"] as const;

/** 各卡片类型可用的时间锚点。 */
export const pixelEffectAnchors: Record<PixelEffect["target"], readonly string[]> = {
  compare: ["start", "end", "verdict"],
  quote: ["start", "end", "typed"],
  checklist: ["start", "end", "item", "done"],
  "big-number": ["start", "end", "landed"],
  moment: ["start", "end"],
};

/** 特效编号：小写字母、数字与连字符，也接受旧角色沿用的 UUID。 */
export const libraryIdPattern = /^[a-z0-9][a-z0-9-]{0,63}$/u;

/**
 * 校验一份 effect.json。错误信息带字段路径，可以直接复制给大模型修正。
 *
 * @param value - 未信任的 JSON 值。
 * @returns 补全缺省值后的特效。
 * @throws {Error} 任何字段不符合 pixel-effect/v1 规范时抛出。
 */
export function readPixelEffect(value: unknown): PixelEffect {
  const record = readRecord(value, "特效");
  if (record.format !== "pixel-effect/v1") throw new Error("format 必须是 \"pixel-effect/v1\"。");
  const id = readText(record.id, "id", 64);
  if (!libraryIdPattern.test(id)) throw new Error("id 只能用小写字母、数字和 -，且以字母或数字开头。");
  const target = readChoice(record.target, allPixelEffectTargets, "target");
  const bounds = readRecord(record.bounds, "bounds");
  const layers = readList(record.layers ?? [], "layers", 0, 60).map((layer, index) => readLayer(layer, `layers[${index}]`, target));
  const script = record.script === null || record.script === undefined || record.script === "" ? null : readText(record.script, "script", 20_000);
  if (!layers.length && !script) throw new Error("layers 和 script 至少要有一个。");
  if (script) assertScriptCompiles(script);
  return {
    format: "pixel-effect/v1", id, target,
    name: readText(record.name, "name", 20),
    description: typeof record.description === "string" ? record.description.trim().slice(0, 200) : "",
    enabled: record.enabled !== false,
    bounds: { x: readNumber(bounds.x, -40, 480, "bounds.x"), y: readNumber(bounds.y, -40, 270, "bounds.y"),
      width: readNumber(bounds.width, 10, 520, "bounds.width"), height: readNumber(bounds.height, 10, 310, "bounds.height") },
    reveal: record.reveal === undefined ? "auto" : readChoice(record.reveal, reveals, "reveal"),
    layers, script,
    ...(record.sample && typeof record.sample === "object" && !Array.isArray(record.sample) ? { sample: record.sample as Record<string, unknown> } : {}),
  };
}

/**
 * 从模型回复里取出特效 JSON：允许包在 ```json 代码块里或前后带说明文字。
 *
 * @param reply - 模型回复全文。
 * @returns 解析出的 JSON 值。
 * @throws {Error} 找不到可解析的 JSON 对象时抛出。
 */
export function extractEffectJson(reply: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/u.exec(reply)?.[1];
  const text = fenced ?? reply;
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("回复里没有 JSON 对象。");
  try { return JSON.parse(text.slice(start, end + 1)) as unknown; }
  catch (error) { throw new Error(`JSON 解析失败：${error instanceof Error ? error.message : String(error)}`); }
}

/**
 * 校验一个图层。
 *
 * @param value - 未信任的图层。
 * @param path - 字段路径。
 * @param target - 卡片类型，决定可用锚点。
 * @returns 图层。
 * @throws {Error} 字段不合法时抛出。
 */
function readLayer(value: unknown, path: string, target: PixelEffect["target"]): PixelEffectLayer {
  const record = readRecord(value, path);
  const type = readChoice(record.type, layerTypes, `${path}.type`);
  const layer: PixelEffectLayer = {
    type,
    x: optionalNumber(record.x, -100, 580, `${path}.x`) ?? 0,
    y: optionalNumber(record.y, -100, 370, `${path}.y`) ?? 0,
  };
  const number = (key: keyof PixelEffectLayer, min: number, max: number) => {
    const read = optionalNumber(record[key], min, max, `${path}.${key}`);
    if (read !== undefined) (layer as unknown as Record<string, unknown>)[key] = read;
  };
  number("width", 0, 600);
  number("height", 0, 400);
  for (const key of ["from", "to"] as const) if (record[key] !== undefined) layer[key] = readAnchor(record[key], `${path}.${key}`, target, record.repeat === "items");
  if (record.when !== undefined) layer.when = readChoice(record.when, whens, `${path}.when`);
  if (record.side !== undefined) layer.side = readChoice(record.side, ["left", "right"] as const, `${path}.side`);
  if ((layer.when === "winner" || layer.when === "loser") && !layer.side) throw new Error(`${path}.when 为 winner/loser 时必须写 side。`);
  if (record.repeat !== undefined) {
    if (record.repeat !== "items" || target !== "checklist") throw new Error(`${path}.repeat 只能在 checklist 特效里写 "items"。`);
    layer.repeat = "items";
  }
  if (record.step !== undefined) {
    const step = readRecord(record.step, `${path}.step`);
    layer.step = { x: readNumber(step.x ?? 0, -300, 300, `${path}.step.x`), y: readNumber(step.y ?? 0, -200, 200, `${path}.step.y`) };
  }
  if (record.enter !== undefined) {
    const enter = readRecord(record.enter, `${path}.enter`);
    layer.enter = { type: readChoice(enter.type, enters, `${path}.enter.type`), ...msField(enter.ms, `${path}.enter.ms`) };
  }
  if (record.exit !== undefined) {
    const exit = readRecord(record.exit, `${path}.exit`);
    layer.exit = { type: readChoice(exit.type, exits, `${path}.exit.type`), ...msField(exit.ms, `${path}.exit.ms`) };
  }
  if (record.loop !== undefined) {
    const loop = readRecord(record.loop, `${path}.loop`);
    layer.loop = { type: readChoice(loop.type, loops, `${path}.loop.type`) };
    const amount = optionalNumber(loop.amount, 0, 40, `${path}.loop.amount`);
    const period = optionalNumber(loop.periodMs, 60, 10_000, `${path}.loop.periodMs`);
    if (amount !== undefined) layer.loop.amount = amount;
    if (period !== undefined) layer.loop.periodMs = period;
  }
  for (const key of ["text", "tab"] as const) if (record[key] !== undefined) layer[key] = readText(record[key], `${path}.${key}`, 80);
  for (const key of ["color", "accent", "tabColor", "background"] as const) if (record[key] !== undefined) layer[key] = readColor(record[key], `${path}.${key}`);
  if (record.outline !== undefined) layer.outline = record.outline === null ? null : readColor(record.outline, `${path}.outline`);
  number("size", 10, 32);
  number("wrap", 1, 40);
  number("lineHeight", 8, 60);
  number("alpha", 0, 1);
  number("scale", 1, 6);
  number("count", 4, 40);
  if (record.font !== undefined) layer.font = readChoice(record.font, ["sans", "mono"] as const, `${path}.font`);
  if (record.bold !== undefined) layer.bold = record.bold === true;
  if (record.align !== undefined) layer.align = readChoice(record.align, ["left", "center", "right"] as const, `${path}.align`);
  if (record.shape !== undefined) layer.shape = readChoice(record.shape, icons, `${path}.shape`);
  if (record.value !== undefined) {
    layer.value = typeof record.value === "number" ? readNumber(record.value, 0, 1, `${path}.value`)
      : readChoice(record.value, ["progress", "items", "count"] as const, `${path}.value`);
  }
  if (type === "text" && !layer.text) throw new Error(`${path} 是文字图层，必须写 text。`);
  if (type === "icon" && !layer.shape) throw new Error(`${path} 是图标图层，必须写 shape。`);
  if ((type === "panel" || type === "rect" || type === "bar") && (!layer.width || !layer.height)) throw new Error(`${path} 必须写 width 和 height。`);
  return layer;
}

/**
 * 校验时间锚点：锚点名加可选的 ±毫秒偏移。
 *
 * @returns 去掉空白后的锚点字符串。
 */
function readAnchor(value: unknown, path: string, target: PixelEffect["target"], repeated: boolean): string {
  const text = readText(value, path, 24).replace(/\s+/gu, "");
  const match = /^([a-z]+)([+-]\d{1,5})?$/u.exec(text);
  if (!match) throw new Error(`${path} 格式应为 "锚点" 或 "锚点+毫秒"，例如 "verdict+300"。`);
  const allowed = pixelEffectAnchors[target];
  if (!allowed.includes(match[1]!)) throw new Error(`${path} 的锚点 ${match[1]} 不可用，${target} 只能用：${allowed.join("、")}。`);
  if (match[1] === "item" && !repeated) throw new Error(`${path} 只有 repeat 为 "items" 的图层能用 item 锚点。`);
  return text;
}

/** 校验颜色：色板名或 #rrggbb。 */
function readColor(value: unknown, path: string): string {
  if (typeof value === "string" && (/^#[0-9a-f]{6}$/iu.test(value) || (pixelEffectPalette as readonly string[]).includes(value))) return value;
  throw new Error(`${path} 必须是色板名（${pixelEffectPalette.join("、")}）或 #rrggbb。`);
}

/** 读取可选数字。 */
function optionalNumber(value: unknown, min: number, max: number, path: string): number | undefined {
  return value === undefined || value === null ? undefined : readNumber(value, min, max, path);
}

/** 读取可选的动画时长字段。 */
function msField(value: unknown, path: string): { ms?: number } {
  const ms = optionalNumber(value, 0, 5_000, path);
  return ms === undefined ? {} : { ms };
}

/**
 * 检查脚本能否编译成函数体（不执行）。
 *
 * @param script - 函数体。
 * @returns 不返回值。
 * @throws {Error} 有语法错误时抛出。
 */
function assertScriptCompiles(script: string): void {
  try { new Function("ctx", "fx", `"use strict";\n${script}`); }
  catch (error) { throw new Error(`script 语法错误：${error instanceof Error ? error.message : String(error)}`); }
}
