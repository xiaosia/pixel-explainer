import { attr, attrFields, childElements, idAttr } from "./script-markup-attrs.js";
import type { MarkupElement, MarkupIssue } from "./script-markup-tree.js";

/** <setup> 解析结果：方案的角色、地点、道具原始字段，以及供引用检查的编号表。 */
export interface MarkupSetup {
  cast: Record<string, unknown>[];
  locations: Record<string, unknown>[];
  props: Record<string, unknown>[];
  /** 道具编号 → 状态编号与槽位编号。 */
  propKits: Map<string, { states: Set<string>; slots: Set<string> }>;
}

const lookAttrs = ["age", "hair", "hair-color", "skin", "outfit", "outfit-color", "accent", "glasses", "beard"];

/**
 * 解析 <setup>：角色、地点（含陈设）、道具（含状态与槽位）；缺编号、缺提示词或编号重复时记错误。
 *
 * @param setup - <setup> 元素；没写时为 undefined。
 * @param issues - 错误清单，解析中发现的问题追加到这里。
 * @returns 方案原始字段与编号表。
 */
export function readMarkupSetup(setup: MarkupElement | undefined, issues: MarkupIssue[]): MarkupSetup {
  const result: MarkupSetup = { cast: [], locations: [], props: [], propKits: new Map() };
  if (!setup) { issues.push({ line: 1, message: "缺少 <setup>：至少要定义一个 <location>。" }); return result; }
  const seen = new Set<string>();
  for (const element of childElements(setup)) {
    const id = idAttr(element, "id");
    const reader = readers[element.tag];
    if (!reader) { issues.push({ line: element.line, message: `<setup> 里不认识 <${element.tag}>，只能写 character、location、prop。` }); continue; }
    if (!id) { issues.push({ line: element.line, message: `<${element.tag}> 缺少 id。` }); continue; }
    if (seen.has(id)) { issues.push({ line: element.line, message: `编号 "${id}" 重复定义。` }); continue; }
    seen.add(id);
    reader(element, id, result, issues);
  }
  if (!result.locations.length) issues.push({ line: setup.line, message: "<setup> 里至少要有一个 <location>。" });
  return result;
}

type Reader = (element: MarkupElement, id: string, result: MarkupSetup, issues: MarkupIssue[]) => void;

const readers: Record<string, Reader> = {
  character: (element, id, result) => {
    const look = attrFields(element, Object.keys(element.attrs).filter((name) => !lookAttrs.includes(name)));
    result.cast.push({ id, name: attr(element, "name") || id, ...(attr(element, "library") ? { library: idAttr(element, "library") } : {}), look });
  },
  location: (element, id, result, issues) => {
    requirePrompt(element, issues);
    const decor = childElements(element, "decor").map((item) => { requirePrompt(item, issues); return attrFields(item); });
    result.locations.push({ id, prompt: attr(element, "prompt"), ambience: idAttr(element, "ambience") || "none", decor });
  },
  prop: (element, id, result, issues) => {
    requirePrompt(element, issues);
    const states = childElements(element, "state").map((item) => {
      if (!idAttr(item, "id")) issues.push({ line: item.line, message: `道具 ${id} 的 <state> 缺少 id。` });
      requirePrompt(item, issues);
      return { id: idAttr(item, "id"), name: attr(item, "name"), prompt: attr(item, "prompt") };
    });
    const slots = childElements(element, "slot").map((item) => readSlot(item, id, issues));
    if (states.length) states.unshift({ id: "base", name: attr(element, "name"), prompt: attr(element, "prompt") });
    result.props.push({ id, name: attr(element, "name") || id, prompt: attr(element, "prompt"), ...(attr(element, "kind") ? { kind: attr(element, "kind") } : {}),
      ...(states.length ? { states } : {}), ...(slots.length ? { slots, kind: "carrier" } : {}) });
    result.propKits.set(id, { states: new Set(states.map((state) => state.id)), slots: new Set(slots.map((slot) => slot.id)) });
  },
};

/**
 * 读取承载道具的槽位：rect 写四个 0–1 的数。
 *
 * @param element - <slot> 元素。
 * @param propId - 所属道具编号。
 * @param issues - 错误清单。
 * @returns 槽位原始字段。
 */
function readSlot(element: MarkupElement, propId: string, issues: MarkupIssue[]): { id: string; kind: string; rect: number[] } {
  const rect = attr(element, "rect").split(/[\s,]+/u).filter(Boolean).map(Number);
  if (rect.length !== 4 || rect.some((value) => !Number.isFinite(value) || value < 0 || value > 1)) {
    issues.push({ line: element.line, message: `道具 ${propId} 的槽位 rect 要写 4 个 0 到 1 的数，如 rect="0.1 0.2 0.8 0.5"。` });
  }
  if (!idAttr(element, "id")) issues.push({ line: element.line, message: `道具 ${propId} 的 <slot> 缺少 id。` });
  return { id: idAttr(element, "id"), kind: attr(element, "kind") || "text", rect };
}

/**
 * 检查元素写了 prompt 生图提示词。
 *
 * @param element - 地点、陈设、道具或状态元素。
 * @param issues - 错误清单。
 * @returns 不返回值。
 */
function requirePrompt(element: MarkupElement, issues: MarkupIssue[]): void {
  if (!attr(element, "prompt")) issues.push({ line: element.line, message: `<${element.tag}${element.attrs.id ? ` id="${String(element.attrs.id)}"` : ""}> 缺少 prompt 生图提示词。` });
}
