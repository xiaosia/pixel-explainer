import type { CyberActorAction, CyberActorBeat, CyberActorPose, CyberBeat, CyberEmote, CyberScene } from "@foundation/contracts";
import { cameraFor } from "./cyber-plan-camera.js";

/** 自动反应与角色自己动作之间的最小间隔，避免抢戏。 */
const quietMs = 700;
/** 同一角色两次自动反应之间的最小间隔。 */
const reactionGapMs = 1_500;

interface Cue { atMs: number; emote: CyberEmote | null; look: number | null }

/**
 * 自动导演：让在场角色对画面事件做出反应，并为没有镜头的场景生成镜头（见 cyber-plan-camera）。直接修改传入的节拍与场景。
 *
 * @param beats - 已校验的节拍。
 * @param scenes - 已生成的场景。
 * @param starts - 每句口播的开始时间，供镜头按句切换。
 * @returns 不返回值。
 */
export function directEpisode(beats: CyberBeat[], scenes: CyberScene[], starts: readonly number[] = []): void {
  const actors = beats.filter((beat): beat is CyberActorBeat => beat.kind === "actor");
  addReactions(actors, cues(beats));
  for (const scene of scenes) if (!scene.camera.length) scene.camera = cameraFor(scene, beats, actors, starts);
}

/**
 * 画面事件：印章、数字落定、成就、硬币落地、冲高、判定时表情反应；卡片与道具出场时转身指向。
 *
 * @param beats - 全部节拍。
 * @returns 按时间排序的事件。
 */
function cues(beats: readonly CyberBeat[]): Cue[] {
  const list: Cue[] = beats.flatMap((beat): Cue[] => {
    switch (beat.kind) {
      case "stamp": return [{ atMs: beat.atMs, emote: "!", look: beat.x }];
      case "big-number": return [{ atMs: beat.startMs, emote: null, look: 240 }, { atMs: beat.startMs + beat.countMs, emote: beat.to >= beat.from ? "money" : "sweat", look: null }];
      case "achievement": return [{ atMs: beat.atMs, emote: "heart", look: null }];
      case "coin-drop": return [{ atMs: beat.atMs + 450, emote: "money", look: 240 }];
      case "growth-chart": return [{ atMs: beat.startMs, emote: null, look: 240 }, { atMs: beat.surgeStartMs, emote: "!", look: null }];
      case "compare": return beat.verdictAtMs === null ? [] : [{ atMs: beat.verdictAtMs, emote: "idea", look: null }];
      case "prop": return [{ atMs: beat.startMs, emote: null, look: beat.x }];
      case "quote": case "checklist": case "terminal": return [{ atMs: beat.startMs, emote: null, look: 240 }];
      default: return [];
    }
  });
  return list.sort((left, right) => left.atMs - right.atMs);
}

/** 一种反应：相对事件时间的动作序列（不含表情，表情由事件决定）。 */
type Reaction = readonly (readonly [offsetMs: number, action: "jump" | CyberActorPose | "face"])[];

/** 按表情挑选的反应套路；同一角色依次轮换，避免每次都是“跳一下”。 */
const emoteReactions: Record<CyberEmote, readonly Reaction[]> = {
  money: [[[0, "cheer"], [900, "idle"]], [[0, "jump"]], [[0, "hold-up"], [1_000, "idle"]]],
  sweat: [[[0, "slump"], [1_200, "idle"]], [[0, "shrug"], [1_000, "idle"]]],
  "!": [[[0, "jump"]], [[0, "reach"], [800, "idle"]], [[0, "jump"], [0, "cheer"], [700, "idle"]]],
  idea: [[[0, "think"], [600, "point"], [1_400, "idle"]], [[0, "jump"], [0, "point"], [900, "idle"]]],
  heart: [[[0, "cheer"], [900, "idle"]], [[0, "wave"], [1_000, "idle"]], [[0, "jump"]]],
  "?": [[[0, "think"], [1_200, "idle"]], [[0, "shrug"], [1_000, "idle"]]],
  "...": [[[0, "slump"], [1_200, "idle"]]],
  anger: [[[0, "jump"]], [[0, "point"], [900, "idle"]]],
};

/** 看向画面事件时的反应：指向、伸手、托腮思考轮换。 */
const lookReactions: readonly Reaction[] = [[[0, "face"], [0, "point"], [1_200, "idle"]], [[0, "face"], [0, "reach"], [1_000, "idle"]],
  [[0, "face"], [0, "think"], [1_300, "idle"]]];

/**
 * 给空闲的在场角色补反应：有表情的事件按表情轮换跳跃、欢呼、垂头、耸肩等反应；有位置的事件转身后轮换指向、伸手或思考，之后放下手。
 *
 * @param actors - 角色节拍（直接修改其动作）。
 * @param list - 画面事件。
 * @returns 不返回值。
 */
function addReactions(actors: readonly CyberActorBeat[], list: readonly Cue[]): void {
  actors.forEach((actor, actorIndex) => {
    let lastReaction = -Infinity;
    let turn = actorIndex;
    const added: CyberActorAction[] = [];
    for (const cue of list) {
      if (cue.atMs < actor.startMs + 600 || cue.atMs > actor.endMs - 400 || cue.atMs - lastReaction < reactionGapMs) continue;
      if (actor.actions.some((action) => Math.abs(action.atMs - cue.atMs) < quietMs)) continue;
      const pose = actor.actions.filter((action) => action.kind === "pose" && action.atMs <= cue.atMs).at(-1);
      const idle = !pose || (pose.kind === "pose" && pose.pose === "idle");
      let reaction: Reaction;
      if (cue.emote) {
        const options = emoteReactions[cue.emote];
        reaction = idle ? options[turn % options.length]! : [[0, "jump"]];
        added.push({ kind: "emote", atMs: cue.atMs, emote: cue.emote });
      } else if (cue.look !== null && idle && Math.abs(cue.look - actor.x) > 30) {
        reaction = lookReactions[turn % lookReactions.length]!;
      } else continue;
      for (const [offset, step] of reaction) {
        const atMs = Math.min(actor.endMs - 1, cue.atMs + offset);
        if (step === "jump") added.push({ kind: "jump", atMs });
        else if (step === "face") added.push({ kind: "face", atMs, facing: cue.look! > actor.x ? "right" : "left" });
        else added.push({ kind: "pose", atMs, pose: step });
      }
      turn += 1;
      lastReaction = cue.atMs;
    }
    if (added.length) actor.actions = [...actor.actions, ...added].sort((left, right) => left.atMs - right.atMs);
  });
}
