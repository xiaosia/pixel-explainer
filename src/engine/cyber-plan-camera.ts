import type { CyberActorBeat, CyberBeat, CyberCameraKey, CyberScene } from "@foundation/contracts";
import { beatStart } from "./cyber-beats-input.js";

/** 屏幕中央的卡片与世界层大件：出现时不切到角色近景。 */
const wideKinds = new Set(["title-card", "quote", "checklist", "compare", "big-number", "terminal", "achievement", "growth-chart", "coin-split", "metaphor"]);
/** 句间停顿的一半：镜头内切点与场景切换点对齐，落在下一句开始前。 */
const cutLeadMs = 90;
/** 镜头内一段的最短时长，短于它的句子并入前一段，避免闪切。 */
const minSegmentMs = 1_600;
/** 两次冲击推近的最小间隔。 */
const punchGapMs = 1_600;

interface Frame { zoom: number; x: number; y: number }
interface Punch { atMs: number; x: number; y: number; zoom: number; shake: number }

/**
 * 把取景限制在背景范围内（背景 504×284，左上角在 -12,-7），避免推拉平移时露出黑边。
 *
 * @param zoom - 缩放。
 * @param x - 取景中心横坐标。
 * @param y - 取景中心纵坐标。
 * @returns 取整后的取景。
 */
function framed(zoom: number, x: number, y: number): Frame {
  const halfWidth = 240 / zoom;
  const halfHeight = 135 / zoom;
  const clamp = (value: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, value)));
  return { zoom: Math.round(zoom * 1_000) / 1_000, x: clamp(x, -12 + halfWidth, 492 - halfWidth), y: clamp(y, -7 + halfHeight, 277 - halfHeight) };
}

/** 插画镜头的缓慢运镜（起止取景）：推近、拉远、左右平移、下摇，按场景序号轮换，相邻插画不重样。 */
const drifts: readonly (readonly [Frame, Frame])[] = [
  [framed(1.02, 240, 135), framed(1.14, 240, 128)],
  [framed(1.12, 214, 135), framed(1.12, 266, 133)],
  [framed(1.16, 240, 130), framed(1.03, 240, 135)],
  [framed(1.12, 266, 133), framed(1.12, 214, 135)],
  [framed(1.12, 240, 122), framed(1.12, 240, 148)],
];

/**
 * 为场景生成镜头：插画镜头缓慢推拉平移；道具特写静止缓推；中景对准焦点角色；远景按句在全景与角色近景之间硬切。
 * 远景与中景在印章、数字落定、硬币落地、获得或升级道具时猛推并轻震。
 *
 * @param scene - 场景。
 * @param beats - 全部节拍。
 * @param actors - 角色节拍。
 * @param starts - 每句口播的开始时间，用于镜头内按句切换。
 * @returns 镜头关键帧。
 */
export function cameraFor(scene: CyberScene, beats: readonly CyberBeat[], actors: readonly CyberActorBeat[], starts: readonly number[]): CyberCameraKey[] {
  if (scene.illustrated) {
    const order = Number(/-(\d+)$/u.exec(scene.id)?.[1] ?? 0);
    const [from, to] = drifts[order % drifts.length]!;
    return [{ atMs: scene.startMs, ...from }, { atMs: scene.endMs, ...to, ease: "linear" }];
  }
  if (scene.shot === "close") return [{ atMs: scene.startMs, zoom: 1, x: 240, y: 135 }, { atMs: scene.endMs, zoom: 1.04, x: 240, y: 135 }];
  const punches = punchesIn(beats, actors, scene);
  const bounds = segments(scene, starts);
  return bounds.flatMap((start, index) => {
    const end = bounds[index + 1] ?? scene.endMs;
    const base = baseFrame(scene, beats, actors, start, end, index);
    const last = framed(base.zoom + 0.04, base.x, base.y);
    const head: CyberCameraKey = index ? { atMs: start, ...base, ease: "cut" } : { atMs: start, ...base };
    return [head, ...segmentPunches(punches, start, end, base, last), { atMs: end - (index < bounds.length - 1 ? 1 : 0), ...last, ease: "linear" as const }];
  });
}

/**
 * 镜头内的分段：每句开始处一个切点，太短的句子并入前一段。
 *
 * @returns 各段开始时间，第一段从场景开始。
 */
function segments(scene: CyberScene, starts: readonly number[]): number[] {
  const result = [scene.startMs];
  for (const start of starts) {
    const cut = start - cutLeadMs;
    if (cut - result.at(-1)! >= minSegmentMs && scene.endMs - cut >= minSegmentMs) result.push(cut);
  }
  return result;
}

/**
 * 一段的基础取景：中景镜头对准焦点角色；远景的奇数段切到这段动作最多、全程在场且不走动的角色近景（有屏幕卡片时保持全景），
 * 偶数段回到全景并左右微移，形成“全景—近景”的剪辑节奏。
 *
 * @returns 取景。
 */
function baseFrame(scene: CyberScene, beats: readonly CyberBeat[], actors: readonly CyberActorBeat[], start: number, end: number, index: number): Frame {
  if (scene.shot === "medium") {
    const actor = actors.find((item) => item.characterId === scene.focus && item.startMs < end && item.endMs > start);
    return framed(1.3, actor ? positionAt(actor, start) : 240, actor ? bodyCenter(actor) : 175);
  }
  const busy = beats.some((beat) => wideKinds.has(beat.kind) && beatStart(beat) < end && beat.endMs > start);
  const actor = index % 2 === 1 && !busy ? performer(actors, start, end) : undefined;
  if (actor) return framed(1.34, positionAt(actor, start), bodyCenter(actor));
  return framed(1.04, 240 + (index % 4 === 2 ? 8 : index % 4 === 0 && index ? -8 : 0), 135);
}

/**
 * 这一段的主演：全程在场、段内不走动、段内动作最多（台词与递交加倍）的角色；没有动作的角色不抢镜。
 *
 * @returns 角色节拍，没有合适的为 undefined。
 */
function performer(actors: readonly CyberActorBeat[], start: number, end: number): CyberActorBeat | undefined {
  let best: CyberActorBeat | undefined;
  let bestScore = 0;
  for (const actor of actors) {
    if (actor.startMs > start + 300 || actor.endMs < end - 300) continue;
    const inside = actor.actions.filter((action) => action.atMs >= start && action.atMs < end);
    if (inside.some((action) => action.kind === "walk")) continue;
    const score = inside.reduce((sum, action) => sum + (action.kind === "say" || action.kind === "give" || action.kind === "hold" ? 2 : 1), 0);
    if (score > bestScore) { best = actor; bestScore = score; }
  }
  return best;
}

/**
 * 角色身体中心的纵坐标：每档尺寸约 33 个舞台像素高，取半身高处，角色越大取景中心越高，头不会被切掉。
 *
 * @param actor - 角色节拍。
 * @returns 取景中心纵坐标。
 */
function bodyCenter(actor: CyberActorBeat): number {
  return Math.round(actor.ground - actor.size * 16.5);
}

/**
 * 角色在某时刻的站位：取此前最后一次走位的终点。
 *
 * @returns 脚底中心横坐标。
 */
function positionAt(actor: CyberActorBeat, timeMs: number): number {
  const walk = actor.actions.filter((action) => action.kind === "walk" && action.atMs <= timeMs).at(-1);
  return walk?.kind === "walk" ? walk.toX : actor.x;
}

/**
 * 场景里值得猛推强调的时刻：印章落下、大数字落定、硬币落地、角色获得或升级道具。
 *
 * @returns 按时间排序的强调点。
 */
function punchesIn(beats: readonly CyberBeat[], actors: readonly CyberActorBeat[], scene: CyberScene): Punch[] {
  const list: Punch[] = beats.flatMap((beat): Punch[] => {
    if (beat.kind === "stamp") return [{ atMs: beat.atMs, x: beat.x, y: beat.y, zoom: 0.14, shake: 2 }];
    if (beat.kind === "big-number") return [{ atMs: beat.startMs + beat.countMs, x: 240, y: 135, zoom: 0.08, shake: 3 }];
    if (beat.kind === "coin-drop") return [{ atMs: beat.atMs + 450, x: 240, y: 170, zoom: 0.06, shake: 2 }];
    return [];
  });
  for (const actor of actors) {
    for (const action of actor.actions) {
      if (action.kind !== "hold" || action.effect === "none") continue;
      list.push({ atMs: action.atMs + 120, x: positionAt(actor, action.atMs), y: bodyCenter(actor) + 6, zoom: 0.18, shake: 2 });
    }
  }
  return list.filter((item) => item.atMs > scene.startMs + 400 && item.atMs < scene.endMs - 900).sort((left, right) => left.atMs - right.atMs);
}

/**
 * 段内的猛推关键帧：推前先停在基础运镜上，猛推并震动，停留后缓回；相邻强调点太近时只取第一个。
 *
 * @returns 关键帧（按时间排序）。
 */
function segmentPunches(punches: readonly Punch[], start: number, end: number, base: Frame, last: Frame): CyberCameraKey[] {
  const along = (timeMs: number): Frame => {
    const p = (timeMs - start) / Math.max(1, end - start);
    return { zoom: base.zoom + (last.zoom - base.zoom) * p, x: base.x + (last.x - base.x) * p, y: base.y + (last.y - base.y) * p };
  };
  const keys: CyberCameraKey[] = [];
  let free = start + 300;
  for (const punch of punches) {
    if (punch.atMs < free || punch.atMs > end - 1_300) continue;
    const before = along(punch.atMs - 120);
    const hit = framed(Math.min(1.45, before.zoom + punch.zoom), before.x + (punch.x - before.x) * 0.5, before.y + (punch.y - before.y) * 0.5);
    const after = along(punch.atMs + 1_200);
    keys.push({ atMs: punch.atMs - 120, ...framed(before.zoom, before.x, before.y) }, { atMs: punch.atMs, ...hit, ease: "punch", shake: punch.shake },
      { atMs: punch.atMs + 700, ...hit }, { atMs: punch.atMs + 1_200, ...framed(after.zoom, after.x, after.y) });
    free = punch.atMs + punchGapMs;
  }
  return keys;
}
