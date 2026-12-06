import { cyberUiAnchors, cyberUiComponents, type CyberUiBeat, type CyberUiChoice, type CyberUiItem, type CyberUiValue } from "@foundation/contracts";
import { readChoice, readList, readNumber, readRecord, readSpan, readText, readTime } from "./validation-primitives.js";

type Fields = Record<string, unknown>;

const tones = ["cyan", "orange", "green", "red", "white"] as const;

/**
 * 校验界面组件节拍：组件名、锚点、文字内容，以及随台词出现的项目、数值变化与选择。
 * 每个组件必需的字段不同：计数器必须有数值，选择框必须有 2 到 4 个选项与选择，对话框、飘字必须有文字。
 *
 * @param record - 节拍字段。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 界面组件节拍字段（不含编号与类型）。
 * @throws {Error} 字段不合法或缺少该组件必需的内容时抛出。
 */
export function readUiBeat(record: Fields, duration: number, label: string): Omit<CyberUiBeat, "id" | "kind"> {
  const span = readSpan(record, duration, label);
  const component = readChoice(record.component, cyberUiComponents, `${label}组件`);
  const optional = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const items = readItems(record.items, span, duration, label);
  const values = readValues(record.values, span, duration, label);
  const choice = record.choice == null ? null : readUiChoice(record.choice, span, duration, items.length, label);
  const beat = { ...span, component, anchor: readChoice(record.anchor ?? defaultAnchor(component), cyberUiAnchors, `${label}锚点`),
    title: optional(record.title, 16), text: optional(record.text, 40), icon: optional(record.icon, 24),
    tone: readChoice(record.tone ?? "cyan", tones, `${label}颜色`), level: Math.round(readNumber(record.level ?? 0, 0, 4, `${label}星级`)),
    items, values, choice };
  requireContent(beat, label);
  return beat;
}

/**
 * 各组件默认的锚点。
 *
 * @param component - 组件名。
 * @returns 默认锚点。
 */
function defaultAnchor(component: string): string {
  const table: Record<string, string> = { "chapter-bar": "top-left", counter: "top-right", "float-text": "center", dialog: "bottom",
    choice: "top-right", "skill-card": "side-right", "item-get": "top-right", unlock: "top-right", gauge: "top-left", exp: "top-left", quest: "side-left",
    buff: "top-left", "item-card": "side-right", inventory: "side-right", "level-card": "top-right", timer: "top-right", combo: "top-right", "level-up": "top-right",
    confirm: "top-right", result: "top-right", "game-over": "top-right", versus: "bottom", scale: "side-right", craft: "bottom", gacha: "side-right",
    "stat-panel": "side-left", "skill-tree": "side-right", "level-map": "bottom", leaderboard: "side-right", equip: "side-left", save: "top-right",
    letterbox: "center", loading: "bottom", pause: "center", warning: "top-right" };
  return table[component] ?? "center";
}

/**
 * 校验随台词出现的项目列表，时间必须在组件显示期间。
 *
 * @returns 项目列表，按时间排序。
 * @throws {Error} 项目过多、文字为空或时间越界时抛出。
 */
function readItems(value: unknown, span: { startMs: number; endMs: number }, duration: number, label: string): CyberUiItem[] {
  return readList(value ?? [], `${label}项目`, 0, 8).map((item, index) => {
    const fields = readRecord(item, `${label}第 ${index + 1} 项`);
    const atMs = fields.atMs == null ? span.startMs : readTime(fields.atMs, duration, `${label}第 ${index + 1} 项时间`);
    if (atMs < span.startMs || atMs >= span.endMs) throw new Error(`${label}第 ${index + 1} 项时间必须在组件显示期间。`);
    return { text: readText(fields.text, `${label}第 ${index + 1} 项文字`, 16), atMs };
  }).sort((left, right) => left.atMs - right.atMs);
}

/**
 * 校验计数器的数值变化列表，时间必须在组件显示期间。
 *
 * @returns 数值变化，按时间排序。
 * @throws {Error} 数值或时间不合法时抛出。
 */
function readValues(value: unknown, span: { startMs: number; endMs: number }, duration: number, label: string): CyberUiValue[] {
  return readList(value ?? [], `${label}数值`, 0, 6).map((item, index) => {
    const fields = readRecord(item, `${label}第 ${index + 1} 个数值`);
    const atMs = fields.atMs == null ? span.startMs : readTime(fields.atMs, duration, `${label}第 ${index + 1} 个数值时间`);
    if (atMs < span.startMs || atMs >= span.endMs) throw new Error(`${label}第 ${index + 1} 个数值时间必须在组件显示期间。`);
    return { atMs, from: fields.from == null ? null : readNumber(fields.from, -1e15, 1e15, `${label}起始数字`), to: readNumber(fields.to, -1e15, 1e15, `${label}目标数字`),
      decimals: Math.round(readNumber(fields.decimals ?? 0, 0, 2, `${label}小数位`)),
      prefix: typeof fields.prefix === "string" ? fields.prefix.slice(0, 6) : "", suffix: typeof fields.suffix === "string" ? fields.suffix.slice(0, 6) : "" };
  }).sort((left, right) => left.atMs - right.atMs);
}

/**
 * 校验选择框的选择：选中的项必须存在，点击时间在组件显示期间。
 *
 * @returns 选择。
 * @throws {Error} 选项序号或时间不合法时抛出。
 */
function readUiChoice(value: unknown, span: { startMs: number; endMs: number }, duration: number, count: number, label: string): CyberUiChoice {
  const fields = readRecord(value, `${label}选择`);
  const pick = Math.round(readNumber(fields.pick, 0, Math.max(0, count - 1), `${label}选中项`));
  const atMs = readTime(fields.atMs, duration, `${label}点击时间`);
  if (atMs <= span.startMs || atMs >= span.endMs) throw new Error(`${label}点击时间必须在组件显示期间。`);
  return { pick, atMs };
}

/**
 * 确认组件有它必需的内容，避免画出空壳。
 *
 * @param beat - 已读取的节拍字段。
 * @param label - 节拍名称。
 * @returns 内容齐全时正常结束。
 * @throws {Error} 缺少该组件必需的内容时抛出。
 */
function requireContent(beat: Omit<CyberUiBeat, "id" | "kind">, label: string): void {
  const need = (ok: boolean, what: string) => { if (!ok) throw new Error(`${label}（${beat.component}）必须写${what}。`); };
  if (["counter", "gauge", "exp", "timer", "combo"].includes(beat.component)) need(beat.values.length > 0, "数值");
  if (beat.component === "choice" || beat.component === "confirm") { need(beat.items.length >= 2 && beat.items.length <= 4, "2 到 4 个选项"); need(beat.choice !== null, "选择"); }
  if (beat.component === "quest" || beat.component === "inventory") need(beat.items.length > 0, "项目");
  if (beat.component === "dialog" || beat.component === "float-text" || beat.component === "warning" || beat.component === "gacha") need(beat.text !== "", "文字");
  const count = (min: number, max: number, what: string) => need(beat.items.length >= min && beat.items.length <= max, what);
  if (beat.component === "versus") count(2, 2, "2 个对手名字");
  if (beat.component === "scale") { count(2, 2, "左右两边的名字"); need(beat.values.length >= 1, "数值"); }
  if (beat.component === "craft") { count(2, 3, "2 到 3 个材料"); need(beat.text !== "", "成品名称"); }
  if (beat.component === "stat-panel") { count(2, 6, "2 到 6 项属性"); need(beat.values.length >= 1, "数值"); }
  if (beat.component === "skill-tree" || beat.component === "level-map") count(3, 6, "3 到 6 个节点");
  if (beat.component === "leaderboard") count(2, 6, "2 到 6 个名次");
  if (beat.component === "equip") count(1, 6, "1 到 6 件装备");
  if (["skill-card", "item-get", "unlock", "item-card", "buff", "level-card", "quest"].includes(beat.component)) need(beat.title !== "", "标题");
}
