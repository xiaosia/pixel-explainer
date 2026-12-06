import { attr, childElements, idAttr, textContent } from "./script-markup-attrs.js";
import type { MarkupElement } from "./script-markup-tree.js";

/** 节拍标签的显示类别：决定分镜视图里的颜色。 */
export type MarkupTagKind = "actor" | "prop" | "ui" | "fx" | "end";

/** 定义里的显示名：角色、道具与道具状态编号 → 中文名。 */
export interface MarkupNames {
  characters: Map<string, string>;
  props: Map<string, string>;
  states: Map<string, string>;
}

type Describe = (element: MarkupElement, names: MarkupNames) => string;

const positions: Record<string, string> = { left: "左侧", "center-left": "中左", center: "居中", "center-right": "中右", right: "右侧" };
const doings: Record<string, string> = { pose: "摆姿势", emote: "表情", say: "说", "walk-to": "走到", hold: "拿起", give: "递给", face: "转向", jump: "跳",
  find: "发现", show: "展示", upgrade: "升级", throw: "扔出" };

const poses: Record<string, string> = { idle: "站着", point: "指向", cheer: "欢呼", slump: "沮丧", think: "思考", shrug: "摊手", "hold-up": "举起", reach: "伸手", wave: "挥手" };

const kinds: Record<string, MarkupTagKind> = { actor: "actor", act: "actor", crowd: "actor", mood: "actor", prop: "prop", state: "prop", slot: "prop",
  morph: "prop", fx: "fx", end: "end" };

/**
 * 查编号对应的显示名。
 *
 * @param map - 编号 → 名称。
 * @param id - 编号。
 * @returns 有定义时为名称，否则原样返回编号。
 */
function nameOf(map: Map<string, string>, id: string): string {
  return map.get(id) || id;
}

/**
 * 子项数量后缀，如“ · 3 项”。
 *
 * @param element - 节拍元素。
 * @returns 没有子项时为空串。
 */
function itemCount(element: MarkupElement): string {
  const count = childElements(element, "item").length;
  return count ? ` · ${count} 项` : "";
}

/**
 * 角色动作的说明：动作名加姿势、表情、台词或目标。
 *
 * @param element - <act> 元素。
 * @param names - 显示名表。
 * @returns 如“阿明 · 说“冲！””。
 */
function describeAct(element: MarkupElement, names: MarkupNames): string {
  const doing = attr(element, "do");
  const said = textContent(element);
  const detail = said ? `“${said}”` : poses[attr(element, "pose")] || attr(element, "pose") || attr(element, "emote") || positions[attr(element, "to")] || attr(element, "to") || attr(element, "facing");
  return `${nameOf(names.characters, idAttr(element, "who"))} · ${doings[doing] ?? doing}${detail ? ` ${detail}` : ""}`;
}

/**
 * 特效的说明：库编号、内嵌特效名或定制描述。
 *
 * @param element - <fx> 元素。
 * @returns 如“特效 K线劈屏”。
 */
function describeFx(element: MarkupElement): string {
  if (attr(element, "use")) return `特效 ${attr(element, "use")}`;
  const effect = childElements(element, "effect")[0];
  if (effect) return `特效 ${attr(effect, "name") || "当场图层"}`;
  return `定制特效：${textContent(element)}`;
}

const describers: Record<string, Describe> = {
  actor: (element, names) => `${nameOf(names.characters, idAttr(element, "character"))} 上场${positions[attr(element, "position")] ? ` · ${positions[attr(element, "position")]}` : ""}`,
  act: describeAct,
  crowd: (element) => `人群${attr(element, "size") ? ` · ${attr(element, "size")}` : ""}`,
  mood: (element) => `情绪 → ${textContent(element) || attr(element, "mood")}`,
  prop: (element, names) => `${nameOf(names.props, idAttr(element, "prop"))} 出场${attr(element, "label") ? ` · ${attr(element, "label")}` : ""}`,
  state: (element, names) => `${nameOf(names.props, idAttr(element, "of"))} → ${names.states.get(`${idAttr(element, "of")}/${idAttr(element, "to")}`) || idAttr(element, "to")}`,
  slot: (element, names) => `${nameOf(names.props, idAttr(element, "of"))}.${attr(element, "slot")} → ${attr(element, "prefix")}${attr(element, "to") || attr(element, "text") || textContent(element)}`,
  ui: (element) => `界面 ${attr(element, "component")}${attr(element, "title") ? ` · ${attr(element, "title")}` : ""}${itemCount(element)}`,
  item: (element) => `+ ${textContent(element)}`,
  value: (element) => `${attr(element, "of")} → ${attr(element, "prefix")}${attr(element, "to")}${attr(element, "suffix")}`,
  pick: (element) => `${attr(element, "of")} 选第 ${(Number(attr(element, "index")) || 0) + 1} 项`,
  stamp: (element) => `印章「${textContent(element)}」`,
  metaphor: (element) => `隐喻 ${attr(element, "title") || attr(element, "variant")}${itemCount(element)}`,
  verdict: (element) => `${attr(element, "of")} 判定 ${attr(element, "side") || attr(element, "index")}`,
  fx: describeFx,
  end: (element) => `结束 ${attr(element, "of")}`,
};

/**
 * 把句内或场景级标签写成一行中文说明与显示类别。
 *
 * @param element - 节拍或事件元素。
 * @param names - 定义里的显示名。
 * @returns 类别（界面、卡片等未列出的标签归入 ui）与说明文字。
 */
export function describeMarkupTag(element: MarkupElement, names: MarkupNames): { kind: MarkupTagKind; text: string } {
  const describe = describers[element.tag];
  const fallback = `${element.tag}${attr(element, "title") ? ` · ${attr(element, "title")}` : ""}${itemCount(element)}`;
  return { kind: kinds[element.tag] ?? "ui", text: (describe ? describe(element, names) : fallback).trim() };
}
