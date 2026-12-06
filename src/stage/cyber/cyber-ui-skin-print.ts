import type { PixelUiKit } from "@foundation/contracts";
import { cyberText } from "./cyber-text";

/** 小于这个宽度的窗口当作内嵌小框（图标框、头像框），只画简化的样子。 */
const smallWidth = 60;

/**
 * 手账纸片窗口：带柔和投影的纸片，横格线、右下折角，右边和下边压一道深色纸边；
 * 组件给了颜色时左边贴一道彩色记号条。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param x - 左边界。
 * @param y - 顶边界。
 * @param width - 宽度。
 * @param height - 高度。
 * @param accent - 组件颜色。
 * @returns 不返回值。
 */
export function drawPaperWindow(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, width: number, height: number, accent: string): void {
  const { palette } = kit;
  const small = width < smallWidth;
  context.save();
  context.globalAlpha *= 0.3;
  context.fillStyle = "#000000";
  context.fillRect(x + 2, y + 3, width, height);
  context.restore();
  context.fillStyle = small ? palette.inner : palette.fill;
  context.fillRect(x, y, width, height);
  if (!small) {
    context.fillStyle = palette.inner;
    for (let line = y + 16; line < y + height - 3; line += 9) context.fillRect(x + 3, line, width - 6, 1);
    context.fillStyle = palette.border;
    for (let row = 0; row < 6; row += 1) context.fillRect(x + width - 6, y + height - 6 + row, row + 1, 1);
    if (accent !== palette.border) {
      context.fillStyle = accent;
      context.fillRect(x, y + 2, 2, height - 4);
    }
  }
  context.fillStyle = palette.border;
  context.fillRect(x, y + height - 1, width, 1);
  context.fillRect(x + width - 1, y, 1, height);
}

/**
 * 手账纸片标题：一段斜贴的半透明和纸胶带，两端是锯齿撕口，墨色字写在胶带上。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param text - 标题文字。
 * @param x - 标题左边界。
 * @param y - 窗口顶边。
 * @param color - 胶带颜色。
 * @returns 标题宽度。
 */
export function drawPaperTitle(context: CanvasRenderingContext2D, kit: PixelUiKit, text: string, x: number, y: number, color: string): number {
  const label = cyberText(text, { font: kit.font, size: 12, color: kit.palette.shadow, outline: null });
  const width = label.width + 14;
  context.save();
  context.translate(x + width / 2, y - 1);
  context.rotate(-0.05);
  context.save();
  context.globalAlpha *= 0.82;
  context.fillStyle = color;
  context.fillRect(-width / 2, -7, width, 13);
  for (let row = 0; row < 13; row += 2) {
    context.fillRect(-width / 2 - 1, -7 + row, 1, 1);
    context.fillRect(width / 2, -7 + row, 1, 1);
  }
  context.restore();
  context.drawImage(label, -width / 2 + 7, -8);
  context.restore();
  return width;
}

/**
 * 美漫分镜窗口：粗黑描边的白格子加实心错位投影，右下角一片由疏到密的网点；内嵌小框只画描边与浅底。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param x - 左边界。
 * @param y - 顶边界。
 * @param width - 宽度。
 * @param height - 高度。
 * @param accent - 组件颜色，用于网点。
 * @returns 不返回值。
 */
export function drawComicWindow(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, width: number, height: number, accent: string): void {
  const { palette } = kit;
  const small = width < smallWidth;
  const drop = small ? 2 : 4;
  context.fillStyle = palette.shadow;
  context.fillRect(x - 2 + drop, y - 2 + drop, width + 4, height + 4);
  context.fillRect(x - 2, y - 2, width + 4, height + 4);
  context.fillStyle = small ? palette.inner : palette.fill;
  context.fillRect(x, y, width, height);
  if (small) return;
  const dots = accent === palette.border || accent === palette.shadow ? palette.light : accent;
  const left = x + Math.round(width * 0.5);
  const top = y + Math.round(height * 0.4);
  context.save();
  context.globalAlpha *= 0.4;
  context.fillStyle = dots;
  for (let dy = top; dy < y + height - 2; dy += 3) {
    for (let dx = left + ((dy - top) / 3 % 2 ? 1 : 0); dx < x + width - 2; dx += 3) {
      const depth = (dx - left) / (x + width - left) + (dy - top) / (y + height - top);
      if (depth < 0.7) continue;
      const size = depth > 1.3 ? 2 : 1;
      context.fillRect(dx, dy, size, size);
    }
  }
  context.restore();
}

/**
 * 美漫分镜标题：向右倾斜的说明框，黑描边加错位投影，粗黑字。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param text - 标题文字。
 * @param x - 标题左边界。
 * @param y - 窗口顶边。
 * @param color - 说明框底色。
 * @returns 标题宽度。
 */
export function drawComicTitle(context: CanvasRenderingContext2D, kit: PixelUiKit, text: string, x: number, y: number, color: string): number {
  const label = cyberText(text, { font: kit.font, size: 12, weight: 800, color: kit.palette.shadow, outline: null });
  const width = label.width + 12;
  const fill = color === kit.palette.shadow || color === kit.palette.border ? kit.palette.accent : color;
  context.save();
  context.translate(x, y - 3);
  context.transform(1, 0, -0.25, 1, 0, 0);
  context.fillStyle = kit.palette.shadow;
  context.fillRect(0, -8, width + 4, 16);
  context.fillRect(-2, -10, width + 4, 16);
  context.fillStyle = fill;
  context.fillRect(0, -8, width, 12);
  context.drawImage(label, 6, -10);
  context.restore();
  return width;
}
