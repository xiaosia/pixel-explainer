import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { drawUiTab, drawUiWindow } from "./cyber-ui-frame";
import { drawUiIcon } from "./cyber-ui-icons";
import { toneColor, uiStyle } from "./cyber-ui-kit";
import type { UiRect } from "./cyber-ui-layout";
import { drawNextMark, drawTypedText } from "./cyber-ui-talk";
import { drawCyberText } from "./cyber-text";

/** 气泡尾巴每行的宽度：从窗口底边往下逐行收窄。 */
const tailRows = [8, 7, 5, 4, 2, 1];

/**
 * 气泡版对话框：窗口左下伸出一条像素尾巴指向说话的角色，说话人写在标签上，图标缩小放在标签后面，文字占满整行。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 对话框节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawSpeechDialog(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const color = toneColor(kit, beat.tone);
  const tailX = rect.x + 26;
  const bottom = rect.y + rect.height;
  tailRows.forEach((width, row) => {
    context.fillStyle = kit.palette.shadow;
    context.fillRect(tailX - 1, bottom - 2 + row, width + 2, 1);
  });
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, color);
  tailRows.forEach((width, row) => {
    context.fillStyle = color;
    context.fillRect(tailX, bottom - 3 + row, width, 1);
    if (width > 3) { context.fillStyle = kit.palette.fill; context.fillRect(tailX + 2, bottom - 4 + row, width - 4, 1); }
  });
  let textLeft = rect.x + 12;
  if (beat.title) {
    const tab = drawUiTab(context, kit, beat.title, rect.x + 10, rect.y, color);
    if (beat.icon) drawUiIcon(context, kit, beat.icon, rect.x + 14 + tab, rect.y - 10, 1);
  } else if (beat.icon) {
    drawUiIcon(context, kit, beat.icon, rect.x + 10, rect.y + 10, 2);
    textLeft += 22;
  }
  const finished = drawTypedText(context, kit, beat, timeMs, textLeft, rect.y + 10, beat.icon && !beat.title ? 18 : 20);
  if (finished) drawNextMark(context, kit, rect.x + rect.width - 16, rect.y + rect.height - 12, timeMs);
}

/**
 * 电影字幕版对话框：不画窗口，只有一条半透明暗带，左侧一道强调色竖条，说话人用强调色写在上方，台词逐字打出。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 对话框节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawCinemaDialog(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const color = toneColor(kit, beat.tone);
  context.save();
  context.globalAlpha *= 0.72;
  context.fillStyle = kit.palette.shadow;
  context.fillRect(rect.x, rect.y, rect.width, rect.height);
  context.globalAlpha *= 0.6;
  context.fillStyle = color;
  context.fillRect(rect.x, rect.y, rect.width, 1);
  context.fillRect(rect.x, rect.y + rect.height - 1, rect.width, 1);
  context.restore();
  context.fillStyle = color;
  context.fillRect(rect.x + 6, rect.y + 6, 2, rect.height - 12);
  let left = rect.x + 14;
  if (beat.icon) { drawUiIcon(context, kit, beat.icon, left, rect.y + 5, 1); left += 12; }
  if (beat.title) drawCyberText(context, beat.title, left, rect.y + 3, uiStyle(kit, 11, color), "left");
  const top = beat.title || beat.icon ? rect.y + 17 : rect.y + 9;
  const finished = drawTypedText(context, kit, beat, timeMs, rect.x + 14, top, 20);
  if (finished) drawNextMark(context, kit, rect.x + rect.width - 14, rect.y + rect.height - 10, timeMs);
}
