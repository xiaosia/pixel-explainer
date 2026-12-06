import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { easeInOut, progress } from "./cyber-motion";
import { drawCyberText, wrapText } from "./cyber-text";
import { drawUiWindow } from "./cyber-ui-frame";
import { uiStyle } from "./cyber-ui-kit";
import type { UiRect } from "./cyber-ui-layout";
import { rowValue } from "./cyber-ui-rows";

/** 电影遮幅每条黑边的高度。 */
const barHeight = 18;

/**
 * 存档点：软盘图标加一行字；前 700 毫秒显示“存档中”与填充的细条，随后换成 text 写的结果并打勾。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 存档节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawSave(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  const saving = progress(timeMs, beat.startMs, 700);
  const x = rect.x + 8;
  const y = rect.y + 7;
  context.fillStyle = kit.palette.shadow;
  context.fillRect(x - 1, y - 1, 16, 16);
  context.fillStyle = saving < 1 ? kit.palette.dim : kit.palette.accent;
  context.fillRect(x, y, 14, 14);
  context.fillStyle = kit.palette.light;
  context.fillRect(x + 3, y, 8, 5);
  context.fillRect(x + 3, y + 8, 8, 6);
  context.fillStyle = kit.palette.shadow;
  context.fillRect(x + 8, y + 1, 2, 3);
  drawCyberText(context, saving < 1 ? "存档中…" : beat.text || "已保存", x + 22, rect.y + 7, uiStyle(kit, 12, saving < 1 ? kit.palette.dim : kit.palette.good), "left");
  if (saving < 1) {
    context.fillStyle = kit.palette.accent;
    context.fillRect(rect.x + 6, rect.y + rect.height - 5, Math.round((rect.width - 12) * saving), 2);
  } else {
    context.fillStyle = kit.palette.good;
    const tx = rect.x + rect.width - 16;
    context.fillRect(tx, rect.y + 13, 2, 2); context.fillRect(tx + 2, rect.y + 15, 2, 2); context.fillRect(tx + 4, rect.y + 13, 2, 2);
    context.fillRect(tx + 6, rect.y + 11, 2, 2); context.fillRect(tx + 8, rect.y + 9, 2, 2);
  }
}

/**
 * 加载条：左边四个方块轮流亮起，中间是进度条；有数值时进度取第一项（0–100），没有就按显示时间走满。
 *
 * @returns 不返回值。
 */
export function drawLoading(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  const given = rowValue(beat, 0, timeMs);
  const ratio = given ? Math.max(0, Math.min(1, given.value / 100)) : easeInOut(progress(timeMs, beat.startMs + 200, beat.endMs - beat.startMs - 600));
  const spin = Math.floor(timeMs / 140) % 4;
  for (let cell = 0; cell < 4; cell += 1) {
    context.fillStyle = cell === spin ? kit.palette.accent : kit.palette.dim;
    context.fillRect(rect.x + 9 + (cell % 2) * 7, rect.y + 8 + Math.floor(cell / 2) * 7, 5, 5);
  }
  drawCyberText(context, beat.title || "加载中", rect.x + 30, rect.y + 6, uiStyle(kit, 12), "left");
  drawCyberText(context, `${Math.round(ratio * 100)}%`, rect.x + rect.width - 8, rect.y + 6, uiStyle(kit, 12, kit.palette.light, "mono"), "right");
  context.fillStyle = kit.palette.shadow;
  context.fillRect(rect.x + 8, rect.y + rect.height - 12, rect.width - 16, 6);
  context.fillStyle = kit.palette.inner;
  context.fillRect(rect.x + 9, rect.y + rect.height - 11, rect.width - 18, 4);
  context.fillStyle = kit.palette.accent;
  context.fillRect(rect.x + 9, rect.y + rect.height - 11, Math.round((rect.width - 18) * ratio), 4);
}

/**
 * 警告框：红色边框红黄交替闪烁，出现的前 400 毫秒带一点左右抖动；左边是三角惊叹号，title 缺省为“警告”，text 写警告内容。
 *
 * @returns 不返回值。
 */
export function drawWarning(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const sinceStart = timeMs - beat.startMs;
  const shake = sinceStart < 400 ? Math.round(Math.sin(sinceStart / 28) * 3 * (1 - sinceStart / 400)) : 0;
  const flash = Math.floor(timeMs / 220) % 2 === 0;
  context.save();
  context.translate(shake, 0);
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, flash ? kit.palette.bad : kit.palette.accent);
  const cx = rect.x + 26;
  const top = rect.y + 14;
  context.fillStyle = flash ? kit.palette.bad : kit.palette.accent;
  for (let row = 0; row < 18; row += 1) context.fillRect(Math.round(cx - 1 - row / 2), top + row, Math.round(2 + row), 1);
  context.fillStyle = kit.palette.shadow;
  context.fillRect(cx - 1, top + 6, 2, 7);
  context.fillRect(cx - 1, top + 14, 2, 2);
  drawCyberText(context, beat.title || "警告", rect.x + 50, rect.y + 7, uiStyle(kit, 14, kit.palette.bad), "left");
  wrapText(beat.text, 14).slice(0, 2).forEach((line, index) => drawCyberText(context, line, rect.x + 50, rect.y + 24 + index * 13, uiStyle(kit, 12), "left"));
  context.restore();
}

/**
 * 电影遮幅：上下各一条黑边平滑收入，title 写在上边条里；整屏组件，不参与布局，也不会挡住其他组件。
 *
 * @returns 不返回值。
 */
export function drawLetterbox(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, _rect: UiRect, timeMs: number): void {
  const inward = easeInOut(progress(timeMs, beat.startMs, 400)) * (1 - easeInOut(progress(timeMs, beat.endMs - 400, 400)));
  const height = Math.round(barHeight * inward);
  context.fillStyle = "#04050a";
  context.fillRect(0, 0, 480, height);
  context.fillRect(0, 270 - height, 480, height);
  if (beat.title && inward > 0.95) drawCyberText(context, beat.title, 10, 3, uiStyle(kit, 11, kit.palette.accent, "mono"), "left");
}

/**
 * 暂停：整屏压暗，中间两道竖条加 PAUSED 字样，副标题闪烁；title 缺省为 PAUSED，text 写副标题。
 *
 * @returns 不返回值。
 */
export function drawPause(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, _rect: UiRect, timeMs: number): void {
  context.fillStyle = kit.palette.shadow;
  context.save();
  context.globalAlpha *= 0.55;
  context.fillRect(0, 0, 480, 270);
  context.restore();
  context.fillStyle = kit.palette.light;
  context.fillRect(224, 88, 10, 30);
  context.fillRect(246, 88, 10, 30);
  drawCyberText(context, beat.title || "PAUSED", 240, 124, { ...uiStyle(kit, 20, kit.palette.text, "mono"), weight: 800, outlineWidth: 2 }, "center");
  if (beat.text && Math.floor(timeMs / 500) % 2 === 0) drawCyberText(context, beat.text, 240, 152, uiStyle(kit, 12, kit.palette.dim), "center");
}
