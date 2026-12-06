import type { CyberBeat } from "@foundation/contracts";
import { coinFallMs } from "@foundation/pixel-explainer";
import { drawScaled, easeOutBack, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { coinSprite, drawSparks } from "./cyber-props";
import { cyberText } from "./cyber-text";

type CoinDrop = Extract<CyberBeat, { kind: "coin-drop" }>;
type CoinSplit = Extract<CyberBeat, { kind: "coin-split" }>;

/** 硬币在世界坐标中的落点。 */
const center = { x: 240, y: 125 } as const;
const labelStyle = { font: "mono", size: 16, outline: cyberColors.ink, outlineWidth: 2 } as const;

/**
 * 硬币从画面上方加速落下，在 coinFallMs 处触地并衰减弹跳，触地时爆出火花。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 硬币落地节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawCoinDropWorld(context: CanvasRenderingContext2D, beat: CoinDrop, timeMs: number): void {
  const elapsed = timeMs - beat.atMs;
  const startY = -40;
  const bounce = elapsed - coinFallMs;
  const y = bounce < 0 ? startY + (center.y - startY) * (elapsed / coinFallMs) ** 2
    : center.y - 18 * Math.abs(Math.sin(Math.PI * bounce / 180)) * Math.exp(-bounce / 150);
  const spin = Math.max(0.25, Math.abs(Math.cos(timeMs / 90)));
  const coin = coinSprite();
  const scale = 3;
  context.drawImage(coin, center.x - coin.width * scale * spin / 2, y - coin.height * scale / 2,
    coin.width * scale * spin, coin.height * scale);
  drawSparks(context, timeMs, beat.atMs + coinFallMs, center.x, center.y + 25, beat.atMs);
}

/**
 * 硬币触地后弹出数值标签。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 硬币落地节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawCoinDropScreen(context: CanvasRenderingContext2D, beat: CoinDrop, timeMs: number): void {
  const pop = easeOutBack(progress(timeMs, beat.atMs + coinFallMs + 100, 220));
  drawScaled(context, cyberText(beat.label, { ...labelStyle, color: cyberColors.gold }), 240, 172, pop);
}

/**
 * 硬币逐代裂变：每代数量翻倍、尺寸缩小，新出现的硬币带弹出动画和火花。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 裂变节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawCoinSplitWorld(context: CanvasRenderingContext2D, beat: CoinSplit, timeMs: number): void {
  const generation = currentGeneration(beat, timeMs);
  const count = 2 ** generation;
  const scale = generation <= 1 ? 3 : generation <= 3 ? 2 : 1;
  const columns = Math.ceil(Math.sqrt(count * 2));
  const rows = Math.ceil(count / columns);
  const spacing = 18 * scale + 4;
  const pop = easeOutBack(progress(timeMs, beat.startMs + generation * beat.stepMs, 200));
  const coin = coinSprite();
  for (let index = 0; index < count; index += 1) {
    const isNew = index >= count / 2 || generation === 0;
    const x = center.x + (index % columns - (columns - 1) / 2) * spacing;
    const y = center.y + (Math.floor(index / columns) - (rows - 1) / 2) * spacing;
    drawScaled(context, coin, x, y, scale * (isNew ? pop : 1));
  }
  drawSparks(context, timeMs, beat.startMs + generation * beat.stepMs, center.x, center.y, beat.startMs + generation);
}

/**
 * 裂变计数标签，支持 {step} 与 {count} 占位符。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 裂变节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawCoinSplitScreen(context: CanvasRenderingContext2D, beat: CoinSplit, timeMs: number): void {
  const generation = currentGeneration(beat, timeMs);
  const pop = easeOutBack(progress(timeMs, beat.startMs + generation * beat.stepMs, 200));
  const text = beat.label.replaceAll("{step}", String(generation + 1)).replaceAll("{count}", String(2 ** generation));
  drawScaled(context, cyberText(text, { ...labelStyle, color: cyberColors.cyan }), 240, 48, 0.6 + 0.4 * pop);
}

/**
 * 当前裂变代数。
 *
 * @param beat - 裂变节拍。
 * @param timeMs - 全片时间。
 * @returns 0 起的代数，不超过最后一代。
 */
function currentGeneration(beat: CoinSplit, timeMs: number): number {
  return Math.max(0, Math.min(beat.generations - 1, Math.floor((timeMs - beat.startMs) / beat.stepMs)));
}
