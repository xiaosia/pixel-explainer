import { attr, childElements, idAttr, textContent } from "./script-markup-attrs.js";
import { describeMarkupTag, type MarkupNames, type MarkupTagKind } from "./script-markup-outline-labels.js";
import { isElement, parseMarkupTree, type MarkupElement, type MarkupNode } from "./script-markup-tree.js";

/** 分镜视图里的一个节拍标签：类别、说明、所在行；带 id 且有 <end> 时记下持续到第几句（从 1 起）。 */
export interface OutlineTag {
  kind: MarkupTagKind;
  text: string;
  line: number;
  until?: number;
}

/** 一句口播：序号（从 1 起）、行范围、文字分段（关键词标出）、句内节拍与覆盖场景的设置。 */
export interface OutlineLine {
  index: number;
  line: number;
  endLine: number;
  segments: { text: string; keyword: boolean }[];
  tags: OutlineTag[];
  overrides: string[];
}

/** 一个场景：地点、景别、焦点、转场、场景级上场角色与句子。 */
export interface OutlineScene {
  line: number;
  location: string;
  shot: string;
  focus: string;
  transition: string;
  tags: OutlineTag[];
  lines: OutlineLine[];
}

/** 正文里的一块：章节（含场景与开场）或写在章节外的开场。 */
export type OutlineBlock =
  | { type: "chapter"; title: string; line: number; entries: OutlineEntry[] }
  | { type: "opening"; tagline: string; line: number };

/** 章节里的一项：场景或开场。 */
export type OutlineEntry = ({ type: "scene" } & OutlineScene) | { type: "opening"; tagline: string; line: number };

/** 分镜标记的显示大纲：不做校验，标记有错也能尽量画出来。 */
export interface MarkupOutline {
  title: string;
  cast: { id: string; name: string }[];
  locations: { id: string; decor: number }[];
  props: { id: string; name: string; states: number }[];
  blocks: OutlineBlock[];
}

/** 建大纲时的游标：句序号与带 id 的标签（供 <end> 回填）。 */
interface Cursor {
  names: MarkupNames;
  count: number;
  ids: Map<string, OutlineTag>;
}

const shots: Record<string, string> = { wide: "远景", medium: "中景", close: "特写" };
const transitions: Record<string, string> = { cut: "硬切", dissolve: "叠化", slide: "横移", zoom: "推进", iris: "圆形展开", glitch: "故障" };

/**
 * 把分镜标记整理成分镜视图用的大纲。
 *
 * @param source - 标记原文。
 * @returns 大纲；找不到 <episode> 时为 null。
 */
export function buildMarkupOutline(source: string): MarkupOutline | null {
  const { root } = parseMarkupTree(source);
  if (!root) return null;
  const setup = childElements(root, "setup")[0];
  const defs = setup ? childElements(setup) : [];
  const of = (tag: string) => defs.filter((element) => element.tag === tag && idAttr(element, "id"));
  const names: MarkupNames = { characters: new Map(), props: new Map(), states: new Map() };
  for (const element of of("character")) names.characters.set(idAttr(element, "id"), attr(element, "name") || idAttr(element, "id"));
  for (const element of of("prop")) {
    names.props.set(idAttr(element, "id"), attr(element, "name") || idAttr(element, "id"));
    for (const state of childElements(element, "state")) names.states.set(`${idAttr(element, "id")}/${idAttr(state, "id")}`, attr(state, "name") || idAttr(state, "id"));
  }
  const cursor: Cursor = { names, count: 0, ids: new Map() };
  const blocks = childElements(root).flatMap((element): OutlineBlock[] => {
    if (element.tag === "opening") return [{ type: "opening", tagline: attr(element, "tagline") || textContent(element), line: element.line }];
    if (element.tag !== "chapter") return [];
    return [{ type: "chapter", title: attr(element, "title"), line: element.line, entries: childElements(element).flatMap((child) => readEntry(child, cursor)) }];
  });
  return { title: attr(root, "title"), cast: of("character").map((element) => ({ id: idAttr(element, "id"), name: names.characters.get(idAttr(element, "id"))! })),
    locations: of("location").map((element) => ({ id: idAttr(element, "id"), decor: childElements(element, "decor").length })),
    props: of("prop").map((element) => ({ id: idAttr(element, "id"), name: names.props.get(idAttr(element, "id"))!, states: childElements(element, "state").length + 1 })), blocks };
}

/**
 * 读取章节里的一项。
 *
 * @param element - 章节的子元素。
 * @param cursor - 游标。
 * @returns 场景或开场；其它标签忽略。
 */
function readEntry(element: MarkupElement, cursor: Cursor): OutlineEntry[] {
  if (element.tag === "opening") return [{ type: "opening", tagline: attr(element, "tagline") || textContent(element), line: element.line }];
  if (element.tag !== "scene") return [];
  const focus = idAttr(element, "focus");
  return [{ type: "scene", line: element.line, location: idAttr(element, "location"), shot: shots[attr(element, "shot")] ?? (attr(element, "shot") || "中景"),
    focus: cursor.names.characters.get(focus) ?? cursor.names.props.get(focus) ?? focus, transition: transitions[attr(element, "transition")] ?? attr(element, "transition"),
    tags: childElements(element).filter((child) => child.tag !== "p").map((child) => toTag(child, cursor)),
    lines: childElements(element, "p").map((child) => readLine(child, cursor)) }];
}

/**
 * 读取一句口播：文字与 <b> 关键词按顺序分段，其余子标签成为节拍。
 *
 * @param element - <p> 元素。
 * @param cursor - 游标。
 * @returns 句子大纲。
 */
function readLine(element: MarkupElement, cursor: Cursor): OutlineLine {
  cursor.count += 1;
  const segments: OutlineLine["segments"] = [];
  const tags: OutlineTag[] = [];
  for (const node of element.children) {
    if (!isElement(node)) { segments.push({ text: node.text.replace(/\s+/gu, " "), keyword: false }); continue; }
    if (node.tag === "b") { segments.push({ text: textContent(node), keyword: true }); continue; }
    if (node.tag === "end") closeTag(node, cursor);
    tags.push(toTag(node, cursor));
  }
  const overrides = [shots[attr(element, "shot")], transitions[attr(element, "transition")], idAttr(element, "location") && `地点 ${idAttr(element, "location")}`]
    .filter((item): item is string => Boolean(item));
  return { index: cursor.count, line: element.line, endLine: lastLine(element), segments: trimSegments(segments), tags, overrides };
}

/**
 * 生成节拍标签，带 id 的登记起来等 <end> 回填。
 *
 * @param element - 节拍元素。
 * @param cursor - 游标。
 * @returns 节拍标签。
 */
function toTag(element: MarkupElement, cursor: Cursor): OutlineTag {
  const tag: OutlineTag = { ...describeMarkupTag(element, cursor.names), line: element.line };
  if (idAttr(element, "id")) cursor.ids.set(idAttr(element, "id"), tag);
  return tag;
}

/**
 * <end of> 回填被结束节拍的持续句。
 *
 * @param element - <end> 元素。
 * @param cursor - 游标（count 为当前句序号）。
 * @returns 不返回值。
 */
function closeTag(element: MarkupElement, cursor: Cursor): void {
  const tag = cursor.ids.get(idAttr(element, "of"));
  if (tag) tag.until = cursor.count;
}

/**
 * 去掉首尾空白分段。
 *
 * @param segments - 文字分段。
 * @returns 首尾修剪、去掉空段后的分段。
 */
function trimSegments(segments: OutlineLine["segments"]): OutlineLine["segments"] {
  if (segments[0]) segments[0] = { ...segments[0], text: segments[0].text.trimStart() };
  const last = segments.at(-1);
  if (last) segments[segments.length - 1] = { ...last, text: last.text.trimEnd() };
  return segments.filter((segment) => segment.text);
}

/**
 * 节点及其后代里最大的行号（文字节点按其中换行数顺延）。
 *
 * @param node - 节点。
 * @returns 结束行号。
 */
function lastLine(node: MarkupNode): number {
  if (!isElement(node)) return node.line + (node.text.match(/\n/gu)?.length ?? 0);
  return Math.max(node.line, ...node.children.map(lastLine));
}
