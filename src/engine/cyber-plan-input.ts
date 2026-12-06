import type { CyberAmbience, CyberBeatKind, CyberDirectorPlan, CyberPlanBeat, CyberPlanLine, CyberPlanProp, CyberShot, CyberTransition } from "@foundation/contracts";
import { readLocationDecor } from "./cyber-plan-decor.js";
import { libraryIdPattern } from "./effect-input.js";
import { readPlanCast } from "./cyber-plan-cast.js";
import { readPlanKit } from "./cyber-plan-kit.js";
import { readList, readRecord } from "./validation-primitives.js";

const shots: readonly CyberShot[] = ["wide", "medium", "close"];
const transitions: readonly CyberTransition[] = ["cut", "dissolve", "slide", "zoom", "iris", "glitch"];

/**
 * 从文本模型输出中取出 JSON：容忍代码围栏与前后说明文字。
 *
 * @param text - 模型原始输出。
 * @returns 规范化后的导演方案。
 * @throws {Error} 找不到 JSON 或结构不合法时抛出。
 */
export function parseCyberPlanText(text: string): CyberDirectorPlan {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("编剧结果中没有找到 JSON。");
  let value: unknown;
  try { value = JSON.parse(text.slice(start, end + 1)); }
  catch { throw new Error("编剧结果不是合法 JSON，请重试或换一个文本模型。"); }
  return readCyberPlan(value);
}

/**
 * 宽松校验导演方案：截断超长文字、修正越界锚点，只在缺少口播或地点时报错。
 *
 * @param value - 未信任的方案。
 * @returns 规范化后的导演方案。
 * @throws {Error} 没有口播句或没有地点时抛出。
 */
export function readCyberPlan(value: unknown): CyberDirectorPlan {
  const record = readRecord(value, "导演方案");
  const chapters = list(record.chapters, 8).map((item) => text(item, 10)).filter(Boolean);
  if (!chapters.length) chapters.push("正片");
  const decorProps: CyberPlanProp[] = [];
  const locations = list(record.locations, 500).map((item, index) => {
    const fields = readRecord(item, `第 ${index + 1} 个地点`);
    const ambience: CyberAmbience = typeof fields.ambience === "string" && libraryIdPattern.test(fields.ambience.trim()) ? fields.ambience.trim() : "none";
    const id = identifier(fields.id, `location-${index + 1}`);
    const dressing = readLocationDecor(fields.decor, id, identifier);
    decorProps.push(...dressing.props);
    return { id, prompt: text(fields.prompt, 600), ambience, decor: dressing.decor };
  });
  if (!locations.length) throw new Error("导演方案缺少地点。");
  const storyProps = list(record.props, 2_000).map((item, index) => {
    const fields = readRecord(item, `第 ${index + 1} 个道具`);
    return { id: identifier(fields.id, `prop-${index + 1}`), name: text(fields.name, 12) || `道具${index + 1}`, prompt: text(fields.prompt, 600), ...readPlanKit(fields, identifier) };
  });
  const props = [...storyProps, ...decorProps.filter((prop) => !storyProps.some((story) => story.id === prop.id))];
  const locationIds = new Set(locations.map((item) => item.id));
  const lines: CyberPlanLine[] = readList(record.lines, "口播句", 1, 5_000).flatMap((item) => {
    const fields = readRecord(item, "口播句");
    const line = text(fields.text, 80);
    if (!line) return [];
    const keywords = list(fields.keywords, 4).map((word) => text(word, 10)).filter((word) => word && line.includes(word));
    const chapter = Math.min(chapters.length - 1, Math.max(0, Math.round(Number(fields.chapter) || 0)));
    const requested = identifier(fields.location, "");
    const location = locationIds.has(requested) ? requested : locations[0]!.id;
    const shot = shots.includes(fields.shot as CyberShot) ? fields.shot as CyberShot : "wide";
    const transition = transitions.includes(fields.transition as CyberTransition) ? fields.transition as CyberTransition : null;
    const focus = typeof fields.focus === "string" && fields.focus.trim() ? identifier(fields.focus, "") || null : null;
    const illustration = text(fields.illustration, 600) || null;
    return [{ text: line, keywords, chapter, location, shot, focus, transition, illustration }];
  });
  if (!lines.length) throw new Error("导演方案缺少口播句。");
  const beats = list(record.beats, 20_000).flatMap((item): CyberPlanBeat[] => {
    if (!item || typeof item !== "object") return [];
    const fields = item as Record<string, unknown>;
    if (typeof fields.kind !== "string") return [];
    const line = clampLine(fields.line, lines.length);
    const untilLine = Math.max(line, clampLine(fields.untilLine ?? fields.line, lines.length));
    const morph = fields.morphTo && typeof fields.morphTo === "object" ? fields.morphTo as Record<string, unknown> : null;
    return [{ ...fields, kind: fields.kind as CyberBeatKind, line, untilLine,
      ...(typeof fields.propId === "string" ? { propId: identifier(fields.propId, "") } : {}),
      ...(typeof fields.character === "string" ? { character: identifier(fields.character, "") } : {}),
      ...(morph ? { morphTo: { ...morph, propId: identifier(morph.propId, "") } } : {}) }];
  });
  return { title: text(record.title, 20) || "未命名", channel: text(record.channel, 12) || "像素讲解", chapters, locations, props,
    cast: readPlanCast(record.cast, identifier), opening: readOpening(record.opening, lines.length), lines, beats };
}

/**
 * 宽松读取开场设置：钩子句数限制在 0–3 且至少留一句正文，缺失时片头放在最开始。
 *
 * @param value - 未信任的开场设置。
 * @param lineCount - 口播句数。
 * @returns 开场设置。
 */
function readOpening(value: unknown, lineCount: number): { hookLines: number; tagline: string } {
  const fields = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const hookLines = Math.max(0, Math.min(3, lineCount - 1, Math.round(Number(fields.hookLines) || 0)));
  return { hookLines, tagline: text(fields.tagline, 24) };
}

/**
 * 读取可选数组并限制长度。
 *
 * @param value - 未信任的值。
 * @param max - 最多保留的项数。
 * @returns 数组；不是数组时返回空数组。
 */
function list(value: unknown, max: number): unknown[] {
  return Array.isArray(value) ? value.slice(0, max) : [];
}

/**
 * 读取文字并截断。
 *
 * @param value - 未信任的值。
 * @param max - 最大字符数。
 * @returns 去除首尾空白并截断后的文字；不是字符串时返回空字符串。
 */
function text(value: unknown, max: number): string {
  return typeof value === "string" ? [...value.trim()].slice(0, max).join("") : "";
}

/**
 * 读取编号：保留各语种字母、数字、下划线与连字符，其余字符替换为连字符。
 *
 * @param value - 未信任的值。
 * @param fallback - 编号无效时的替代值。
 * @returns 编号。
 */
function identifier(value: unknown, fallback: string): string {
  const cleaned = typeof value === "string" ? value.trim().toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu, "-").slice(0, 40) : "";
  return cleaned.replace(/^-+|-+$/gu, "") || fallback;
}

/**
 * 把句子序号限制在合法范围内。
 *
 * @param value - 未信任的序号。
 * @param count - 口播句总数。
 * @returns 0 起的合法序号。
 */
function clampLine(value: unknown, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.round(Number(value) || 0)));
}
