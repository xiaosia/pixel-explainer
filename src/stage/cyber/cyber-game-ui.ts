import { easeOutBack, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { cyberText, drawCyberText } from "./cyber-text";

/** 游戏窗口配色：不透明深底、凸起的边框高光与阴影、金色铆钉。 */
export const gameColors = {
  fill: "#0d1428", inner: "#18233f", border: "#3d5a8a", light: "#9ff6f2", shadow: "#05070f",
  rivet: "#ffd28a", gold: "#ffc94d", dim: "#5d6f93", locked: "#33415f",
} as const;

/**
 * 绘制游戏窗口：一像素黑描边、两像素凸起边框（左上亮、右下暗）、不透明深色底与四角铆钉。
 *
 * @param context - 屏幕坐标上下文。
 * @param x - 左边界。
 * @param y - 顶边界。
 * @param width - 宽度。
 * @param height - 高度。
 * @param accent - 边框颜色，缺省为钢蓝。
 * @returns 不返回值。
 */
export function drawGameWindow(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number,
  accent: string = gameColors.border): void {
  context.fillStyle = gameColors.shadow;
  context.fillRect(x - 1, y - 1, width + 2, height + 2);
  context.fillRect(x + 2, y + height + 1, width, 2);
  context.fillStyle = accent;
  context.fillRect(x, y, width, height);
  context.fillStyle = gameColors.light;
  context.fillRect(x + 1, y + 1, width - 2, 1);
  context.fillRect(x + 1, y + 1, 1, height - 2);
  context.fillStyle = gameColors.fill;
  context.fillRect(x + 3, y + 3, width - 6, height - 6);
  context.fillStyle = gameColors.inner;
  context.fillRect(x + 3, y + 3, width - 6, 1);
  context.fillStyle = gameColors.rivet;
  for (const [rx, ry] of [[x + 1, y + 1], [x + width - 3, y + 1], [x + 1, y + height - 3], [x + width - 3, y + height - 3]]) context.fillRect(rx!, ry!, 2, 2);
}

/**
 * 在窗口顶边左侧绘制标签页：彩色底、深色字，可带一个图标字符。
 *
 * @param context - 屏幕坐标上下文。
 * @param text - 标签文字。
 * @param x - 标签左边界。
 * @param y - 窗口顶边。
 * @param color - 标签底色。
 * @returns 标签宽度。
 */
export function drawWindowTab(context: CanvasRenderingContext2D, text: string, x: number, y: number, color: string = gameColors.gold): number {
  const label = cyberText(text, { font: "sans", size: 12, color: gameColors.shadow, outline: null });
  const width = label.width + 12;
  context.fillStyle = gameColors.shadow;
  context.fillRect(x - 1, y - 12, width + 2, 14);
  context.fillStyle = color;
  context.fillRect(x, y - 11, width, 12);
  context.fillStyle = "#fff4cf";
  context.fillRect(x, y - 11, width, 1);
  context.drawImage(label, x + 6, y - 12);
  return width;
}

/**
 * 绘制经验条：深色槽、金色填充与分格刻度。
 *
 * @param context - 屏幕坐标上下文。
 * @param x - 左边界。
 * @param y - 顶边界。
 * @param width - 宽度。
 * @param ratio - 填充比例 0–1。
 * @returns 不返回值。
 */
export function drawExpBar(context: CanvasRenderingContext2D, x: number, y: number, width: number, ratio: number): void {
  context.fillStyle = gameColors.shadow;
  context.fillRect(x, y, width, 6);
  context.fillStyle = gameColors.locked;
  context.fillRect(x + 1, y + 1, width - 2, 4);
  const filled = Math.round((width - 2) * Math.max(0, Math.min(1, ratio)));
  context.fillStyle = gameColors.gold;
  context.fillRect(x + 1, y + 1, filled, 4);
  context.fillStyle = "#fff4cf";
  context.fillRect(x + 1, y + 1, filled, 1);
  context.fillStyle = gameColors.shadow;
  for (let tick = x + 1 + Math.round(width / 10); tick < x + width - 1; tick += Math.round(width / 10)) context.fillRect(tick, y + 1, 1, 4);
}

/**
 * 上浮的奖励文字（如 +EXP），出现后向上飘 14 像素，700ms 后消失。
 *
 * @param context - 屏幕坐标上下文。
 * @param text - 文字。
 * @param x - 起点横坐标。
 * @param y - 起点纵坐标。
 * @param ageMs - 已出现时长。
 * @returns 不返回值。
 */
export function drawFloatingReward(context: CanvasRenderingContext2D, text: string, x: number, y: number, ageMs: number): void {
  if (ageMs < 0 || ageMs > 700) return;
  const rise = Math.round(14 * Math.min(1, ageMs / 500));
  drawCyberText(context, text, x, y - rise, { font: "mono", size: 12, color: gameColors.gold, outline: gameColors.shadow }, "left");
}

/**
 * 横贯窗口的完成横幅：金色缎带从中间展开，文字砸入。
 *
 * @param context - 屏幕坐标上下文。
 * @param headline - 英文大字。
 * @param text - 中文小字。
 * @param centerX - 横幅中心横坐标。
 * @param centerY - 横幅中心纵坐标。
 * @param width - 横幅最大宽度。
 * @param ageMs - 已出现时长。
 * @returns 不返回值。
 */
export function drawClearBanner(context: CanvasRenderingContext2D, headline: string, text: string, centerX: number, centerY: number,
  width: number, ageMs: number): void {
  if (ageMs < 0) return;
  const open = Math.round(width / 2 * easeOutBack(progress(ageMs, 0, 220)));
  context.fillStyle = gameColors.shadow;
  context.fillRect(centerX - open - 1, centerY - 15, open * 2 + 2, 30);
  context.fillStyle = gameColors.gold;
  context.fillRect(centerX - open, centerY - 14, open * 2, 28);
  context.fillStyle = "#fff4cf";
  context.fillRect(centerX - open, centerY - 14, open * 2, 2);
  if (ageMs < 160) return;
  const scale = 1.8 - 0.8 * easeOutBack(progress(ageMs, 160, 200));
  const sprite = cyberText(`${headline}  ${text}`, { font: "sans", size: 16, color: gameColors.shadow, outline: null });
  context.drawImage(sprite, Math.round(centerX - sprite.width * scale / 2), Math.round(centerY - sprite.height * scale / 2), sprite.width * scale, sprite.height * scale);
}

/** 游戏窗口内常用的文字样式。 */
export const gameText = {
  title: { font: "sans", size: 15, color: cyberColors.white, outline: gameColors.shadow },
  body: { font: "sans", size: 14, color: cyberColors.white, outline: gameColors.shadow },
  dim: { font: "sans", size: 14, color: gameColors.dim, outline: null },
  mono: { font: "mono", size: 12, color: gameColors.light, outline: gameColors.shadow },
} as const;
