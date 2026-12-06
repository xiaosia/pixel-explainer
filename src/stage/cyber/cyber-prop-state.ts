import type { CyberBeat, CyberStateFx } from "@foundation/contracts";
import { progress } from "./cyber-motion";

type PropBeat = Extract<CyberBeat, { kind: "prop" }>;

/** 各种状态过渡的时长（毫秒）。 */
export const stateFxMs: Record<CyberStateFx, number> = { crossfade: 300, flash: 400, break: 450, glow: 350 };

/** 某一时刻道具的状态：当前与上一个状态编号（缺省为道具本身的图片）、过渡进度与过渡方式。 */
export interface StateFrame {
  current: string | undefined;
  previous: string | undefined;
  t: number;
  fx: CyberStateFx;
}

/**
 * 求道具节拍在某一时刻所处的状态与过渡进度；节拍没有状态切换时返回 null，按普通道具绘制。
 *
 * @param beat - 道具节拍。
 * @param timeMs - 全片时间。
 * @returns 状态帧，没有状态切换时为 null。
 */
export function stateFrame(beat: PropBeat, timeMs: number): StateFrame | null {
  const changes = beat.stateChanges;
  if (!changes?.length) return null;
  let index = -1;
  for (let at = 0; at < changes.length; at += 1) if (changes[at]!.atMs <= timeMs) index = at;
  if (index < 0) return { current: undefined, previous: undefined, t: 1, fx: "crossfade" };
  const change = changes[index]!;
  return { current: change.stateId, previous: index > 0 ? changes[index - 1]!.stateId : undefined,
    t: progress(timeMs, change.atMs, stateFxMs[change.fx]), fx: change.fx };
}
