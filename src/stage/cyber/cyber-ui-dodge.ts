import type { CyberBeat, CyberEpisode, CyberUiBeat } from "@foundation/contracts";
import type { CardRect } from "./cyber-card-layout";
import { easeInOut, progress } from "./cyber-motion";
import { fullScreenComponents, uiPlacements } from "./cyber-ui-layout";

/** 面积达到这个值的界面组件才让道具避让；小提示（获得、计数等）一闪而过，不值得让道具缩来缩去。 */
const bigAreaThreshold = 7000;
const fadeMs = 260;

/**
 * 当前最需要让道具避让的大块界面组件：取在场且面积足够的组件中出现程度最高的一个。
 * 道具与它的标签就不会被「第 N 关」「判定」「选择」这类大卡片盖住。
 *
 * @param episode - 赛博规格，提供界面组件的摆放位置。
 * @param beats - 当前生效的节拍。
 * @param timeMs - 当前时间。
 * @returns 组件矩形与出现程度；没有时返回 null。
 */
export function activeUiBlock(episode: CyberEpisode, beats: readonly CyberBeat[], timeMs: number): { rect: CardRect; weight: number } | null {
  const places = uiPlacements(episode);
  let best: { rect: CardRect; weight: number } | null = null;
  for (const beat of beats) {
    if (beat.kind !== "ui" || fullScreenComponents.has((beat as CyberUiBeat).component)) continue;
    const rect = places.get(beat.id);
    if (!rect || rect.width * rect.height < bigAreaThreshold) continue;
    const weight = easeInOut(Math.min(progress(timeMs, beat.startMs, fadeMs), 1 - progress(timeMs, beat.endMs - fadeMs, fadeMs)));
    if (weight > 0 && (!best || weight > best.weight)) best = { rect: { x: rect.x, y: rect.y - 12, width: rect.width, height: rect.height + 24 }, weight };
  }
  return best;
}
