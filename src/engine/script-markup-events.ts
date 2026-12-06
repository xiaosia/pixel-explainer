import { attr, attrFields, idAttr, textContent } from "./script-markup-attrs.js";
import type { MarkupBodyState, RawBeat } from "./script-markup-beats.js";
import type { MarkupElement } from "./script-markup-tree.js";

type Handler = (element: MarkupElement, beat: RawBeat, line: number, at: number, state: MarkupBodyState) => void;

/**
 * 往节拍的数组字段追加一项。
 *
 * @param beat - 节拍。
 * @param field - 数组字段名。
 * @param item - 新项。
 * @returns 不返回值。
 */
function push(beat: RawBeat, field: string, item: Record<string, unknown>): void {
  const list = Array.isArray(beat[field]) ? beat[field] as unknown[] : [];
  beat[field] = [...list, item];
}

/**
 * 句内位置换算成角色动作的 at：前三分之一为 start，中间为 middle，其余为 end。
 *
 * @param at - 标签前的字数占整句字数的比例（0–1）。
 * @returns 动作时刻。
 */
function moment(at: number): "start" | "middle" | "end" {
  return at < 0.34 ? "start" : at < 0.67 ? "middle" : "end";
}

const handlers: Record<string, Handler> = {
  item: (element, beat, line) => push(beat, "items", { text: textContent(element), line }),
  value: (element, beat, line) => push(beat, "values", { ...attrFields(element), line }),
  pick: (element, beat, line) => { beat.choice = { pick: Number(attr(element, "index")) || 0, line }; },
  mood: (element, beat, line) => push(beat, "moods", { mood: textContent(element) || attr(element, "mood"), line }),
  verdict: (element, beat, line) => {
    beat.verdict = beat.kind === "compare" ? attr(element, "side") || "left" : Number(attr(element, "index")) || 0;
    beat.verdictLine = line;
  },
  left: (element, beat) => { beat.left = { title: attr(element, "title"), text: textContent(element) }; },
  right: (element, beat) => { beat.right = { title: attr(element, "title"), text: textContent(element) }; },
  morph: (element, beat, line) => { beat.morphTo = { propId: idAttr(element, "to"), line }; },
  state: (element, beat, line, _at, state) => {
    const to = idAttr(element, "to");
    if (!state.setup.propKits.get(String(beat.propId))?.states.has(to)) report(state, element, `道具 ${String(beat.propId)} 没有定义状态 "${to}"。`);
    push(beat, "stateChanges", { line, state: to, fx: attr(element, "fx") || "crossfade" });
  },
  slot: (element, beat, line, _at, state) => {
    const slot = idAttr(element, "slot");
    if (!state.setup.propKits.get(String(beat.propId))?.slots.has(slot)) report(state, element, `道具 ${String(beat.propId)} 没有定义槽位 "${slot}"。`);
    push(beat, "slotChanges", { ...attrFields(element, ["slot"]), slot, line, text: attr(element, "text") || textContent(element) });
  },
  act: (element, beat, line, at) => {
    const said = textContent(element);
    push(beat, "actions", { ...attrFields(element, ["who"]), at: attr(element, "at") || moment(at), line, ...(said ? { text: said } : {}) });
  },
};

/** 事件到节拍类型的约束：这些事件只能指向特定类型的节拍。 */
const owners: Record<string, readonly string[]> = { state: ["prop"], slot: ["prop"], morph: ["prop"], act: ["actor"], mood: ["crowd"],
  left: ["compare"], right: ["compare"] };

/** 可以写在句子或节拍里的事件标签。 */
export const markupEventTags = new Set([...Object.keys(handlers), "end"]);

/**
 * 应用一个事件：找到目标节拍（of 指向编号，act 用 who 指向角色，写在节拍内部时就是该节拍），按标签更新字段。
 *
 * @param element - 事件元素。
 * @param line - 事件发生的句序号。
 * @param at - 标签在句中的位置比例（0–1），只用于角色动作。
 * @param state - 正文解析状态。
 * @param owner - 写在节拍内部时该节拍的下标。
 * @returns 不返回值；找不到目标或类型不符时记错误。
 */
export function applyMarkupEvent(element: MarkupElement, line: number, at: number, state: MarkupBodyState, owner?: number): void {
  const handler = handlers[element.tag];
  if (!handler) return;
  const key = idAttr(element, element.tag === "act" ? "who" : "of");
  const index = key ? state.ids.get(key) : owner;
  if (index === undefined) {
    report(state, element, key ? `找不到编号为 "${key}" 的${element.tag === "act" ? "在场角色（先写 <actor>）" : "节拍"}。` : "要写 of=\"节拍编号\" 指明作用在哪个节拍上。");
    return;
  }
  const beat = state.beats[index]!;
  const allowed = owners[element.tag];
  if (allowed && !allowed.includes(beat.kind)) { report(state, element, `<${element.tag}> 只能作用在 <${allowed.join("> 或 <")}> 上，"${key}" 是 <${beat.kind}>。`); return; }
  if (line > beat.untilLine) beat.untilLine = line;
  handler(element, beat, line, at, state);
}

/**
 * 记录一条错误。
 *
 * @param state - 正文解析状态。
 * @param element - 出错的元素。
 * @param message - 原因。
 * @returns 不返回值。
 */
function report(state: MarkupBodyState, element: MarkupElement, message: string): void {
  state.issues.push({ line: element.line, message: `<${element.tag}>：${message}` });
}
