import { attr, childElements, idAttr, textContent } from "./script-markup-attrs.js";
import { endMarkupBeat, markupBeatTags, startMarkupBeat, type MarkupBodyState } from "./script-markup-beats.js";
import { applyMarkupEvent, markupEventTags } from "./script-markup-events.js";
import { isElement, type MarkupElement } from "./script-markup-tree.js";

/** 场景给句子的默认值。 */
interface SceneDefaults {
  chapter: number;
  location: string;
  shot: string;
  focus: string | null;
  transition: string | null;
}

/** 正文结果：章节标题与开场设置；句子与节拍写在 state 里。 */
export interface MarkupBody {
  chapters: string[];
  opening: { hookLines: number; tagline: string } | null;
}

/**
 * 解析正文：按 <chapter> → <scene> → <p> 的顺序产出口播句，句内与场景级节拍写进 state。
 *
 * @param episode - <episode> 元素。
 * @param state - 正文解析状态。
 * @returns 章节标题与开场设置。
 */
export function readMarkupBody(episode: MarkupElement, state: MarkupBodyState): MarkupBody {
  const body: MarkupBody = { chapters: [], opening: null };
  for (const element of childElements(episode)) {
    if (element.tag === "setup") continue;
    if (element.tag === "opening") { readOpening(element, body, state); continue; }
    if (element.tag !== "chapter") { state.issues.push({ line: element.line, message: `<episode> 下只能写 <setup>、<chapter>、<opening>，不能写 <${element.tag}>。` }); continue; }
    const chapter = body.chapters.push(attr(element, "title") || `第${body.chapters.length + 1}章`) - 1;
    for (const child of childElements(element)) {
      if (child.tag === "scene") readScene(child, chapter, state);
      else if (child.tag === "opening") readOpening(child, body, state);
      else state.issues.push({ line: child.line, message: `<chapter> 下只能写 <scene> 和 <opening>，<${child.tag}> 要放进 <scene>。` });
    }
  }
  if (!state.lines.length) state.issues.push({ line: episode.line, message: "没有任何口播句：每句口播写成一个 <p>，放在 <scene> 里。" });
  return body;
}

/**
 * 读取开场：写在两句之间，之前的句子都是钩子。
 *
 * @param element - <opening> 元素。
 * @param body - 正文结果。
 * @param state - 正文解析状态。
 * @returns 不返回值。
 */
function readOpening(element: MarkupElement, body: MarkupBody, state: MarkupBodyState): void {
  if (body.opening) { state.issues.push({ line: element.line, message: "<opening> 只能写一次。" }); return; }
  body.opening = { hookLines: state.lines.length, tagline: attr(element, "tagline") || textContent(element) };
}

/**
 * 解析一个场景：地点必须已定义；场景级 <actor>、<crowd> 持续整场；<p> 继承场景的地点、景别、焦点，转场只给第一句。
 *
 * @param scene - <scene> 元素。
 * @param chapter - 所属章节序号。
 * @param state - 正文解析状态。
 * @returns 不返回值。
 */
function readScene(scene: MarkupElement, chapter: number, state: MarkupBodyState): void {
  const location = idAttr(scene, "location");
  if (!state.setup.locations.some((item) => item.id === location)) state.issues.push({ line: scene.line, message: `<scene> 的 location "${location}" 没有在 <setup> 里定义。` });
  const defaults: SceneDefaults = { chapter, location, shot: attr(scene, "shot") || "medium", focus: idAttr(scene, "focus") || null, transition: attr(scene, "transition") || null };
  const first = state.lines.length;
  const wide: number[] = [];
  for (const child of childElements(scene)) {
    if (child.tag === "p") { readLine(child, defaults, state); defaults.transition = null; continue; }
    if (child.tag === "actor" || child.tag === "crowd") { const index = startMarkupBeat(child, first, state); if (index >= 0) wide.push(index); continue; }
    state.issues.push({ line: child.line, message: `<scene> 下只能写 <p>、<actor>、<crowd>；<${child.tag}> 要写进某一句 <p> 里。` });
  }
  const last = state.lines.length - 1;
  if (last < first) { state.issues.push({ line: scene.line, message: "<scene> 里没有任何 <p> 口播句。" }); return; }
  for (const index of wide) state.beats[index]!.untilLine = Math.max(state.beats[index]!.untilLine, last);
}

/**
 * 解析一句口播：文字（含 <b> 关键词）即配音与字幕；句内标签按出现位置成为节拍或事件。
 *
 * @param element - <p> 元素。
 * @param defaults - 场景默认值。
 * @param state - 正文解析状态。
 * @returns 不返回值。
 */
function readLine(element: MarkupElement, defaults: SceneDefaults, state: MarkupBodyState): void {
  const line = state.lines.length;
  const keywords: string[] = [];
  const parts: string[] = [];
  const marks: { element: MarkupElement; offset: number }[] = [];
  for (const node of element.children) {
    if (!isElement(node)) { parts.push(node.text); continue; }
    if (node.tag === "b") { const word = textContent(node); keywords.push(word); parts.push(word); continue; }
    marks.push({ element: node, offset: [...parts.join("").trim()].length });
  }
  const text = parts.join("").replace(/\s+/gu, " ").trim();
  if (!text) { state.issues.push({ line: element.line, message: "<p> 里没有口播文字。" }); return; }
  if ([...text].length > 80) state.issues.push({ line: element.line, message: `这句口播有 ${[...text].length} 字，一句最多 80 字，请拆成几个 <p>。` });
  state.lines.push({ text, keywords: keywords.filter(Boolean).slice(0, 4), chapter: defaults.chapter, location: idAttr(element, "location") || defaults.location,
    shot: attr(element, "shot") || defaults.shot, focus: idAttr(element, "focus") || defaults.focus,
    transition: attr(element, "transition") || defaults.transition, illustration: null });
  const length = Math.max(1, [...text].length);
  for (const { element: mark, offset } of marks) {
    if (mark.tag === "end") endMarkupBeat(mark, line, state);
    else if (markupBeatTags.has(mark.tag)) startMarkupBeat(mark, line, state);
    else if (markupEventTags.has(mark.tag)) applyMarkupEvent(mark, line, offset / length, state);
    else state.issues.push({ line: mark.line, message: mark.tag === "camera" || mark.tag === "sfx" ? `<${mark.tag}> 暂未支持，请删掉。` : `不认识的标签 <${mark.tag}>。` });
  }
}
