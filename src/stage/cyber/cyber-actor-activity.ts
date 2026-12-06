import type { CyberActorAction, CyberActorBeat, CyberActorPose, CyberEmote, LibraryAction } from "@foundation/contracts";
import { route, type ActorState } from "./cyber-actor-state";

/** 图片角色当前在做的标准动作，以及从何时开始（用于从第一帧播放）。 */
export interface ActorActivity {
  action: LibraryAction;
  sinceMs: number;
}

/** 表情气泡带出的动作只持续这么久。 */
const emoteActionMs = 1_400;

const poseActions: Record<CyberActorPose, LibraryAction> = {
  idle: "idle", point: "point", cheer: "cheer", slump: "sad", think: "think", shrug: "shrug", "hold-up": "hold-up", reach: "point", wave: "wave",
};

const emoteActions: Partial<Record<CyberEmote, LibraryAction>> = {
  "!": "surprised", "?": "think", "...": "sad", sweat: "sad", anger: "angry", heart: "cheer", money: "cheer", idea: "surprised",
};

/**
 * 由角色节拍与状态推出图片角色该播的动作：走路 > 跳 > 姿势 > 表情 > 说话 > 待机。
 *
 * @param beat - 角色节拍。
 * @param state - 角色状态。
 * @param timeMs - 全片时间。
 * @returns 动作与开始时间。
 */
export function actorActivity(beat: CyberActorBeat, state: ActorState, timeMs: number): ActorActivity {
  if (state.frame.legs !== "stand") {
    const segment = route(beat).find((item) => timeMs >= item.t0 && timeMs < item.t1);
    return { action: "walk", sinceMs: segment?.t0 ?? beat.startMs };
  }
  if (state.lift > 0) return { action: "jump", sinceMs: latest(beat.actions, "jump", timeMs)?.atMs ?? beat.startMs };
  const pose = latest(beat.actions, "pose", timeMs);
  if (pose && pose.pose !== "idle") return { action: poseActions[pose.pose], sinceMs: pose.atMs };
  const emote = latest(beat.actions, "emote", timeMs);
  const fromEmote = emote && timeMs - emote.atMs < emoteActionMs ? emoteActions[emote.emote] : undefined;
  if (emote && fromEmote) return { action: fromEmote, sinceMs: emote.atMs };
  if (state.say) return { action: "talk", sinceMs: timeMs - state.say.ageMs };
  const walked = route(beat).filter((item) => item.t1 <= timeMs && item.t1 > item.t0).at(-1)?.t1;
  return { action: "idle", sinceMs: Math.max(beat.startMs, pose?.atMs ?? 0, walked ?? 0) };
}

/** 不晚于当前时间的最后一个某类动作。 */
function latest<K extends CyberActorAction["kind"]>(actions: readonly CyberActorAction[], kind: K, timeMs: number) {
  let found: Extract<CyberActorAction, { kind: K }> | undefined;
  for (const action of actions) if (action.kind === kind && action.atMs <= timeMs) found = action as Extract<CyberActorAction, { kind: K }>;
  return found;
}
