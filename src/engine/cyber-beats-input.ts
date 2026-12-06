import type { CyberBeat, CyberChartStamp, CyberTerminalLine, CyberTone } from "@foundation/contracts";
import { readActorBeat, readCrowdBeat } from "./cyber-cast-input.js";
import { readPropTimeline } from "./cyber-prop-kit-input.js";
import { readUiBeat } from "./cyber-ui-input.js";
import { readBigNumber, readChecklist, readCompare, readMetaphor, readOpening, readQuote, readTitleCard } from "./cyber-cards-input.js";
import { readChoice, readList, readNumber, readRecord, readSpan, readText, readTime } from "./validation-primitives.js";

type Fields = Record<string, unknown>;
type BeatReader = (record: Fields, durationMs: number, label: string) => Omit<CyberBeat, "id" | "kind">;

const tones = ["cyan", "orange", "green", "red", "white"] as const;

/** 节拍类型到校验器的映射；新增组件只需登记一项。 */
const readers: Record<CyberBeat["kind"], BeatReader> = {
  "coin-drop": (record, duration, label) => ({ ...moment(record, duration, label), label: readText(record.label, `${label}标签`, 12) }),
  "coin-split": (record, duration, label) => ({ ...readSpan(record, duration, label),
    generations: Math.round(readNumber(record.generations, 1, 8, `${label}裂变代数`)),
    stepMs: Math.round(readNumber(record.stepMs, 120, 1_000, `${label}裂变间隔`)), label: readText(record.label, `${label}标签`, 24) }),
  "growth-chart": readChart,
  stamp: (record, duration, label) => ({ ...moment(record, duration, label), text: readText(record.text, `${label}文字`, 10),
    tone: readChoice(record.tone, tones, `${label}颜色`), x: readNumber(record.x, 0, 480, `${label}横坐标`), y: readNumber(record.y, 0, 270, `${label}纵坐标`) }),
  terminal: readTerminal,
  alert: (record, duration, label) => readSpan(record, duration, label),
  prop: readPropBeat,
  "title-card": readTitleCard,
  opening: readOpening,
  quote: readQuote,
  checklist: readChecklist,
  compare: readCompare,
  metaphor: readMetaphor,
  "big-number": readBigNumber,
  actor: readActorBeat,
  crowd: readCrowdBeat,
  ui: readUiBeat,
  achievement: (record, duration, label) => ({ ...moment(record, duration, label), headline: readText(record.headline, `${label}标题`, 16),
    text: readText(record.text, `${label}说明`, 16), collect: record.collect === true }),
  fx: (record, duration, label) => ({ ...readSpan(record, duration, label), effectId: readText(record.effectId, `${label}特效编号`, 64),
    text: typeof record.text === "string" ? record.text.trim().slice(0, 200) : "",
    keywords: Array.isArray(record.keywords) ? record.keywords.filter((item): item is string => typeof item === "string").slice(0, 6).map((item) => item.slice(0, 16)) : [] }),
};

/** 可以指定 AI 定制版式（effectId）的卡片类型。 */
const restylable = new Set<CyberBeat["kind"]>(["quote", "checklist", "compare", "big-number"]);

/**
 * 校验赛博节拍组件列表。
 *
 * @param value - 未信任的节拍数组。
 * @param durationMs - 单期总时长。
 * @returns 按开始时间排序的节拍。
 * @throws {Error} 类型未知、编号重复、时间越界或数据不合法时抛出。
 */
export function readCyberBeats(value: unknown, durationMs: number): CyberBeat[] {
  const ids = new Set<string>();
  return readList(value, "节拍组件", 0, 20_000).map((item, index) => {
    const label = `第 ${index + 1} 个节拍`;
    const record = readRecord(item, label);
    const id = readText(record.id, `${label}编号`, 40);
    if (ids.has(id)) throw new Error(`${label}编号重复。`);
    ids.add(id);
    const kind = record.kind as CyberBeat["kind"];
    const reader = readers[kind];
    if (!reader) throw new Error(`${label}类型只能是 ${Object.keys(readers).join("、")}。`);
    const effectId = restylable.has(kind) && typeof record.effectId === "string" && record.effectId ? { effectId: record.effectId.slice(0, 64) } : {};
    return { id, kind, ...reader(record, durationMs, label), ...effectId } as CyberBeat;
  }).sort((left, right) => beatStart(left) - beatStart(right));
}

/**
 * 节拍的开始时间。
 *
 * @param beat - 节拍。
 * @returns 开始毫秒。
 */
export function beatStart(beat: CyberBeat): number {
  return "atMs" in beat ? beat.atMs : beat.startMs;
}

/**
 * 读取瞬时节拍的出现与消失时间。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 出现与消失毫秒。
 * @throws {Error} 时间越界或消失不晚于出现时抛出。
 */
function moment(record: Fields, duration: number, label: string): { atMs: number; endMs: number } {
  const atMs = readTime(record.atMs, duration, `${label}出现时间`);
  const endMs = readTime(record.endMs, duration, `${label}消失时间`);
  if (endMs <= atMs) throw new Error(`${label}消失时间必须晚于出现时间。`);
  return { atMs, endMs };
}

/**
 * 校验增长图：数值序列、逐个出现与冲高的节奏、可选印章。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 增长图数据。
 * @throws {Error} 数值、节奏或印章不合法时抛出。
 */
function readChart(record: Fields, duration: number, label: string) {
  const span = readSpan(record, duration, label);
  const values = readList(record.values, `${label}数值`, 2, 40).map((item, index) => readNumber(item, 0, 1e15, `${label}第 ${index + 1} 个数值`));
  if (!values.some((item) => item > 0)) throw new Error(`${label}至少需要一个大于零的数值。`);
  const stamp = (value: unknown, name: string): CyberChartStamp | null => {
    if (value == null) return null;
    const fields = readRecord(value, `${label}${name}`);
    return { index: Math.round(readNumber(fields.index, 0, values.length - 1, `${label}${name}位置`)),
      atMs: readTime(fields.atMs, duration, `${label}${name}时间`), text: readText(fields.text, `${label}${name}文字`, 8) };
  };
  return { ...span, values, revealStepMs: Math.round(readNumber(record.revealStepMs, 20, 500, `${label}出现间隔`)),
    surgeFrom: Math.round(readNumber(record.surgeFrom, 0, values.length, `${label}冲高起点`)),
    surgeStartMs: readTime(record.surgeStartMs, duration, `${label}冲高时间`),
    surgeStepMs: Math.round(readNumber(record.surgeStepMs, 50, 1_000, `${label}冲高间隔`)),
    counterLabel: readText(record.counterLabel ?? "DAY", `${label}计数标签`, 6),
    counterPrefix: typeof record.counterPrefix === "string" ? record.counterPrefix.slice(0, 6) : "",
    highlight: stamp(record.highlight, "高亮印章"), finalStamp: stamp(record.finalStamp, "结尾印章") };
}

/**
 * 校验道具节拍：位置、大小、进场与持续动作、可选变身；道具编号由整期规格再核对。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 道具节拍数据。
 * @throws {Error} 字段不合法或变身时间不在显示期间时抛出。
 */
function readPropBeat(record: Fields, duration: number, label: string) {
  const span = readSpan(record, duration, label);
  let morphTo: { propId: string; atMs: number } | null = null;
  if (record.morphTo != null) {
    const fields = readRecord(record.morphTo, `${label}变身`);
    const atMs = readTime(fields.atMs, duration, `${label}变身时间`);
    if (atMs <= span.startMs || atMs >= span.endMs) throw new Error(`${label}变身时间必须在道具显示期间。`);
    morphTo = { propId: readText(fields.propId, `${label}变身道具`, 40), atMs };
  }
  return { ...span, propId: readText(record.propId, `${label}道具`, 40),
    x: readNumber(record.x ?? 240, 0, 480, `${label}横坐标`), y: readNumber(record.y ?? 130, 0, 270, `${label}纵坐标`),
    size: readNumber(record.size ?? 72, 16, 220, `${label}大小`),
    enter: readChoice(record.enter ?? "pop", ["pop", "drop", "slide", "fade"] as const, `${label}进场方式`),
    motion: readChoice(record.motion ?? "float", ["float", "spin", "pulse", "none"] as const, `${label}持续动作`),
    label: typeof record.label === "string" ? record.label.trim().slice(0, 12) : "", morphTo,
    ...readPropTimeline(record, span, duration, label) };
}

/**
 * 校验终端选择：输出行、问题、答案与点击时间。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 终端数据。
 * @throws {Error} 行数、文字或点击时间不合法时抛出。
 */
function readTerminal(record: Fields, duration: number, label: string) {
  const span = readSpan(record, duration, label);
  const line = (value: unknown, name: string): CyberTerminalLine => {
    const fields = readRecord(value, `${label}${name}`);
    return { text: readText(fields.text, `${label}${name}`, 20), tone: readChoice(fields.tone, tones, `${label}${name}颜色`) as CyberTone };
  };
  const clickAtMs = readTime(record.clickAtMs, duration, `${label}点击时间`);
  if (clickAtMs < span.startMs || clickAtMs >= span.endMs) throw new Error(`${label}点击时间必须在终端显示期间。`);
  return { ...span, title: readText(record.title, `${label}标题`, 24),
    lines: readList(record.lines, `${label}输出`, 1, 3).map((item, index) => line(item, `第 ${index + 1} 行`)),
    question: readText(record.question, `${label}问题`, 16), answer: readChoice(record.answer, ["Y", "N"] as const, `${label}答案`),
    clickAtMs, result: line(record.result, "结果") };
}
