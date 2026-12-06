import type { CyberActorBeat, CyberHoldEffect } from "@foundation/contracts";

/** 道具在两手之间飞行与被抛出画面的时长。 */
export const giveMs = 520;
export const throwMs = 750;

/** 手里的道具：编号、拿到的时间与拿到时的效果。 */
export interface HeldProp {
  propId: string;
  sinceMs: number;
  effect: CyberHoldEffect;
}

/** 一次抛出：道具、抛出时间与方向。 */
export interface ThrownProp {
  propId: string;
  atMs: number;
  direction: 1 | -1;
}

interface HoldEvent { atMs: number; propId: string | null; effect: CyberHoldEffect }

/**
 * 某一时刻手里的道具：自己的 hold、give、throw，以及别人递来且已到手的道具，取最近一次。
 *
 * @param beat - 角色节拍。
 * @param timeMs - 全片时间。
 * @param actors - 全片角色节拍。
 * @returns 手里的道具，空手时为 null。
 */
export function heldPropAt(beat: CyberActorBeat, timeMs: number, actors: readonly CyberActorBeat[]): HeldProp | null {
  const last = events(beat, actors).filter((event) => event.atMs <= timeMs).at(-1);
  return last?.propId ? { propId: last.propId, sinceMs: last.atMs, effect: last.effect } : null;
}

/**
 * 本节拍中被抛出的道具：抛出前一刻手里拿着的那个。
 *
 * @param beat - 角色节拍。
 * @param actors - 全片角色节拍。
 * @returns 抛出列表。
 */
export function thrownProps(beat: CyberActorBeat, actors: readonly CyberActorBeat[]): ThrownProp[] {
  return beat.actions.flatMap((action): ThrownProp[] => {
    if (action.kind !== "throw") return [];
    const held = heldPropAt(beat, action.atMs - 1, actors);
    return held ? [{ propId: held.propId, atMs: action.atMs, direction: action.direction === "left" ? -1 : 1 }] : [];
  });
}

/**
 * 按时间排序的持有事件。
 *
 * @returns 事件列表。
 */
function events(beat: CyberActorBeat, actors: readonly CyberActorBeat[]): HoldEvent[] {
  const list: HoldEvent[] = [];
  for (const action of beat.actions) {
    if (action.kind === "hold") list.push({ atMs: action.atMs, propId: action.propId, effect: action.effect });
    if (action.kind === "give" || action.kind === "throw") list.push({ atMs: action.atMs, propId: null, effect: "none" });
  }
  for (const other of actors) {
    if (other === beat) continue;
    for (const action of other.actions) {
      if (action.kind === "give" && action.to === beat.characterId) list.push({ atMs: action.atMs + giveMs, propId: action.propId, effect: "none" });
    }
  }
  return list.sort((left, right) => left.atMs - right.atMs);
}
