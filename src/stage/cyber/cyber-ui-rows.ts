import type { CyberUiBeat } from "@foundation/contracts";
import { easeInOut, progress } from "./cyber-motion";
import { formatUiNumber } from "./cyber-ui-kit";

/** 多行组件里数值滚动的时长。 */
const rollMs = 700;

/**
 * 多行组件（对战、天平、属性面板、排行榜）里第 index 行的数值：values[index] 从 from（缺省 0）平滑滚动到 to，开始前停在 from。
 *
 * @param beat - 界面组件节拍。
 * @param index - 行序号，与 items 一一对应。
 * @param timeMs - 全片时间。
 * @returns 当前数值与带前后缀的文字；该行没有数值时为 null。
 */
export function rowValue(beat: CyberUiBeat, index: number, timeMs: number): { value: number; text: string } | null {
  const item = beat.values[index];
  if (!item) return null;
  const from = item.from ?? 0;
  const value = from + (item.to - from) * easeInOut(progress(timeMs, item.atMs, rollMs));
  return { value, text: `${item.prefix}${formatUiNumber(value, item.decimals)}${item.suffix}` };
}

/**
 * 某一项出现后的弹入进度，0 表示尚未出现。
 *
 * @param atMs - 该项出现的时间。
 * @param timeMs - 全片时间。
 * @returns 0 到 1 的进度。
 */
export function appear(atMs: number, timeMs: number): number {
  return timeMs < atMs ? 0 : progress(timeMs, atMs, 240);
}
