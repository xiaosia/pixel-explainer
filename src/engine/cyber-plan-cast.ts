import type { CyberActorAction, CyberCharacterLook, CyberPlanBeat, CyberPlanCharacter } from "@foundation/contracts";
import type { PlanTiming } from "./cyber-plan-beats.js";

type Fields = Record<string, unknown>;

/** 站位到脚底横坐标。 */
export const planPositions: Record<string, number> = { left: 90, "center-left": 165, center: 240, "center-right": 315, right: 390 };
/** 远近到尺寸与地面高度：近处更大更低；尺寸取整数，保证角色每个细节像素落在整数舞台像素上。中景角色约占画面高度一半，画面以角色表演为主。 */
const distances: Record<string, { size: number; ground: number }> = {
  near: { size: 5, ground: 264 }, mid: { size: 4, ground: 252 }, far: { size: 3, ground: 226 },
};

const defaultLook: CyberCharacterLook = { age: "adult", hair: "short", hairColor: "#3a2a20", skin: "#f1c8a2", outfit: "hoodie",
  outfitColor: "#3b6fd9", accent: "#ffd28a", glasses: false, beard: false };
const choices = {
  age: ["kid", "adult", "old"], hair: ["short", "spiky", "long", "bun", "bald", "cap"], outfit: ["suit", "hoodie", "shirt", "dress"],
  pose: ["idle", "point", "cheer", "slump", "think", "shrug", "hold-up", "reach", "wave"],
  emote: ["!", "?", "...", "heart", "sweat", "anger", "idea", "money"], mood: ["idle", "cheer", "panic", "sad", "run-left", "run-right"],
  enter: ["none", "pop", "walk-left", "walk-right"], exit: ["none", "fade", "walk-left", "walk-right"], tone: ["cyan", "orange", "green", "red", "white"],
} as const;

/**
 * 宽松读取导演方案中的角色表：缺失或不合法的外观字段用默认值补齐。
 *
 * @param value - 未信任的角色数组。
 * @param identifier - 编号规范化函数。
 * @returns 角色表（编号去重）；写了 library 的角色保留角色库编号，编排时换成库里的外观。
 */
export function readPlanCast(value: unknown, identifier: (value: unknown, fallback: string) => string): CyberPlanCharacter[] {
  const seen = new Set<string>();
  return (Array.isArray(value) ? value.slice(0, 100) : []).flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const fields = item as Fields;
    const id = identifier(fields.id, `cast-${index + 1}`);
    if (seen.has(id)) return [];
    seen.add(id);
    const look = (fields.look && typeof fields.look === "object" ? fields.look : fields) as Fields;
    const pick = <T extends string>(raw: unknown, options: readonly T[], fallback: T) => options.includes(raw as T) ? raw as T : fallback;
    const color = (raw: unknown, fallback: string) => typeof raw === "string" && /^#[0-9a-f]{6}$/iu.test(raw) ? raw.toLowerCase() : fallback;
    return [{ id, name: typeof fields.name === "string" && fields.name.trim() ? [...fields.name.trim()].slice(0, 12).join("") : id, look: {
      age: pick(look.age, choices.age, defaultLook.age), hair: pick(look.hair, choices.hair, defaultLook.hair),
      hairColor: color(look.hairColor, defaultLook.hairColor), skin: color(look.skin, defaultLook.skin),
      outfit: pick(look.outfit, choices.outfit, defaultLook.outfit), outfitColor: color(look.outfitColor, defaultLook.outfitColor),
      accent: color(look.accent, defaultLook.accent), glasses: look.glasses === true, beard: look.beard === true },
      ...(typeof fields.library === "string" && fields.library.trim() ? { library: fields.library.trim().slice(0, 80) } : {}) }];
  });
}

/**
 * 把角色节拍从句子锚点换算成毫秒：站位、远近、进退场，以及逐个动作的时间；不认识的动作直接丢弃。
 *
 * @param beat - 方案节拍。
 * @param timing - 时间上下文。
 * @returns 角色节拍字段。
 */
export function convertActor(beat: CyberPlanBeat, timing: PlanTiming): Record<string, unknown> {
  const span = { startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine) };
  const place = distances[String(beat.distance)] ?? distances.mid!;
  const actions = (Array.isArray(beat.actions) ? beat.actions.slice(0, 500) : []).flatMap((item) =>
    item && typeof item === "object" ? convertAction(item as Fields, span, timing) : []);
  return { ...span, characterId: beat.character ?? beat.characterId, x: planPositions[String(beat.position)] ?? 120,
    ground: place.ground, size: place.size, facing: beat.facing === "left" ? "left" : "right",
    enter: pick(beat.enter, choices.enter, "none"), exit: pick(beat.exit, choices.exit, "none"), actions };
}

/**
 * 把人群节拍从句子锚点换算成毫秒。
 *
 * @param beat - 方案节拍。
 * @param timing - 时间上下文。
 * @returns 人群节拍字段。
 */
export function convertCrowd(beat: CyberPlanBeat, timing: PlanTiming): Record<string, unknown> {
  const span = { startMs: timing.start(beat.line), endMs: timing.end(beat.untilLine) };
  const area = beat.span === "left" ? [10, 250] : beat.span === "right" ? [230, 470] : [10, 470];
  const moods = (Array.isArray(beat.moods) ? beat.moods.slice(0, 200) : []).flatMap((item) => {
    const fields = item && typeof item === "object" ? item as Fields : {};
    const mood = pick(fields.mood, choices.mood, "");
    return mood ? [{ atMs: within(lineTime(fields, timing, span.startMs), span), mood }] : [];
  });
  return { ...span, x0: area[0], x1: area[1], ground: 240, rows: beat.size === "small" ? 2 : 3, count: beat.size === "small" ? 14 : 33,
    tone: pick(beat.tone, choices.tone, "cyan"), moods: moods.length ? moods : [{ atMs: span.startMs, mood: "idle" }] };
}

/**
 * 换算单个动作；字段不合法时返回空数组。
 *
 * @returns 0 或 1 个动作。
 */
function convertAction(fields: Fields, span: { startMs: number; endMs: number }, timing: PlanTiming): CyberActorAction[] {
  const atMs = within(lineTime(fields, timing, span.startMs), span);
  const kind = fields.do ?? fields.kind;
  const id = (value: unknown) => typeof value === "string" && value.trim() ? value.trim().toLowerCase() : null;
  switch (kind) {
    case "walk-to": case "walk": return [{ kind: "walk", atMs, toX: planPositions[String(fields.to ?? fields.position)] ?? 240 }];
    case "pose": { const pose = pick(fields.pose, choices.pose, ""); return pose ? [{ kind: "pose", atMs, pose }] : []; }
    case "emote": { const emote = pick(fields.emote, choices.emote, ""); return emote ? [{ kind: "emote", atMs, emote }] : []; }
    case "say": {
      const text = typeof fields.text === "string" ? [...fields.text.trim()].slice(0, 14).join("") : "";
      const line = Number.isFinite(Number(fields.line)) ? Math.round(Number(fields.line)) : null;
      const endMs = Math.min(span.endMs, line === null ? atMs + 1_500 : timing.end(line));
      return text && endMs > atMs ? [{ kind: "say", atMs, endMs, text }] : [];
    }
    case "hold": return [{ kind: "hold", atMs, propId: id(fields.prop ?? fields.propId), effect: pick(fields.effect, ["none", "pop", "morph"] as const, "none") || "none" }];
    case "find": case "show": case "upgrade": case "throw": return expandMacro(String(kind), fields, atMs, span, id(fields.prop ?? fields.propId));
    case "give": { const propId = id(fields.prop ?? fields.propId); const to = id(fields.to);
      return propId && to ? [{ kind: "give", atMs, propId, to }] : []; }
    case "face": return [{ kind: "face", atMs, facing: fields.facing === "left" ? "left" : "right" }];
    case "jump": return [{ kind: "jump", atMs }];
    default: return [];
  }
}

/**
 * 把一个动作词展开成一串基础动作：
 * find 伸手→弹出获得→举起→“!”；show 举起展示；upgrade 举起→变身闪光→灵感→欢呼；throw 举起→抛出画面→放下。
 *
 * @param verb - 动作词。
 * @param fields - 动作字段。
 * @param atMs - 开始时间。
 * @param span - 节拍区间。
 * @param propId - 涉及的道具。
 * @returns 基础动作。
 */
function expandMacro(verb: string, fields: Fields, atMs: number, span: { startMs: number; endMs: number }, propId: string | null): CyberActorAction[] {
  const at = (offset: number) => within(atMs + offset, span);
  if (verb === "find") return propId ? [{ kind: "pose", atMs: at(0), pose: "reach" }, { kind: "hold", atMs: at(250), propId, effect: "pop" },
    { kind: "pose", atMs: at(550), pose: "hold-up" }, { kind: "emote", atMs: at(550), emote: "!" }] : [];
  if (verb === "show") return [...(propId ? [{ kind: "hold", atMs: at(0), propId, effect: "pop" } as const] : []),
    { kind: "pose", atMs: at(0), pose: "hold-up" }, { kind: "emote", atMs: at(300), emote: "!" }];
  if (verb === "upgrade") return propId ? [{ kind: "pose", atMs: at(0), pose: "hold-up" }, { kind: "hold", atMs: at(200), propId, effect: "morph" },
    { kind: "emote", atMs: at(200), emote: "idea" }, { kind: "pose", atMs: at(900), pose: "cheer" }] : [];
  const direction = fields.direction === "left" ? "left" : "right";
  return [{ kind: "pose", atMs: at(0), pose: "hold-up" }, { kind: "throw", atMs: at(250), direction }, { kind: "pose", atMs: at(500), pose: "idle" }];
}

/**
 * 动作发生时间：所在句的开头、中间或结尾。
 *
 * @returns 毫秒。
 */
function lineTime(fields: Fields, timing: PlanTiming, fallback: number): number {
  if (!Number.isFinite(Number(fields.line))) return fallback;
  const line = Math.round(Number(fields.line));
  const start = timing.start(line);
  const end = timing.end(line);
  return fields.at === "end" ? Math.max(start, end - 300) : fields.at === "middle" ? Math.round((start + end) / 2) : start;
}

/** 把时间限制在节拍区间内。 */
function within(value: number, span: { startMs: number; endMs: number }): number {
  return Math.min(span.endMs - 1, Math.max(span.startMs, value));
}

/** 在候选值中选择，否则用默认值。 */
function pick<T extends string>(value: unknown, options: readonly T[], fallback: T | ""): T | "" {
  return options.includes(value as T) ? value as T : fallback;
}
