import type { CyberActorAction, CyberActorBeat, CyberBeat, CyberCharacter, CyberCrowdBeat } from "@foundation/contracts";
import { readLibraryFigure } from "./character-input.js";
import { readCharacterLook } from "./character-look-input.js";
import { readChoice, readList, readNumber, readRecord, readSpan, readText, readTime } from "./validation-primitives.js";

type Fields = Record<string, unknown>;

const tones = ["cyan", "orange", "green", "red", "white"] as const;
const poses = ["idle", "point", "cheer", "slump", "think", "shrug", "hold-up", "reach", "wave"] as const;
const emotes = ["!", "?", "...", "heart", "sweat", "anger", "idea", "money"] as const;
const moods = ["idle", "cheer", "panic", "sad", "run-left", "run-right"] as const;

/** 角色尺寸只允许半像素整数倍，保证合成后每个美术像素落在整数舞台像素上。 */
const sizes = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] as const;

/**
 * 校验角色表：编号唯一，外观字段齐全。
 *
 * @param value - 未信任的角色数组。
 * @returns 角色表。
 * @throws {Error} 编号重复或外观不合法时抛出。
 */
export function readCast(value: unknown): CyberCharacter[] {
  const ids = new Set<string>();
  return readList(value, "角色表", 0, 100).map((item, index) => {
    const label = `第 ${index + 1} 个角色`;
    const record = readRecord(item, label);
    const id = readText(record.id, `${label}编号`, 40);
    if (ids.has(id)) throw new Error(`${label}编号重复。`);
    ids.add(id);
    return { id, name: readText(record.name, `${label}名字`, 12), look: readCharacterLook(record.look, `${label}外观`),
      ...(record.figure == null ? {} : { figure: readLibraryFigure(record.figure, `${label}库外观`) }) };
  });
}

/**
 * 校验角色表演节拍。
 *
 * @param record - 节拍字段。
 * @param durationMs - 单期总时长。
 * @param label - 出错时的节拍名。
 * @returns 除编号与类型外的字段。
 * @throws {Error} 站位、尺寸或动作不合法时抛出。
 */
export function readActorBeat(record: Fields, durationMs: number, label: string): Omit<CyberActorBeat, "id" | "kind"> {
  const span = readSpan(record, durationMs, label);
  const actions = readList(record.actions ?? [], `${label}动作`, 0, 500)
    .map((item, index) => readAction(readRecord(item, `${label}第 ${index + 1} 个动作`), span, `${label}第 ${index + 1} 个动作`))
    .sort((left, right) => left.atMs - right.atMs);
  return { ...span, characterId: readText(record.characterId, `${label}角色`, 40), x: readNumber(record.x, -40, 520, `${label}横坐标`),
    ground: readNumber(record.ground, 60, 270, `${label}地面高度`), size: readSize(record.size ?? 1.5, `${label}尺寸`),
    facing: readChoice(record.facing ?? "right", ["left", "right"] as const, `${label}朝向`),
    enter: readChoice(record.enter ?? "none", ["none", "pop", "walk-left", "walk-right"] as const, `${label}进场`),
    exit: readChoice(record.exit ?? "none", ["none", "fade", "walk-left", "walk-right"] as const, `${label}退场`), actions };
}

/**
 * 校验人群节拍。
 *
 * @param record - 节拍字段。
 * @param durationMs - 单期总时长。
 * @param label - 出错时的节拍名。
 * @returns 除编号与类型外的字段。
 * @throws {Error} 范围、人数或情绪不合法时抛出。
 */
export function readCrowdBeat(record: Fields, durationMs: number, label: string): Omit<CyberCrowdBeat, "id" | "kind"> {
  const span = readSpan(record, durationMs, label);
  const x0 = readNumber(record.x0, -40, 520, `${label}左边界`);
  const x1 = readNumber(record.x1, x0 + 20, 520, `${label}右边界`);
  const list = readList(record.moods ?? [{ atMs: span.startMs, mood: "idle" }], `${label}情绪`, 1, 200).map((item, index) => {
    const fields = readRecord(item, `${label}第 ${index + 1} 个情绪`);
    return { atMs: readTime(fields.atMs, durationMs, `${label}情绪时间`), mood: readChoice(fields.mood, moods, `${label}情绪`) };
  }).sort((left, right) => left.atMs - right.atMs);
  return { ...span, x0, x1, ground: readNumber(record.ground, 60, 270, `${label}地面高度`),
    rows: Math.round(readNumber(record.rows ?? 2, 1, 3, `${label}排数`)), count: Math.round(readNumber(record.count, 3, 60, `${label}人数`)),
    tone: readChoice(record.tone ?? "cyan", tones, `${label}颜色`), moods: list };
}

/**
 * 确认角色节拍引用的角色与道具都存在。
 *
 * @param beats - 节拍。
 * @param cast - 角色表。
 * @param propIds - 道具编号。
 * @returns 全部存在时正常结束。
 * @throws {Error} 引用不存在时抛出。
 */
export function requireCastReferences(beats: readonly CyberBeat[], cast: readonly CyberCharacter[], propIds: ReadonlySet<string>): void {
  const ids = new Set(cast.map((item) => item.id));
  for (const beat of beats) {
    if (beat.kind !== "actor") continue;
    if (!ids.has(beat.characterId)) throw new Error(`节拍 ${beat.id} 引用了不存在的角色 ${beat.characterId}。`);
    for (const action of beat.actions) {
      if (action.kind === "give" && !ids.has(action.to)) throw new Error(`节拍 ${beat.id} 把道具交给了不存在的角色 ${action.to}。`);
      const prop = action.kind === "give" || action.kind === "hold" ? action.propId : null;
      if (prop && !propIds.has(prop)) throw new Error(`节拍 ${beat.id} 引用了不存在的道具 ${prop}。`);
    }
  }
}

/**
 * 校验单个动作，时间必须落在节拍区间内。
 *
 * @param fields - 动作字段。
 * @param span - 节拍区间。
 * @param label - 出错时的动作名。
 * @returns 动作。
 * @throws {Error} 类型未知或字段不合法时抛出。
 */
function readAction(fields: Fields, span: { startMs: number; endMs: number }, label: string): CyberActorAction {
  const atMs = Math.round(readNumber(fields.atMs, span.startMs, span.endMs, `${label}时间`));
  switch (fields.kind) {
    case "walk": return { kind: "walk", atMs, toX: readNumber(fields.toX, -40, 520, `${label}目标位置`) };
    case "pose": return { kind: "pose", atMs, pose: readChoice(fields.pose, poses, `${label}姿势`) };
    case "face": return { kind: "face", atMs, facing: readChoice(fields.facing, ["left", "right"] as const, `${label}朝向`) };
    case "emote": return { kind: "emote", atMs, emote: readChoice(fields.emote, emotes, `${label}表情`) };
    case "say": return { kind: "say", atMs, endMs: Math.round(readNumber(fields.endMs, atMs + 1, span.endMs, `${label}结束时间`)),
      text: readText(fields.text, `${label}台词`, 14) };
    case "hold": return { kind: "hold", atMs, propId: fields.propId === null ? null : readText(fields.propId, `${label}道具`, 40),
      effect: readChoice(fields.effect ?? "none", ["none", "pop", "morph"] as const, `${label}效果`) };
    case "throw": return { kind: "throw", atMs, direction: readChoice(fields.direction ?? "right", ["left", "right"] as const, `${label}方向`) };
    case "give": return { kind: "give", atMs, propId: readText(fields.propId, `${label}道具`, 40), to: readText(fields.to, `${label}对象`, 40) };
    case "jump": return { kind: "jump", atMs };
    default: throw new Error(`${label}类型只能是 walk、pose、face、emote、say、hold、give、throw、jump。`);
  }
}

/**
 * 读取角色尺寸。
 *
 * @param value - 未信任的值。
 * @param label - 字段名。
 * @returns 允许的尺寸之一。
 * @throws {Error} 不在允许列表中时抛出。
 */
function readSize(value: unknown, label: string): number {
  if (!sizes.includes(value as never)) throw new Error(`${label}只能是 ${sizes.join("、")}。`);
  return value as number;
}

