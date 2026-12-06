import type { CyberActorAction, CyberActorBeat, CyberActorPose, CyberEmote } from "@foundation/contracts";
import type { RigArms, RigFrame } from "./cyber-actor-rig";
import { easeOutBack, progress } from "./cyber-motion";
import { heldPropAt, type HeldProp } from "./cyber-actor-props";
import { hash } from "./cyber-palette";

/** 步行速度（逻辑像素每秒）与一步的时长。 */
export const walkSpeed = 70;
const stepMs = 110;
const emoteMs = 1_400;
const jumpMs = 420;
const offLeft = -30;
const offRight = 510;

/** 某一时刻的角色状态。 */
export interface ActorState {
  x: number;
  lift: number;
  facing: 1 | -1;
  frame: RigFrame;
  scale: number;
  alpha: number;
  held: HeldProp | null;
  emote: { emote: CyberEmote; ageMs: number } | null;
  say: { text: string; ageMs: number } | null;
}

interface Segment { t0: number; t1: number; x0: number; x1: number }

/**
 * 计算角色在某一时刻的状态：位置由进场、步行动作与退场串成的路段决定，姿势、表情、手持道具由动作序列决定；
 * 空闲时呼吸起伏，超过 1.5 秒没有动作会周期性回头张望。
 *
 * @param beat - 角色节拍。
 * @param timeMs - 全片时间。
 * @param actors - 全片角色节拍，用于找出别人递来的道具。
 * @param calm - 有卡片揭示时为 true，空闲角色停止呼吸起伏与张望，把注意力让给卡片。
 * @returns 状态。
 */
export function actorState(beat: CyberActorBeat, timeMs: number, actors: readonly CyberActorBeat[], calm = false): ActorState {
  const segments = route(beat);
  const seed = hash(beat.id.length * 31 + beat.startMs, 7);
  const moving = segments.find((segment) => timeMs >= segment.t0 && timeMs < segment.t1);
  const done = segments.filter((segment) => timeMs >= segment.t1).at(-1);
  const x = moving ? moving.x0 + (moving.x1 - moving.x0) * (timeMs - moving.t0) / (moving.t1 - moving.t0) : done?.x1 ?? segments[0]?.x0 ?? beat.x;
  const lastMove = moving ?? done;
  let facing: 1 | -1 = beat.facing === "left" ? -1 : 1;
  if (lastMove && lastMove.x1 !== lastMove.x0) facing = lastMove.x1 > lastMove.x0 ? 1 : -1;
  const turned = beat.actions.filter((action) => action.kind === "face" && action.atMs <= timeMs && (!lastMove || action.atMs >= lastMove.t1)).at(-1);
  if (turned?.kind === "face" && !moving) facing = turned.facing === "left" ? -1 : 1;
  const lastAction = beat.actions.filter((action) => action.atMs <= timeMs).at(-1)?.atMs ?? beat.startMs;
  const resting = !moving && timeMs - Math.max(lastAction, lastMove?.t1 ?? 0) > 1_500;
  const glance = !calm && resting && (timeMs + seed * 4_000) % 4_200 < 700;
  if (glance) facing = facing === 1 ? -1 : 1;
  const pose = latest(beat.actions, "pose", timeMs)?.pose ?? "idle";
  const held = heldPropAt(beat, timeMs, actors);
  const emote = latest(beat.actions, "emote", timeMs);
  const say = beat.actions.find((action): action is Extract<CyberActorAction, { kind: "say" }> => action.kind === "say" && timeMs >= action.atMs && timeMs < action.endMs);
  const jump = latest(beat.actions, "jump", timeMs);
  const jumpAge = jump ? timeMs - jump.atMs : jumpMs;
  const step = moving ? Math.floor((timeMs - moving.t0) / stepMs) % 4 : -1;
  const blink = (timeMs + seed * 3_000) % 3_200 < 110;
  const cycle = Math.floor(timeMs / 220) % 2;
  const arms: RigArms = moving ? (held ? "carry" : (["swingA", "down", "swingB", "down"] as const)[step]!)
    : pose === "idle" ? (held ? "carry" : "down") : pose === "wave" ? (cycle ? "waveA" : "waveB") : poseArms[pose];
  const mood = emote && timeMs - emote.atMs < emoteMs * 2 ? emote.emote : null;
  const frame: RigFrame = {
    legs: moving ? (["stepA", "pass", "stepB", "pass"] as const)[step]! : "stand",
    arms, slump: pose === "slump", bob: moving ? step % 2 : pose === "cheer" ? cycle : calm ? 0 : Math.floor((timeMs + seed * 900) / 900) % 2,
    eyes: blink ? "blink" : pose === "slump" || mood === "sweat" || mood === "..." ? "sad" : mood === "!" ? "shock" : mood === "anger" ? "angry"
      : pose === "cheer" || mood === "heart" || mood === "money" || mood === "idea" ? "happy" : "open",
    mouth: say ? (Math.floor((timeMs - say.atMs) / 130) % 2 ? "open" : "closed") : pose === "cheer" ? "open"
      : pose === "slump" || mood === "sweat" ? "frown" : mood === "heart" || mood === "money" ? "smile" : "closed",
  };
  const enter = beat.enter === "pop" ? easeOutBack(progress(timeMs, beat.startMs, 260)) : 1;
  const alpha = beat.exit === "fade" ? 1 - progress(timeMs, beat.endMs - 300, 300) : 1;
  return { x, lift: jumpAge < jumpMs ? Math.sin(Math.PI * jumpAge / jumpMs) * 12 : 0, facing, frame, scale: enter, alpha, held,
    emote: emote && timeMs - emote.atMs < emoteMs ? { emote: emote.emote, ageMs: timeMs - emote.atMs } : null,
    say: say ? { text: say.text, ageMs: timeMs - say.atMs } : null };
}

/** 姿势到手臂的映射。 */
const poseArms: Record<CyberActorPose, RigArms> = {
  idle: "down", point: "point", cheer: "up", slump: "down", think: "chin", shrug: "shrug", "hold-up": "holdUp", reach: "reach", wave: "waveA",
};

/**
 * 把进场、步行动作与退场串成路段。
 *
 * @param beat - 角色节拍。
 * @returns 按时间排列的路段。
 */
export function route(beat: CyberActorBeat): Segment[] {
  const segments: Segment[] = [];
  let x = beat.x;
  const walk = (t0: number, from: number, to: number) => {
    const t1 = t0 + Math.abs(to - from) / walkSpeed * 1_000;
    segments.push({ t0, t1, x0: from, x1: to });
    x = to;
    return t1;
  };
  if (beat.enter === "walk-left") walk(beat.startMs, offLeft, beat.x);
  if (beat.enter === "walk-right") walk(beat.startMs, offRight, beat.x);
  for (const action of beat.actions) if (action.kind === "walk") walk(Math.max(action.atMs, segments.at(-1)?.t1 ?? 0), x, action.toX);
  if (beat.exit === "walk-left" || beat.exit === "walk-right") {
    const target = beat.exit === "walk-left" ? offLeft : offRight;
    walk(beat.endMs - Math.abs(target - x) / walkSpeed * 1_000, x, target);
  }
  if (!segments.length) segments.push({ t0: beat.startMs, t1: beat.startMs, x0: beat.x, x1: beat.x });
  return segments;
}

/**
 * 不晚于当前时间的最后一个某类动作。
 *
 * @returns 动作或空。
 */
function latest<K extends CyberActorAction["kind"]>(actions: readonly CyberActorAction[], kind: K, timeMs: number) {
  return actions.filter((action): action is Extract<CyberActorAction, { kind: K }> => action.kind === kind && action.atMs <= timeMs).at(-1);
}
