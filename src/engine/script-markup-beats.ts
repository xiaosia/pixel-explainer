import { attr, attrFields, childElements, idAttr } from "./script-markup-attrs.js";
import type { MarkupSetup } from "./script-markup-setup.js";
import type { MarkupElement, MarkupIssue } from "./script-markup-tree.js";
import { applyMarkupEvent, markupEventTags } from "./script-markup-events.js";

/** 一个节拍的原始字段（与导演方案 beats 一致，时间用句序号）。 */
export type RawBeat = Record<string, unknown> & { kind: string; line: number; untilLine: number };

/** 正文解析的共享状态：已产出的句子与节拍、节拍编号、在场角色、特效来源与错误。 */
export interface MarkupBodyState {
  setup: MarkupSetup;
  lines: Record<string, unknown>[];
  beats: RawBeat[];
  /** 节拍编号（id、道具编号或角色编号）→ 最近一个同编号节拍的下标。 */
  ids: Map<string, number>;
  /** 节拍下标 → 特效来源（<effect> 元素或库特效编号）与节拍标签所在行。 */
  effects: Map<number, { source: MarkupElement | string; line: number }>;
  issues: MarkupIssue[];
}

/** 可以作为节拍的标签：与导演方案节拍类型同名。 */
export const markupBeatTags = new Set(["actor", "prop", "ui", "crowd", "stamp", "fx", "metaphor", "alert", "quote", "checklist", "compare",
  "big-number", "title-card", "terminal", "achievement", "growth-chart", "coin-drop", "coin-split"]);

/** 可以换皮的节拍：fx 必须有特效，卡片可选。 */
const skinnable = new Set(["fx", "quote", "checklist", "compare", "big-number"]);

/** 标签内文字作为字段的节拍：stamp 的文字、quote 的金句。 */
const textBodies: Record<string, string> = { stamp: "text", quote: "text", "title-card": "title", achievement: "text", "coin-drop": "label" };

/**
 * 在第 line 句开始一个节拍：属性转成字段，登记编号，标签内部的事件都发生在这一句。
 *
 * @param element - 节拍元素。
 * @param line - 开始句序号。
 * @param state - 正文解析状态。
 * @returns 新节拍的下标；节拍不合法时为 -1。
 */
export function startMarkupBeat(element: MarkupElement, line: number, state: MarkupBodyState): number {
  const fields = attrFields(element, ["prop", "character"]);
  const beat: RawBeat = { ...fields, kind: element.tag, line, untilLine: line };
  const key = beatKey(element, beat, state);
  if (key === null) return -1;
  if (typeof beat.slots === "string") beat.slots = beat.slots.split(/\s+/u).filter(Boolean).map((slot) => slot === "-" ? "" : slot.toLowerCase());
  const textField = textBodies[element.tag];
  if (textField && !beat[textField]) beat[textField] = ownText(element);
  const index = state.beats.push(beat) - 1;
  if (key) state.ids.set(key, index);
  readSkin(element, index, state);
  for (const child of childElements(element)) {
    if (child.tag === "effect") continue;
    if (markupEventTags.has(child.tag)) applyMarkupEvent(child, line, 0, state, index);
    else state.issues.push({ line: child.line, message: `<${element.tag}> 里不能写 <${child.tag}>。` });
  }
  return index;
}

/**
 * 节拍的引用编号与必填引用检查：道具节拍用道具编号，角色节拍用角色编号，其余用 id。
 *
 * @param element - 节拍元素。
 * @param beat - 节拍字段，会补上 propId 或 character。
 * @param state - 正文解析状态。
 * @returns 编号（没有时为空串）；引用不存在时记错误并返回 null。
 */
function beatKey(element: MarkupElement, beat: RawBeat, state: MarkupBodyState): string | null {
  const id = idAttr(element, "id");
  if (element.tag === "prop") {
    const propId = idAttr(element, "prop") || id;
    if (!state.setup.propKits.has(propId)) { state.issues.push({ line: element.line, message: `<prop> 引用的道具 "${propId}" 没有在 <setup> 里定义。` }); return null; }
    beat.propId = propId;
    return id || propId;
  }
  if (element.tag === "actor") {
    const character = idAttr(element, "character");
    if (!state.setup.cast.some((item) => item.id === character)) { state.issues.push({ line: element.line, message: `<actor> 引用的角色 "${character}" 没有在 <setup> 里定义。` }); return null; }
    beat.character = character;
    return id || character;
  }
  return id;
}

/**
 * 记录特效来源：use 写库特效编号，或内嵌 <effect>；fx 两者都没有时，标签内的文字作为定制特效提示词（request）交给特效设计专家，也没有文字时报错。
 * 卡片的 effect 属性（版式描述）已随属性写进字段，同样交给特效设计专家。
 *
 * @param element - 节拍元素。
 * @param index - 节拍下标。
 * @param state - 正文解析状态。
 * @returns 不返回值。
 */
function readSkin(element: MarkupElement, index: number, state: MarkupBodyState): void {
  const inline = childElements(element, "effect")[0];
  const use = idAttr(element, "use");
  if (!skinnable.has(element.tag)) {
    if (inline || use) state.issues.push({ line: element.line, message: `<${element.tag}> 不能换特效，只有 fx、quote、checklist、compare、big-number 可以。` });
    return;
  }
  if (inline || use) { state.effects.set(index, { source: inline ?? use, line: element.line }); return; }
  if (element.tag !== "fx") return;
  const request = ownText(element);
  if (request) state.beats[index]!.request = [...request].slice(0, 120).join("");
  else state.issues.push({ line: element.line, message: "<fx> 要写 use=\"库特效编号\"、在里面写 <effect>，或在标签里写画面描述交给特效设计专家。" });
}

/**
 * 元素自己的文字（不含子元素里的文字）。
 *
 * @param element - 元素。
 * @returns 文字。
 */
function ownText(element: MarkupElement): string {
  return element.children.map((node) => "tag" in node ? "" : node.text).join("").replace(/\s+/gu, " ").trim();
}

/**
 * 结束一个持续节拍：把它的结束句设为 line。
 *
 * @param element - <end> 元素。
 * @param line - 结束句序号。
 * @param state - 正文解析状态。
 * @returns 不返回值。
 */
export function endMarkupBeat(element: MarkupElement, line: number, state: MarkupBodyState): void {
  const index = state.ids.get(idAttr(element, "of"));
  if (index === undefined) { state.issues.push({ line: element.line, message: `<end of="${attr(element, "of")}"> 找不到这个编号的节拍。` }); return; }
  state.beats[index]!.untilLine = Math.max(state.beats[index]!.line, line);
}
