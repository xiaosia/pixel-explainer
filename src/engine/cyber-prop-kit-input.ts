import type { CyberBeat, CyberProp, CyberPropKit, CyberPropSlot, CyberPropState, CyberPropTimeline, CyberSlotChange } from "@foundation/contracts";
import { readChoice, readList, readNumber, readRecord, readText, readTime } from "./validation-primitives.js";

type Fields = Record<string, unknown>;

const slotKinds = ["text", "number", "grid"] as const;
const stateFx = ["crossfade", "flash", "break", "glow"] as const;
const exits = ["fade", "drop", "none"] as const;

/**
 * 校验道具表里的状态与槽位定义；都没有时返回空对象，道具保持只有一张图的普通道具。
 *
 * @param fields - 道具字段。
 * @param label - 道具名称。
 * @returns 可展开进道具的类型、状态与槽位。
 * @throws {Error} 编号重复或字段不合法时抛出。
 */
export function readPropKit(fields: Fields, label: string): CyberPropKit {
  const kit: CyberPropKit = {};
  if (fields.kind != null) kit.kind = readChoice(fields.kind, ["sprite", "carrier"] as const, `${label}类型`);
  if (fields.states != null) kit.states = readStates(fields.states, label);
  if (fields.slots != null) kit.slots = readSlots(fields.slots, label);
  return kit;
}

/**
 * 校验道具状态列表，状态编号在道具内唯一。
 *
 * @param value - 未信任的状态数组。
 * @param label - 道具名称。
 * @returns 状态列表。
 * @throws {Error} 编号重复或字段不合法时抛出。
 */
function readStates(value: unknown, label: string): CyberPropState[] {
  const ids = new Set<string>();
  return readList(value, `${label}状态`, 1, 8).map((item, index) => {
    const name = `${label}第 ${index + 1} 个状态`;
    const fields = readRecord(item, name);
    const id = readText(fields.id, `${name}编号`, 40);
    if (ids.has(id)) throw new Error(`${name}编号重复。`);
    ids.add(id);
    return { id, name: readText(fields.name, `${name}名称`, 12),
      prompt: typeof fields.prompt === "string" ? fields.prompt.trim().slice(0, 600) : "",
      assetId: fields.assetId == null ? null : readText(fields.assetId, `${name}图片资产`, 80) };
  });
}

/**
 * 校验槽位列表，槽位编号在道具内唯一，区域用 0–1 的相对坐标且不能超出道具图。
 *
 * @param value - 未信任的槽位数组。
 * @param label - 道具名称。
 * @returns 槽位列表。
 * @throws {Error} 编号重复、区域越界或字段不合法时抛出。
 */
function readSlots(value: unknown, label: string): CyberPropSlot[] {
  const ids = new Set<string>();
  return readList(value, `${label}槽位`, 1, 12).map((item, index) => {
    const name = `${label}第 ${index + 1} 个槽位`;
    const fields = readRecord(item, name);
    const id = readText(fields.id, `${name}编号`, 40);
    if (ids.has(id)) throw new Error(`${name}编号重复。`);
    ids.add(id);
    const rect = readList(fields.rect, `${name}区域`, 4, 4).map((part, at) => readNumber(part, 0, 1, `${name}区域第 ${at + 1} 项`));
    if (rect[2]! <= 0 || rect[3]! <= 0 || rect[0]! + rect[2]! > 1.0001 || rect[1]! + rect[3]! > 1.0001) throw new Error(`${name}区域超出道具图。`);
    return { id, kind: readChoice(fields.kind, slotKinds, `${name}类型`), rect: rect as CyberPropSlot["rect"] };
  });
}

/**
 * 校验道具节拍的状态切换、槽位变化与退场方式；时间必须落在道具显示期间。
 *
 * @param record - 节拍字段。
 * @param span - 道具显示的起止毫秒。
 * @param duration - 单期总时长。
 * @param label - 节拍名称。
 * @returns 可展开进道具节拍的时间线字段，都没写时为空对象。
 * @throws {Error} 时间越界或字段不合法时抛出。
 */
export function readPropTimeline(record: Fields, span: { startMs: number; endMs: number }, duration: number, label: string): CyberPropTimeline {
  const timeline: CyberPropTimeline = {};
  const within = (value: unknown, name: string): number => {
    const atMs = readTime(value, duration, name);
    if (atMs < span.startMs || atMs >= span.endMs) throw new Error(`${name}必须在道具显示期间。`);
    return atMs;
  };
  if (record.exit != null) timeline.exit = readChoice(record.exit, exits, `${label}退场方式`);
  if (record.stateChanges != null) {
    timeline.stateChanges = readList(record.stateChanges, `${label}状态切换`, 0, 12).map((item, index) => {
      const fields = readRecord(item, `${label}第 ${index + 1} 个状态切换`);
      return { atMs: within(fields.atMs, `${label}状态切换时间`), stateId: readText(fields.stateId, `${label}状态编号`, 40),
        fx: readChoice(fields.fx ?? "crossfade", stateFx, `${label}切换过渡`) };
    }).sort((left, right) => left.atMs - right.atMs);
  }
  if (record.slotChanges != null) {
    timeline.slotChanges = readList(record.slotChanges, `${label}槽位变化`, 0, 40).map((item, index) => {
      const fields = readRecord(item, `${label}第 ${index + 1} 个槽位变化`);
      return readSlotChange(fields, within(fields.atMs, `${label}槽位变化时间`), `${label}第 ${index + 1} 个槽位变化`);
    }).sort((left, right) => left.atMs - right.atMs);
  }
  return timeline;
}

/**
 * 校验一次槽位变化的内容字段：文字、数字区间、格数与前后缀。
 *
 * @param fields - 变化字段。
 * @param atMs - 已校验的变化时间。
 * @param label - 变化名称。
 * @returns 槽位变化。
 * @throws {Error} 字段不合法时抛出。
 */
function readSlotChange(fields: Fields, atMs: number, label: string): CyberSlotChange {
  const optional = (value: unknown, min: number, max: number, name: string): number | null => value == null ? null : readNumber(value, min, max, `${label}${name}`);
  return { atMs, slotId: readText(fields.slotId, `${label}槽位编号`, 40),
    text: typeof fields.text === "string" ? fields.text.trim().slice(0, 24) : "",
    from: optional(fields.from, -1e15, 1e15, "起始数字"), to: optional(fields.to, -1e15, 1e15, "目标数字"),
    cells: optional(fields.cells, 0, 400, "格数"), decimals: Math.round(readNumber(fields.decimals ?? 0, 0, 2, `${label}小数位`)),
    prefix: typeof fields.prefix === "string" ? fields.prefix.slice(0, 6) : "", suffix: typeof fields.suffix === "string" ? fields.suffix.slice(0, 6) : "" };
}

/**
 * 确认道具节拍引用的状态与槽位都在对应道具的定义里。
 *
 * @param beats - 节拍。
 * @param props - 道具表。
 * @returns 全部存在时正常结束。
 * @throws {Error} 引用了不存在的状态或槽位，或槽位类型与内容不符时抛出。
 */
export function requirePropKitReferences(beats: CyberBeat[], props: CyberProp[]): void {
  for (const beat of beats) {
    if (beat.kind !== "prop") continue;
    const prop = props.find((item) => item.id === beat.propId);
    for (const change of beat.stateChanges ?? []) {
      if (!prop?.states?.some((state) => state.id === change.stateId)) throw new Error(`节拍 ${beat.id} 引用了道具 ${beat.propId} 不存在的状态 ${change.stateId}。`);
    }
    for (const change of beat.slotChanges ?? []) {
      const slot = prop?.slots?.find((item) => item.id === change.slotId);
      if (!slot) throw new Error(`节拍 ${beat.id} 引用了道具 ${beat.propId} 不存在的槽位 ${change.slotId}。`);
      if (slot.kind === "number" && change.to == null) throw new Error(`节拍 ${beat.id} 的数字槽位 ${slot.id} 必须写目标数字。`);
      if (slot.kind === "grid" && change.cells == null) throw new Error(`节拍 ${beat.id} 的格子槽位 ${slot.id} 必须写格数。`);
      if (slot.kind === "text" && !change.text) throw new Error(`节拍 ${beat.id} 的文字槽位 ${slot.id} 必须写文字。`);
    }
  }
}
