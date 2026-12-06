import type { CyberBeat } from "@foundation/contracts";
import { drawScaled, easeOutBack, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { cyberText } from "./cyber-text";

/** 场景隐喻节拍。 */
export type MetaphorBeat = Extract<CyberBeat, { kind: "metaphor" }>;

/** 给隐喻道具标注文字的回调：逻辑坐标，位置为文字中心，出现时间之前不绘制。 */
export type TagDrawer = (text: string, x: number, y: number, startMs: number, color?: string) => void;

/**
 * 文字标签：粗描边、右下偏移一层深色阴影，弹出出现。
 *
 * @param context - 世界坐标上下文。
 * @param text - 文字。
 * @param x - 文字中心横坐标。
 * @param y - 文字中心纵坐标。
 * @param startMs - 出现时间，未到时不绘制。
 * @param timeMs - 当前时间。
 * @param color - 文字颜色，缺省为白色。
 * @returns 不返回值。
 */
export function drawTag(context: CanvasRenderingContext2D, text: string, x: number, y: number, startMs: number, timeMs: number,
  color: string = cyberColors.white): void {
  const grow = easeOutBack(progress(timeMs, startMs, 260));
  if (grow <= 0) return;
  const shadow = cyberText(text, { font: "sans", size: 15, weight: 700, color: cyberColors.ink, outline: cyberColors.ink, outlineWidth: 2 });
  drawScaled(context, shadow, x + 1, y + 2, grow);
  drawScaled(context, cyberText(text, { font: "sans", size: 15, weight: 700, color, outline: cyberColors.ink, outlineWidth: 2 }), x, y, grow);
}

/**
 * 铭牌：深色底、金色边框与四角红点，上面写白色标题。
 *
 * @param context - 世界坐标上下文。
 * @param title - 标题；空时不画。
 * @param centerX - 铭牌中心横坐标。
 * @param y - 铭牌顶边纵坐标。
 * @returns 不返回值。
 */
export function drawPlaque(context: CanvasRenderingContext2D, title: string, centerX: number, y: number): void {
  if (!title) return;
  const label = cyberText(title, { font: "sans", size: 15, weight: 700, color: cyberColors.white, outline: cyberColors.ink, outlineWidth: 1 });
  const width = label.width + 30;
  const x = Math.round(centerX - width / 2);
  context.fillStyle = cyberColors.gold; context.fillRect(x, y, width, 26);
  context.fillStyle = "#0a0e1c"; context.fillRect(x + 2, y + 2, width - 4, 22);
  context.fillStyle = cyberColors.red;
  for (const [cx, cy] of [[x - 1, y - 1], [x + width - 3, y - 1], [x - 1, y + 23], [x + width - 3, y + 23]] as const) context.fillRect(cx, cy, 4, 4);
  context.drawImage(label, Math.round(centerX - label.width / 2), y + 13 - Math.round(label.height / 2));
}
