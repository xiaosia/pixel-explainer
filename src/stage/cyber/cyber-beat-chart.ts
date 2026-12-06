import type { CyberBeat, CyberChartStamp } from "@foundation/contracts";
import { chartItemStart } from "@foundation/pixel-explainer";
import { drawScaled, easeOutBack, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { drawSparks } from "./cyber-props";
import { cyberText, drawCyberText } from "./cyber-text";
import { drawGameWindow, drawWindowTab } from "./cyber-game-ui";

type GrowthChart = Extract<CyberBeat, { kind: "growth-chart" }>;

const baseY = 202;
const plotLeft = 52;
const plotWidth = 390;
const maxHeight = 140;

/**
 * 增长图在世界坐标中的布局：每项的横坐标与柱宽。
 *
 * @param count - 数值个数。
 * @returns 槽宽与柱宽。
 */
function layout(count: number): { slot: number; bar: number } {
  const slot = Math.floor(plotWidth / count);
  return { slot, bar: Math.max(3, slot - 4) };
}

/**
 * 绘制全息增长图：逐个出现的柱子、扫描线、冲高火花与印章。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 增长图节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawChartWorld(context: CanvasRenderingContext2D, beat: GrowthChart, timeMs: number): void {
  drawGameWindow(context, 36, 40, 412, 178);
  drawWindowTab(context, "▲ 数据", 46, 40, cyberColors.cyan);
  context.fillStyle = "#1f2a4d";
  context.fillRect(plotLeft - 4, baseY + 1, plotWidth + 6, 1);
  const { slot, bar } = layout(beat.values.length);
  const max = Math.max(...beat.values);
  beat.values.forEach((value, index) => {
    const start = chartItemStart(beat, index);
    if (timeMs < start) return;
    const surging = index >= beat.surgeFrom;
    const grow = surging ? easeOutBack(progress(timeMs, start, 300)) : progress(timeMs, start, 140);
    const height = Math.max(1, Math.round(value / max * maxHeight * grow));
    const x = plotLeft + index * slot;
    context.fillStyle = index === beat.highlight?.index ? cyberColors.orange : surging ? cyberColors.green : "#1a8f96";
    context.fillRect(x, baseY - height, bar, height);
    if (surging) {
      context.fillStyle = "#9cffb0";
      context.fillRect(x, baseY - height, bar, 2);
      drawSparks(context, timeMs, start + 120, x + bar / 2, baseY - height, beat.startMs + index);
    }
    if (timeMs < start + 90) { context.fillStyle = "#ffffff"; context.fillRect(x + 1, baseY - height - 5, Math.max(2, bar - 2), 3); }
  });
  drawScanLine(context, beat, timeMs, slot, bar);
  for (const [stamp, color] of [[beat.highlight, cyberColors.orange], [beat.finalStamp, cyberColors.green]] as const) {
    if (stamp && timeMs >= stamp.atMs) drawStamp(context, beat, stamp, color, timeMs, slot, bar, max);
  }
}

/**
 * 屏幕左上角的计数器：当前序号与数值，冲高阶段变为绿色。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 增长图节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawChartScreen(context: CanvasRenderingContext2D, beat: GrowthChart, timeMs: number): void {
  const shown = beat.values.filter((_, index) => timeMs >= chartItemStart(beat, index)).length;
  if (!shown) return;
  const value = beat.values[shown - 1]!;
  const digits = Number.isInteger(value) ? 0 : 2;
  const text = `${beat.counterPrefix}${value.toLocaleString("zh-CN", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
  context.fillStyle = cyberColors.ink;
  context.fillRect(20, 26, 236, 22);
  context.fillStyle = cyberColors.cyan;
  context.fillRect(20, 26, 3, 22);
  drawCyberText(context, `${beat.counterLabel} ${String(shown).padStart(2, "0")}`, 30, 28, { font: "mono", size: 16, color: cyberColors.ice, outline: null });
  drawCyberText(context, text, 250, 28, { font: "mono", size: 16, color: shown > beat.surgeFrom ? cyberColors.green : cyberColors.gold, outline: null }, "right");
}

/**
 * 逐个出现阶段的扫描线与序号标签，让“看不见的增长”也有动作。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 增长图节拍。
 * @param timeMs - 全片时间。
 * @param slot - 槽宽。
 * @param bar - 柱宽。
 * @returns 不返回值。
 */
function drawScanLine(context: CanvasRenderingContext2D, beat: GrowthChart, timeMs: number, slot: number, bar: number): void {
  const index = Math.floor((timeMs - beat.startMs - 100) / beat.revealStepMs);
  if (beat.surgeFrom === 0 || index < 0 || index > beat.surgeFrom + 1) return;
  const current = Math.min(beat.surgeFrom - 1, index);
  const x = plotLeft + current * slot + Math.floor(bar / 2);
  context.fillStyle = cyberColors.cyan;
  for (let y = baseY - 34; y < baseY; y += 3) context.fillRect(x, y, 1, 2);
  context.fillRect(x - 1, baseY - 2, 3, 3);
  drawCyberText(context, `${beat.counterLabel.slice(0, 1)}${current + 1}`, x, baseY - 50,
    { font: "mono", size: 12, color: cyberColors.ice, outline: cyberColors.ink }, "center");
}

/**
 * 印章：从 2.4 倍砸到原尺寸，落在对应柱子上方。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 增长图节拍。
 * @param stamp - 印章数据。
 * @param color - 印章颜色。
 * @param timeMs - 全片时间。
 * @param slot - 槽宽。
 * @param bar - 柱宽。
 * @param max - 最大数值。
 * @returns 不返回值。
 */
function drawStamp(context: CanvasRenderingContext2D, beat: GrowthChart, stamp: CyberChartStamp, color: string,
  timeMs: number, slot: number, bar: number, max: number): void {
  const height = Math.max(1, Math.round(beat.values[stamp.index]! / max * maxHeight));
  const x = plotLeft + stamp.index * slot + bar / 2;
  const y = Math.max(54, baseY - height - 22);
  const scale = 2.4 - 1.4 * easeOutBack(progress(timeMs, stamp.atMs, 200));
  drawScaled(context, cyberText(stamp.text, { font: "mono", size: 24, color, outline: cyberColors.ink, outlineWidth: 2 }),
    Math.min(x, 420), y, scale);
}
