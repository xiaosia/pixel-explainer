import { cyberMetaphorVariants, type CyberCompareSide, type CyberMetaphorVariant } from "@foundation/contracts";
import { readChoice, readList, readNumber, readRecord, readSpan, readText, readTime } from "./validation-primitives.js";

type Fields = Record<string, unknown>;

/**
 * 校验关卡标题卡。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 标题卡数据。
 * @throws {Error} 时间或文字不合法时抛出。
 */
export function readTitleCard(record: Fields, duration: number, label: string) {
  const atMs = readTime(record.atMs, duration, `${label}出现时间`);
  const endMs = readTime(record.endMs, duration, `${label}消失时间`);
  if (endMs <= atMs) throw new Error(`${label}消失时间必须晚于出现时间。`);
  return { atMs, endMs, kicker: readText(record.kicker, `${label}小标题`, 10), title: readText(record.title, `${label}标题`, 14) };
}

/**
 * 校验金句卡。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 金句卡数据。
 * @throws {Error} 时间或文字不合法时抛出。
 */
export function readQuote(record: Fields, duration: number, label: string) {
  return { ...readSpan(record, duration, label), text: readText(record.text, `${label}金句`, 48),
    source: typeof record.source === "string" ? record.source.trim().slice(0, 16) : "" };
}

/**
 * 校验清单：每项在显示期间依次出现。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 清单数据。
 * @throws {Error} 项目数量、文字或出现时间不合法时抛出。
 */
export function readChecklist(record: Fields, duration: number, label: string) {
  const span = readSpan(record, duration, label);
  const items = readList(record.items, `${label}清单项`, 1, 5).map((item, index) => {
    const fields = readRecord(item, `${label}第 ${index + 1} 项`);
    const atMs = readTime(fields.atMs, duration, `${label}第 ${index + 1} 项出现时间`);
    if (atMs < span.startMs || atMs >= span.endMs) throw new Error(`${label}第 ${index + 1} 项必须在清单显示期间出现。`);
    return { text: readText(fields.text, `${label}第 ${index + 1} 项`, 14), atMs };
  });
  return { ...span, title: readText(record.title, `${label}标题`, 12), items };
}

/**
 * 校验 A/B 对比：两侧文字与可选的胜出判定。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 对比数据。
 * @throws {Error} 文字、判定或判定时间不合法时抛出。
 */
export function readCompare(record: Fields, duration: number, label: string) {
  const span = readSpan(record, duration, label);
  const side = (value: unknown, name: string): CyberCompareSide => {
    const fields = readRecord(value, `${label}${name}`);
    return { title: readText(fields.title, `${label}${name}标题`, 10), text: readText(fields.text, `${label}${name}说明`, 24) };
  };
  const verdict = record.verdict === "left" || record.verdict === "right" ? record.verdict : null;
  const verdictAtMs = verdict ? readTime(record.verdictAtMs, duration, `${label}判定时间`) : null;
  if (verdictAtMs !== null && (verdictAtMs < span.startMs || verdictAtMs >= span.endMs)) throw new Error(`${label}判定时间必须在对比显示期间。`);
  return { ...span, left: side(record.left, "左侧"), right: side(record.right, "右侧"), verdict, verdictAtMs };
}

/**
 * 校验大数字滚动。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 大数字数据。
 * @throws {Error} 数值、时长或文字不合法时抛出。
 */
export function readBigNumber(record: Fields, duration: number, label: string) {
  const span = readSpan(record, duration, label);
  return { ...span, from: readNumber(record.from ?? 0, -1e15, 1e15, `${label}起始值`), to: readNumber(record.to, -1e15, 1e15, `${label}目标值`),
    decimals: Math.round(readNumber(record.decimals ?? 0, 0, 2, `${label}小数位`)),
    prefix: typeof record.prefix === "string" ? record.prefix.slice(0, 4) : "",
    suffix: typeof record.suffix === "string" ? record.suffix.slice(0, 6) : "",
    label: typeof record.label === "string" ? record.label.trim().slice(0, 16) : "",
    countMs: Math.round(readNumber(record.countMs ?? 1_200, 200, Math.max(200, span.endMs - span.startMs), `${label}滚动时长`)) };
}

/**
 * 校验片头：开头模板编号、标题、一句话承诺（可空）与关卡列表。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 片头数据。
 * @throws {Error} 时间或文字不合法时抛出。
 */
export function readOpening(record: Fields, duration: number, label: string) {
  const tagline = typeof record.tagline === "string" ? record.tagline.trim() : "";
  if ([...tagline].length > 24) throw new Error(`${label}一句话承诺不能超过 24 个字符。`);
  return { ...readSpan(record, duration, label), template: readText(record.template ?? "arcade", `${label}模板`, 40),
    title: readText(record.title, `${label}标题`, 20), tagline,
    chapters: readList(record.chapters ?? [], `${label}关卡`, 0, 8).map((item, index) => readText(item, `${label}第 ${index + 1} 关`, 10)) };
}

/** 各画法需要的文字项数量范围。 */
const metaphorItemRange: Record<CyberMetaphorVariant, [number, number]> = { payslip: [1, 3], pedestals: [2, 3], tracks: [2, 2], "coin-pile": [1, 1], wheel: [0, 2] };

/**
 * 校验场景隐喻道具：画法、标题、随台词出现的文字项与可选的胜出判定。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 隐喻道具数据。
 * @throws {Error} 画法、文字项数量、出现时间或判定不合法时抛出。
 */
export function readMetaphor(record: Fields, duration: number, label: string) {
  const span = readSpan(record, duration, label);
  const variant = readChoice(record.variant, cyberMetaphorVariants, `${label}画法`);
  const [min, max] = metaphorItemRange[variant];
  const items = readList(record.items ?? [], `${label}文字项`, min, max).map((item, index) => {
    const fields = readRecord(item, `${label}第 ${index + 1} 项`);
    const atMs = readTime(fields.atMs, duration, `${label}第 ${index + 1} 项出现时间`);
    if (atMs < span.startMs || atMs >= span.endMs) throw new Error(`${label}第 ${index + 1} 项必须在显示期间出现。`);
    return { text: readText(fields.text, `${label}第 ${index + 1} 项`, 12), atMs };
  });
  const verdict = typeof record.verdict === "number" ? Math.round(readNumber(record.verdict, 0, Math.max(0, items.length - 1), `${label}判定位置`)) : null;
  const verdictAtMs = verdict !== null ? readTime(record.verdictAtMs, duration, `${label}判定时间`) : null;
  if (verdictAtMs !== null && (verdictAtMs < span.startMs || verdictAtMs >= span.endMs)) throw new Error(`${label}判定时间必须在显示期间。`);
  const title = typeof record.title === "string" ? record.title.trim() : "";
  if ([...title].length > 12) throw new Error(`${label}标题不能超过 12 个字符。`);
  const slots = readList(record.slots ?? [], `${label}图片位`, 0, 4).map((item, index) => {
    if (typeof item !== "string" || [...item].length > 40) throw new Error(`${label}第 ${index + 1} 个图片位必须是编号字符串。`);
    return item.trim();
  });
  return { ...span, variant, title, items, verdict, verdictAtMs, slots };
}
