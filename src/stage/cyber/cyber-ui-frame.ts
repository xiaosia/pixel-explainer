import type { PixelUiKit } from "@foundation/contracts";
import { cyberText } from "./cyber-text";
import { fillProfile, paintSurface, shapeProfile } from "./cyber-ui-shape";
import { drawDesktopTitle, drawDesktopWindow } from "./cyber-ui-skin-desktop";
import { drawComicTitle, drawComicWindow, drawPaperTitle, drawPaperWindow } from "./cyber-ui-skin-print";

/**
 * 按界面库的边框参数绘制窗口；非像素皮肤交给对应皮肤的画法。像素皮肤的窗口：外形（方块、圆角、切角、双线框、准星框）、外描边与投影、可选外发光、边框色、凸起高光、
 * 按质感绘制的底面与四角装饰。边框完全由代码绘制。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param x - 左边界。
 * @param y - 顶边界。
 * @param width - 宽度。
 * @param height - 高度。
 * @param accent - 边框颜色，缺省用界面库的边框色。
 * @returns 不返回值。
 */
export function drawUiWindow(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, width: number, height: number,
  accent: string = kit.palette.border): void {
  const skin = kit.skin ?? "pixel";
  if (skin !== "pixel") { ({ paper: drawPaperWindow, comic: drawComicWindow, desktop: drawDesktopWindow })[skin](context, kit, x, y, width, height, accent); return; }
  const { palette, frame } = kit;
  const shape = frame.shape ?? "block";
  const edge = frame.border;
  const profile = shapeProfile(shape, width, height);
  if (frame.glow > 0) {
    context.save();
    context.globalAlpha *= frame.glow * 0.5;
    context.fillStyle = accent;
    fillProfile(context, x - 3, y - 3, width + 6, height + 6, profile);
    context.restore();
  }
  if (shape === "bracket") { drawBracketWindow(context, kit, x, y, width, height, accent); return; }
  context.fillStyle = palette.shadow;
  fillProfile(context, x - 1, y - 1, width + 2, height + 2, profile);
  context.fillRect(x + 2 + (profile[0] ?? 0), y + height + 1, width - 2 * (profile[0] ?? 0), 2);
  context.fillStyle = accent;
  fillProfile(context, x, y, width, height, profile);
  if (frame.bevel) {
    const inset = profile[1] ?? 0;
    context.fillStyle = palette.light;
    context.fillRect(x + 1 + inset, y + 1, width - 2 - 2 * inset, 1);
    context.fillRect(x + 1, y + 1 + profile.length, 1, height - 2 - 2 * profile.length);
  }
  paintSurface(context, kit, x + edge + 1, y + edge + 1, width - 2 * edge - 2, height - 2 * edge - 2, profile);
  if (shape === "double" && height >= 28) strokeRect(context, palette.light, x + edge + 3, y + edge + 3, width - 2 * edge - 6, height - 2 * edge - 6);
  if (profile.length === 0) drawCorners(context, kit, x, y, width, height);
}

/**
 * 准星框：半透明底面加一圈暗淡细线，四角各一个边框色的 L 形角标，像抬头显示器。
 *
 * @returns 不返回值。
 */
function drawBracketWindow(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, width: number, height: number, accent: string): void {
  const thick = Math.min(2, kit.frame.border);
  paintSurface(context, { ...kit, frame: { ...kit.frame, surface: kit.frame.surface === "solid" ? "glass" : kit.frame.surface } }, x, y, width, height, []);
  context.save();
  context.globalAlpha *= 0.45;
  strokeRect(context, accent, x, y, width, height);
  context.restore();
  const arm = Math.max(4, Math.min(10, Math.floor(Math.min(width, height) / 4)));
  context.fillStyle = accent;
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + width, y, -1, 1], [x, y + height, 1, -1], [x + width, y + height, -1, -1]] as const) {
    const left = dx > 0 ? cx - 1 : cx - arm + 1;
    const top = dy > 0 ? cy - 1 : cy - thick + 1;
    context.fillRect(left, top, arm, thick);
    context.fillRect(dx > 0 ? cx - 1 : cx - thick + 1, dy > 0 ? cy - 1 : cy - arm + 1, thick, arm);
  }
}

/**
 * 画一像素粗的矩形线框。
 *
 * @returns 不返回值。
 */
function strokeRect(context: CanvasRenderingContext2D, color: string, x: number, y: number, width: number, height: number): void {
  if (width <= 2 || height <= 2) return;
  context.fillStyle = color;
  context.fillRect(x, y, width, 1);
  context.fillRect(x, y + height - 1, width, 1);
  context.fillRect(x, y, 1, height);
  context.fillRect(x + width - 1, y, 1, height);
}

/**
 * 绘制四角装饰：铆钉用强调色小方块，切角用阴影色盖住角落。
 *
 * @returns 不返回值。
 */
function drawCorners(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, width: number, height: number): void {
  const corners: [number, number][] = [[x, y], [x + width - 2, y], [x, y + height - 2], [x + width - 2, y + height - 2]];
  if (kit.frame.corner === "rivet") {
    context.fillStyle = kit.palette.accent;
    for (const [cx, cy] of corners) context.fillRect(cx + (cx === x ? 1 : 0), cy + (cy === y ? 1 : 0), 2, 2);
  } else if (kit.frame.corner === "notch") {
    context.fillStyle = kit.palette.shadow;
    for (const [cx, cy] of corners) context.fillRect(cx, cy, 2, 2);
  }
}

/**
 * 在窗口顶边左侧绘制标题：非像素皮肤交给对应皮肤的画法，像素皮肤按界面库标题样式画标签页、燕尾彩带、嵌在边框上的标题字或胶囊。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param text - 标题文字。
 * @param x - 标题左边界。
 * @param y - 窗口顶边。
 * @param color - 标题主色，缺省用强调色。
 * @returns 标题宽度。
 */
export function drawUiTab(context: CanvasRenderingContext2D, kit: PixelUiKit, text: string, x: number, y: number, color: string = kit.palette.accent): number {
  if (kit.skin === "paper") return drawPaperTitle(context, kit, text, x, y, color);
  if (kit.skin === "comic") return drawComicTitle(context, kit, text, x, y, color);
  if (kit.skin === "desktop") return drawDesktopTitle(context, kit, text, x, y);
  const style = kit.frame.title ?? "tab";
  if (style === "legend") {
    const label = cyberText(text, { font: kit.font, size: 12, color, outline: kit.palette.shadow, outlineWidth: 1 });
    context.fillStyle = kit.palette.fill;
    context.fillRect(x - 2, y - 1, label.width + 4, kit.frame.border + 3);
    context.drawImage(label, x, y - 12);
    return label.width;
  }
  const label = cyberText(text, { font: kit.font, size: 12, color: kit.palette.shadow, outline: null });
  const width = label.width + 12;
  if (style === "chip") {
    context.fillStyle = kit.palette.shadow;
    fillProfile(context, x - 1, y - 10, width + 2, 14, [2, 1]);
    context.fillStyle = color;
    fillProfile(context, x, y - 9, width, 12, [2, 1]);
    context.drawImage(label, x + 6, y - 10);
    return width;
  }
  if (style === "ribbon") drawRibbonTails(context, kit, x, y, width);
  context.fillStyle = kit.palette.shadow;
  context.fillRect(x - 1, y - 12, width + 2, 14);
  context.fillStyle = color;
  context.fillRect(x, y - 11, width, 12);
  if (style === "ribbon") {
    context.fillStyle = kit.palette.light;
    context.fillRect(x, y - 11, width, 1);
  }
  context.drawImage(label, x + 6, y - 12);
  return width;
}

/**
 * 彩带两端的燕尾：比主带低 3 像素、用边框色，中间几行向内缩出 V 形缺口。
 *
 * @returns 不返回值。
 */
function drawRibbonTails(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, width: number): void {
  const notch = [0, 0, 0, 1, 2, 3, 3, 2, 1, 0, 0, 0];
  notch.forEach((cut, row) => {
    const top = y - 8 + row;
    context.fillStyle = kit.palette.shadow;
    context.fillRect(x - 7 + cut, top, 7 - cut, 1);
    context.fillRect(x + width, top, 7 - cut, 1);
    context.fillStyle = kit.palette.border;
    context.fillRect(x - 6 + cut, top, Math.max(0, 6 - cut), 1);
    context.fillRect(x + width, top, Math.max(0, 6 - cut), 1);
  });
}
