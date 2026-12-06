import type { CyberDirectorDrafts, CyberDirectorPlan, CyberPlanBeat } from "@foundation/contracts";
import { readCyberPlan } from "./cyber-plan-input.js";

/** 每章最多提交的任务次数：含失败重试与补空档重写。 */
export const maxChapterAttempts = 3;
/** 连续多少句没有任何节拍就算画面空档。 */
const gapRun = 3;

/** 整体设定的结果：不含节拍的方案底稿与各章画面思路。 */
export interface DirectorBible {
  plan: CyberDirectorPlan;
  ideas: string[];
}

/** 下一步该做什么。 */
export type DirectorStep = { kind: "bible" } | { kind: "chapter"; chapter: number; attempt: number } | { kind: "done" };

type Fields = Record<string, unknown>;

/**
 * 从模型输出中取出 JSON 对象：容忍代码围栏与前后说明文字。
 *
 * @param text - 模型原始输出。
 * @returns JSON 对象。
 * @throws {Error} 找不到 JSON 或不是合法 JSON 时抛出。
 */
export function parseJsonObject(text: string): Fields {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("编剧结果中没有找到 JSON。");
  let value: unknown;
  try { value = JSON.parse(text.slice(start, end + 1)); }
  catch { throw new Error("编剧结果不是合法 JSON，请重试或换一个文本模型。"); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("编剧结果必须是 JSON 对象。");
  return value as Fields;
}

/**
 * 解析整体设定：章节可写成字符串或 { name, idea }，口播句带章节序号；返回不含节拍的方案底稿。
 *
 * @param text - 模型原始输出。
 * @returns 方案底稿与各章画面思路。
 * @throws {Error} JSON 不合法或缺少口播、地点时抛出。
 */
export function readDirectorBible(text: string): DirectorBible {
  const raw = parseJsonObject(text);
  const entries = (Array.isArray(raw.chapters) ? raw.chapters : []).flatMap((item): { name: string; idea: string }[] => {
    const fields: Fields = item && typeof item === "object" ? item as Fields : { name: item };
    const name = typeof fields.name === "string" ? fields.name.trim() : "";
    return name ? [{ name, idea: typeof fields.idea === "string" ? fields.idea.trim().slice(0, 120) : "" }] : [];
  });
  const plan = readCyberPlan({ ...raw, chapters: entries.map((entry) => entry.name), beats: [] });
  return { plan, ideas: plan.chapters.map((_, index) => entries[index]?.idea ?? "") };
}

/**
 * 章节覆盖的句子范围：该章第一句到最后一句。
 *
 * @param plan - 方案。
 * @param chapter - 章节序号。
 * @returns 起止句序号（含）；该章没有口播句时为 null。
 */
export function chapterRange(plan: CyberDirectorPlan, chapter: number): { start: number; end: number } | null {
  const indexes = plan.lines.flatMap((line, index) => line.chapter === chapter ? [index] : []);
  return indexes.length ? { start: Math.min(...indexes), end: Math.max(...indexes) } : null;
}

/**
 * 决定下一步：没有底稿先做整体设定；之后按章节顺序处理第一个未完成且次数未用尽的章节；
 * 有章节次数用尽仍未成功时视为失败，由调用方报错；全部完成后定稿。
 *
 * @param drafts - 当前中间稿；尚未开始时为 null。
 * @returns 下一步。
 */
export function nextDirectorStep(drafts: CyberDirectorDrafts | null): DirectorStep {
  if (!drafts) return { kind: "bible" };
  const chapter = drafts.plan.chapters.findIndex((_, index) => !drafts.done.includes(index));
  if (chapter < 0) return { kind: "done" };
  return { kind: "chapter", chapter, attempt: (drafts.attempts[String(chapter)] ?? 0) + 1 };
}

/**
 * 把单章导演结果合并进方案：覆盖该章每句的地点、景别、焦点、转场与关键词，替换该章原有节拍，追加新增地点与道具；
 * 整份方案重新过一遍宽松校验，非法的地点、景别等字段由校验统一修正。
 *
 * @param plan - 当前方案。
 * @param chapter - 章节序号。
 * @param text - 模型原始输出。
 * @returns 合并后的方案。
 * @throws {Error} JSON 不合法、该章没有口播句或没有任何节拍与逐句安排时抛出。
 */
export function mergeChapter(plan: CyberDirectorPlan, chapter: number, text: string): CyberDirectorPlan {
  const raw = parseJsonObject(text);
  const range = chapterRange(plan, chapter);
  if (!range) throw new Error(`第 ${chapter + 1} 章没有口播句。`);
  const annotations = (Array.isArray(raw.lines) ? raw.lines : []).filter((item): item is Fields => !!item && typeof item === "object");
  const rawBeats = (Array.isArray(raw.beats) ? raw.beats : []).filter((item): item is Fields => !!item && typeof item === "object");
  if (!annotations.length && !rawBeats.length) throw new Error(`第 ${chapter + 1} 章导演结果里没有逐句安排和节拍。`);
  const clamp = (value: unknown, fallback: number) => Math.min(range.end, Math.max(range.start, Math.round(Number(value ?? fallback)) || fallback));
  const lines = plan.lines.map((line, index) => {
    const note = index >= range.start && index <= range.end ? annotations.find((item) => Math.round(Number(item.index)) === index) : undefined;
    if (!note) return line;
    return { ...line, location: note.location ?? line.location, shot: note.shot ?? line.shot, focus: note.focus ?? null,
      transition: note.transition ?? null, illustration: note.illustration ?? null, keywords: Array.isArray(note.keywords) ? note.keywords : line.keywords };
  });
  const fresh = rawBeats.map((beat): CyberPlanBeat => {
    const line = clamp(beat.line, range.start);
    return { ...beat, kind: beat.kind as CyberPlanBeat["kind"], line, untilLine: Math.max(line, clamp(beat.untilLine ?? beat.line, line)) };
  });
  const kept = plan.beats.filter((beat) => beat.line < range.start || beat.line > range.end);
  const added = (value: unknown, known: readonly { id: string }[]) => (Array.isArray(value) ? value : [])
    .filter((item): item is Fields => !!item && typeof item === "object" && typeof (item as Fields).id === "string" && !known.some((entry) => entry.id === (item as Fields).id));
  const beats = [...kept, ...fresh].sort((left, right) => left.line - right.line);
  return readCyberPlan({ ...plan, lines, beats, locations: [...plan.locations, ...added(raw.addLocations, plan.locations)],
    props: [...plan.props, ...added(raw.addProps, plan.props)] });
}

/**
 * 找出章节内的画面空档：连续多句既没有节拍覆盖，也没有专属插画。
 *
 * @param plan - 当前方案。
 * @param chapter - 章节序号。
 * @returns 空档的起止句序号（含）；没有空档时为空数组。
 */
export function coverageGaps(plan: CyberDirectorPlan, chapter: number): { start: number; end: number }[] {
  const range = chapterRange(plan, chapter);
  if (!range) return [];
  const covered = new Set([...plan.beats.flatMap((beat) => Array.from({ length: beat.untilLine - beat.line + 1 }, (_, offset) => beat.line + offset)),
    ...plan.lines.flatMap((line, index) => line.illustration ? [index] : [])]);
  const gaps: { start: number; end: number }[] = [];
  let start = -1;
  for (let index = range.start; index <= range.end + 1; index += 1) {
    if (index <= range.end && !covered.has(index)) { if (start < 0) start = index; continue; }
    if (start >= 0 && index - start >= gapRun) gaps.push({ start, end: index - 1 });
    start = -1;
  }
  return gaps;
}

/**
 * 把空档写成给模型的修正反馈。
 *
 * @param gaps - 空档列表。
 * @returns 反馈文字。
 */
export function gapFeedback(gaps: readonly { start: number; end: number }[]): string {
  return `上一版有画面空档：${gaps.map((gap) => `第 ${gap.start} 到 ${gap.end} 句`).join("、")}连续三句以上没有任何节拍（角色、道具、隐喻、卡片）也没有专属插画（illustration）。`
    + "请重新输出本章完整结果，在这些位置补上专属插画或具体的角色动作、道具、隐喻道具，其余部分保持质量不变。";
}
