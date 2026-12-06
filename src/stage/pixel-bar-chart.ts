import type { PixelBarChartData, PixelEpisodePalette } from "@foundation/contracts";
import { easeOutCubic, pixelTransitionMs, progressBetween } from "@foundation/pixel-explainer";
import { shade } from "./pixel-colors";
import { drawPanelFrame, panelBox, panelInk, clipPanel } from "./pixel-panel";
import { drawPixelText, pixelTextSprite } from "./pixel-text";

const growMs = 700;
const staggerMs = 160;
const plotHeight = 104;
const labelStyle = { size: 12, color: "#f4f1e8", outline: panelInk } as const;

/**
 * 绘制数据驱动的柱状图：柱子依次增长，数值同步滚动，底部标注真实数据出处。
 *
 * @param context - 舞台上下文。
 * @param data - 柱状图数据。
 * @param palette - 单期色调。
 * @param elapsedMs - 距组件出现的毫秒数。
 * @param presence - 0 到 1 的组件可见度。
 * @returns 不返回值。
 */
export function drawBarChart(context: CanvasRenderingContext2D, data: PixelBarChartData,
  palette: PixelEpisodePalette, elapsedMs: number, presence: number): void {
  clipPanel(context, presence);
  const origin = drawPanelFrame(context, palette, data.title);
  const unit = pixelTextSprite(data.unit, labelStyle);
  context.drawImage(unit, origin.x + panelBox.width - 26 - unit.width, origin.y - 34);
  const baseY = origin.y + 8 + plotHeight;
  const plotWidth = panelBox.width - 26;
  const slot = Math.floor(plotWidth / data.bars.length);
  const barWidth = Math.min(30, slot - 12);
  const maxValue = Math.max(...data.bars.map((bar) => bar.value)) * 1.12;
  const decimals = Math.min(2, Math.max(...data.bars.map((bar) => decimalPlaces(bar.value))));
  context.fillStyle = shade(palette.panel, 1.4);
  context.fillRect(origin.x, baseY, plotWidth, 1);
  data.bars.forEach((bar, index) => {
    const grow = easeOutCubic(progressBetween(elapsedMs, pixelTransitionMs + index * staggerMs, growMs));
    const height = Math.round(bar.value / maxValue * plotHeight * grow);
    const x = origin.x + index * slot + Math.floor((slot - barWidth) / 2);
    drawBar(context, palette, x, baseY - height, barWidth, height);
    centered(context, bar.label, x + barWidth / 2, baseY + 4);
    if (grow > 0) centered(context, (bar.value * grow).toFixed(decimals), x + barWidth / 2, baseY - height - 16);
  });
  drawPixelText(context, `来源：${data.source}`, origin.x, baseY + 22, { ...labelStyle, color: palette.accent });
  context.restore();
}

/**
 * 绘制单根带高光与阴影的像素柱。
 *
 * @param context - 舞台上下文。
 * @param palette - 单期色调。
 * @param x - 左边界。
 * @param y - 顶边界。
 * @param width - 柱宽。
 * @param height - 柱高，0 时不绘制。
 * @returns 不返回值。
 */
function drawBar(context: CanvasRenderingContext2D, palette: PixelEpisodePalette,
  x: number, y: number, width: number, height: number): void {
  if (height <= 0) return;
  context.fillStyle = panelInk;
  context.fillRect(x - 1, y - 1, width + 2, height + 1);
  context.fillStyle = palette.keyword;
  context.fillRect(x, y, width, height);
  context.fillStyle = shade(palette.keyword, 1.25);
  context.fillRect(x, y, width, 2);
  context.fillStyle = shade(palette.keyword, 0.7);
  context.fillRect(x + width - 3, y + 2, 3, height - 2);
}

/**
 * 以中心点水平居中绘制标签文字。
 *
 * @param context - 舞台上下文。
 * @param text - 标签文本。
 * @param centerX - 中心横坐标。
 * @param y - 顶部纵坐标。
 * @returns 不返回值。
 */
function centered(context: CanvasRenderingContext2D, text: string, centerX: number, y: number): void {
  const sprite = pixelTextSprite(text, labelStyle);
  context.drawImage(sprite, Math.round(centerX - sprite.width / 2), Math.round(y));
}

/**
 * 计算数值的小数位数，使滚动数值与原始数据精度一致。
 *
 * @param value - 有限数值。
 * @returns 小数位数。
 */
function decimalPlaces(value: number): number {
  const text = String(value);
  return text.includes(".") ? text.length - text.indexOf(".") - 1 : 0;
}
