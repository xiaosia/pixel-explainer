import type { PixelUiKit } from "@foundation/contracts";
import { cyberText } from "./cyber-text";

/** 桌面窗口标题栏高度。 */
const barHeight = 12;

/**
 * 标题栏颜色：组件给的颜色太浅（高光色、正文色、弱化色）时改用界面库边框色，保证白字看得清。
 *
 * @returns 标题栏颜色。
 */
function barColor(kit: PixelUiKit, accent: string): string {
  const { palette } = kit;
  return [palette.light, palette.text, palette.dim, palette.inner].includes(accent) ? palette.border : accent;
}

/**
 * 画一圈两层的立体边：外层左上亮、右下暗，内层同理但更柔；sunken 为 true 时明暗反过来，表示凹陷。
 *
 * @returns 不返回值。
 */
function bevel(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, width: number, height: number, sunken: boolean): void {
  const { palette } = kit;
  const [outerLight, outerDark] = sunken ? [palette.dim, palette.light] : [palette.light, palette.shadow];
  context.fillStyle = outerDark;
  context.fillRect(x, y, width, height);
  context.fillStyle = outerLight;
  context.fillRect(x, y, width - 1, height - 1);
  context.fillStyle = sunken ? palette.shadow : palette.dim;
  context.fillRect(x + 1, y + 1, width - 2, height - 2);
  context.fillStyle = sunken ? palette.dim : palette.fill;
  context.fillRect(x + 1, y + 1, width - 3, height - 3);
}

/**
 * 复古桌面窗口：灰色立体边框，顶上一条深色渐变标题栏，右端一个关闭按钮；标题栏画在窗口上沿之外，不占内容区。
 * 内嵌小框（图标框、头像框）画成凹陷的白色输入区。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param x - 内容区左边界。
 * @param y - 内容区顶边界。
 * @param width - 内容区宽度。
 * @param height - 内容区高度。
 * @param accent - 组件颜色，用作标题栏颜色。
 * @returns 不返回值。
 */
export function drawDesktopWindow(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, width: number, height: number, accent: string): void {
  const { palette } = kit;
  if (width < 60) {
    bevel(context, kit, x, y, width, height, true);
    context.fillStyle = palette.inner;
    context.fillRect(x + 2, y + 2, width - 4, height - 4);
    return;
  }
  bevel(context, kit, x - 2, y - barHeight - 3, width + 4, height + barHeight + 5, false);
  context.fillStyle = palette.fill;
  context.fillRect(x, y, width, height);
  const color = barColor(kit, accent);
  for (let band = 0; band < 4; band += 1) {
    context.fillStyle = color;
    context.fillRect(x + Math.round((width * band) / 4), y - barHeight - 1, Math.ceil(width / 4), barHeight);
    context.save();
    context.globalAlpha *= band * 0.12;
    context.fillStyle = palette.light;
    context.fillRect(x + Math.round((width * band) / 4), y - barHeight - 1, Math.ceil(width / 4), barHeight);
    context.restore();
  }
  const bx = x + width - 12;
  const by = y - barHeight + 1;
  bevel(context, kit, bx, by, 10, 8, false);
  context.fillStyle = palette.shadow;
  for (const [dx, dy] of [[3, 2], [6, 2], [4, 3], [5, 3], [4, 4], [5, 4], [3, 5], [6, 5]] as const) context.fillRect(bx + dx, by + dy, 1, 1);
}

/**
 * 复古桌面标题：白色粗字写在标题栏里，左边一个小方块当作程序图标。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param text - 标题文字。
 * @param x - 标题左边界。
 * @param y - 窗口内容区顶边。
 * @returns 标题宽度。
 */
export function drawDesktopTitle(context: CanvasRenderingContext2D, kit: PixelUiKit, text: string, x: number, y: number): number {
  const label = cyberText(text, { font: kit.font, size: 11, weight: 800, color: kit.palette.light, outline: null });
  const left = x - 5;
  context.fillStyle = kit.palette.accent === kit.palette.border ? kit.palette.light : kit.palette.accent;
  context.fillRect(left, y - barHeight + 2, 6, 6);
  context.drawImage(label, left + 9, y - barHeight - 2);
  return label.width + 9;
}
