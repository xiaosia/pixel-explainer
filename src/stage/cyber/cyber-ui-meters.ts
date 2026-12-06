import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { easeOutBack, progress } from "./cyber-motion";
import { drawUiTab, drawUiWindow } from "./cyber-ui-frame";
import { drawUiIcon } from "./cyber-ui-icons";
import { formatUiNumber, toneColor, uiStyle } from "./cyber-ui-kit";
import type { UiRect } from "./cyber-ui-layout";
import { counterValue } from "./cyber-ui-parts";
import { drawCyberText } from "./cyber-text";

/**
 * 画一根分格进度条：深色槽、按比例填充、每 10% 一道刻度，填满时整条亮一下。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param x - 左边界。
 * @param y - 顶边界。
 * @param width - 宽度。
 * @param ratio - 填充比例 0–1。
 * @param color - 填充颜色。
 * @returns 不返回值。
 */
export function drawBar(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, width: number, ratio: number, color: string): void {
  const filled = Math.round((width - 2) * Math.max(0, Math.min(1, ratio)));
  context.fillStyle = kit.palette.shadow;
  context.fillRect(x, y, width, 8);
  context.fillStyle = kit.palette.inner;
  context.fillRect(x + 1, y + 1, width - 2, 6);
  context.fillStyle = color;
  context.fillRect(x + 1, y + 1, filled, 6);
  context.fillStyle = kit.palette.light;
  context.fillRect(x + 1, y + 1, filled, 1);
  context.fillStyle = kit.palette.shadow;
  for (let tick = 1; tick < 10; tick += 1) context.fillRect(x + Math.round(width * tick / 10), y + 1, 1, 6);
}

/**
 * 数值条：血条、信心值、恐慌值这类 0–100 的此消彼长。标签在窗口顶边，数字写在条的右边；数值随台词滚动到目标，
 * 颜色由 tone 决定（绿色为正面、红色为负面、橙色为强调）。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 数值条节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawGauge(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  if (beat.title) drawUiTab(context, kit, beat.title, rect.x + 6, rect.y, toneColor(kit, beat.tone));
  const state = counterValue(beat, timeMs);
  const value = Math.max(0, Math.min(100, state.value));
  if (beat.icon) drawUiIcon(context, kit, beat.icon, rect.x + 6, rect.y + 6, 1);
  const left = rect.x + (beat.icon ? 18 : 8);
  drawBar(context, kit, left, rect.y + 8, rect.width - (left - rect.x) - 38, value / 100, toneColor(kit, beat.tone));
  drawCyberText(context, `${Math.round(value)}${state.suffix || "%"}`, rect.x + rect.width - 7, rect.y + 5, uiStyle(kit, 12, kit.palette.text, "mono"), "right");
}

/**
 * 经验条与等级：左边是“Lv.N”（取 text），右边是经验条，涨满时条会闪一下；用于成长、积累、复利。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 经验条节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawExp(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  if (beat.title) drawUiTab(context, kit, beat.title, rect.x + 6, rect.y);
  const state = counterValue(beat, timeMs);
  const value = Math.max(0, Math.min(100, state.value));
  drawCyberText(context, beat.text || "Lv.1", rect.x + 8, rect.y + 5, uiStyle(kit, 13, kit.palette.accent, "mono"), "left");
  drawBar(context, kit, rect.x + 48, rect.y + 8, rect.width - 56, value / 100, kit.palette.accent);
  if (value >= 100 && Math.floor(timeMs / 150) % 2 === 0) {
    context.fillStyle = kit.palette.light;
    context.fillRect(rect.x + 49, rect.y + 9, rect.width - 58, 2);
  }
}

/**
 * 计时器：时钟图标加数字（前后缀可写“第”“天”“秒”），数字随台词滚动；用于持有天数、倒计时。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 计时器节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawTimer(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  if (beat.title) drawUiTab(context, kit, beat.title, rect.x + 6, rect.y);
  drawUiIcon(context, kit, beat.icon || "clock", rect.x + 7, rect.y + 5, 2);
  const state = counterValue(beat, timeMs);
  drawCyberText(context, `${state.prefix}${formatUiNumber(state.value, state.decimals)}${state.suffix}`, rect.x + rect.width - 8, rect.y + 5,
    uiStyle(kit, 15, kit.palette.light, "mono"), "right");
}

/**
 * 连击数：“COMBO”小标签加大号 ×N，每次数值变化时数字弹大再回落；用于连续犯同样的错或连续做对。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 连击节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawCombo(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const index = beat.values.reduce((last, item, at) => item.atMs <= timeMs ? at : last, -1);
  const current = beat.values[Math.max(0, index)]!;
  const pop = index < 0 ? 1 : 1 + 0.45 * (1 - easeOutBack(progress(timeMs, current.atMs, 260)));
  const centerX = rect.x + rect.width / 2;
  drawCyberText(context, beat.text || "COMBO", centerX, rect.y, uiStyle(kit, 11, toneColor(kit, beat.tone), "mono"), "center");
  context.save();
  context.translate(centerX, rect.y + rect.height - 8);
  context.scale(pop, pop);
  drawCyberText(context, `×${formatUiNumber(current.to, current.decimals)}`, 0, -18, { ...uiStyle(kit, 24, kit.palette.accent, "mono"), weight: 800, outlineWidth: 2 }, "center");
  context.restore();
}
