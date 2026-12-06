import type { PixelEffect, PixelEffectTarget } from "@foundation/contracts";
import { attr, attrFields, childElements } from "./script-markup-attrs.js";
import { readPixelEffect } from "./effect-input.js";
import type { MarkupElement } from "./script-markup-tree.js";

/**
 * 把空格分隔的数字串拆成数组。
 *
 * @param value - 属性值，如 "0 17 480 215"。
 * @returns 数字数组；没写时为空数组。
 */
function numbers(value: string): number[] {
  return value.split(/[\s,]+/u).filter(Boolean).map(Number);
}

/**
 * 把“类型 数字 数字”写法的动画属性转成对象，如 enter="slam 300" → { type: "slam", ms: 300 }。
 *
 * @param value - 属性值。
 * @param keys - 类型之后各个数字对应的字段名。
 * @returns 动画对象；没写时为 undefined。
 */
function motion(value: string, keys: readonly string[]): Record<string, unknown> | undefined {
  const [type, ...rest] = value.split(/\s+/u).filter(Boolean);
  if (!type) return undefined;
  const result: Record<string, unknown> = { type };
  rest.forEach((item, index) => { if (keys[index]) result[keys[index]!] = Number(item); });
  return result;
}

/**
 * 把 <layer> 转成特效图层：嵌套字段从空格分隔写法展开，其余属性同名照抄。
 *
 * @param element - <layer> 元素。
 * @returns 图层原始字段，交给特效校验。
 */
function readLayer(element: MarkupElement): Record<string, unknown> {
  const layer = attrFields(element, ["enter", "exit", "loop", "step", "outline"]);
  const enter = motion(attr(element, "enter"), ["ms"]);
  const exit = motion(attr(element, "exit"), ["ms"]);
  const loop = motion(attr(element, "loop"), ["amount", "periodMs"]);
  const step = numbers(attr(element, "step"));
  const outline = attr(element, "outline");
  return { ...layer, ...(enter ? { enter } : {}), ...(exit ? { exit } : {}), ...(loop ? { loop } : {}),
    ...(step.length === 2 ? { step: { x: step[0], y: step[1] } } : {}), ...(outline ? { outline: outline === "none" || outline === "null" ? null : outline } : {}) };
}

/**
 * 把内嵌的 <effect> 转成特效并按 pixel-effect/v1 校验。
 *
 * @param element - <effect> 元素。
 * @param id - 规格内编号。
 * @param target - 用途：fx 为 moment，卡片为卡片类型。
 * @returns 校验后的特效（不参与轮换）。
 * @throws {Error} 图层或字段不合规时抛出，信息带字段路径。
 */
export function readInlineEffect(element: MarkupElement, id: string, target: PixelEffectTarget): PixelEffect {
  const [x, y, width, height] = numbers(attr(element, "bounds"));
  const effect = readPixelEffect({ format: "pixel-effect/v1", id, target, name: attr(element, "name") || "现场特效", description: attr(element, "description"),
    bounds: { x: x ?? 0, y: y ?? 17, width: width ?? 480, height: height ?? 215 }, reveal: attr(element, "reveal") || "none",
    layers: childElements(element, "layer").map(readLayer), script: null });
  return { ...effect, enabled: false };
}

/**
 * 按编号从特效库取特效，用途必须一致。
 *
 * @param library - 特效库。
 * @param effectId - 库特效编号。
 * @param id - 规格内编号。
 * @param target - 需要的用途。
 * @returns 复制出的特效（不参与轮换）。
 * @throws {Error} 编号不存在或用途不符时抛出。
 */
export function libraryEffect(library: readonly PixelEffect[], effectId: string, id: string, target: PixelEffectTarget): PixelEffect {
  const found = library.find((effect) => effect.id === effectId);
  if (!found) throw new Error(`特效库里没有编号为 "${effectId}" 的特效。`);
  if (found.target !== target) throw new Error(`特效 "${effectId}" 的用途是 ${found.target}，这里需要 ${target}。`);
  return { ...found, id, enabled: false };
}
