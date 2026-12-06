import type { CyberDirectorPlan } from "@foundation/contracts";
import { chapterRange } from "./cyber-director-stages.js";

/** 单章导演的输入摘要，由提示词组装器序列化给模型。 */
export interface ChapterBrief {
  title: string;
  chapterIndex: number;
  chapterCount: number;
  chapterName: string;
  idea: string;
  hookLines: number;
  locations: { id: string; ambience: string; decor: string[] }[];
  props: { id: string; name: string }[];
  cast: { id: string; name: string }[];
  before: { index: number; text: string }[];
  lines: { index: number; text: string; keywords: string[] }[];
  after: { index: number; text: string }[];
  used: string;
  feedback: string;
}

/**
 * 汇总前面章节已用的手法，让后面的章节换花样：地点、节拍类型、隐喻画法与出场角色。
 *
 * @param plan - 当前方案。
 * @param before - 只统计这个句序号之前的内容。
 * @returns 一段给模型看的中文摘要；还没有内容时为空串。
 */
export function usedSummary(plan: CyberDirectorPlan, before: number): string {
  const count = (items: string[]) => [...items.reduce((map, item) => map.set(item, (map.get(item) ?? 0) + 1), new Map<string, number>())]
    .sort((left, right) => right[1] - left[1]).map(([name, times]) => `${name}×${times}`).join("、");
  const beats = plan.beats.filter((beat) => beat.line < before);
  const places = count(plan.lines.slice(0, before).map((line) => line.location));
  const kinds = count(beats.map((beat) => beat.kind));
  const metaphors = count(beats.filter((beat) => beat.kind === "metaphor").map((beat) => String(beat.variant)));
  const actors = count(beats.filter((beat) => beat.kind === "actor").map((beat) => String(beat.character)));
  const parts = [places && `地点：${places}`, kinds && `节拍：${kinds}`, metaphors && `隐喻画法：${metaphors}`, actors && `出场角色：${actors}`];
  return parts.filter(Boolean).join("\n");
}

/**
 * 组装单章导演的输入摘要。
 *
 * @param plan - 当前方案（含整体设定与已完成章节）。
 * @param ideas - 各章画面思路。
 * @param chapter - 章节序号。
 * @param feedback - 待修正的反馈；没有时为空串。
 * @returns 输入摘要。
 * @throws {Error} 该章没有口播句时抛出。
 */
export function chapterBrief(plan: CyberDirectorPlan, ideas: readonly string[], chapter: number, feedback = ""): ChapterBrief {
  const range = chapterRange(plan, chapter);
  if (!range) throw new Error(`第 ${chapter + 1} 章没有口播句。`);
  const slice = (from: number, to: number) => plan.lines.slice(Math.max(0, from), Math.max(0, to)).map((line, offset) => ({ index: Math.max(0, from) + offset, text: line.text }));
  return {
    title: plan.title, chapterIndex: chapter, chapterCount: plan.chapters.length, chapterName: plan.chapters[chapter] ?? "", idea: ideas[chapter] ?? "",
    hookLines: plan.opening?.hookLines ?? 0,
    locations: plan.locations.map((location) => ({ id: location.id, ambience: location.ambience, decor: location.decor.map((item) => plan.props.find((prop) => prop.id === item.propId)?.name ?? item.propId) })),
    props: plan.props.map((prop) => ({ id: prop.id, name: prop.name })),
    cast: (plan.cast ?? []).map((item) => ({ id: item.id, name: item.name })),
    before: slice(range.start - 3, range.start), after: slice(range.end + 1, range.end + 3),
    lines: plan.lines.slice(range.start, range.end + 1).map((line, offset) => ({ index: range.start + offset, text: line.text, keywords: line.keywords })),
    used: usedSummary(plan, range.start), feedback,
  };
}
