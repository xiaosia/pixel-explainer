import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { drawUiTab, drawUiWindow } from "./cyber-ui-frame";
import { drawUiIcon } from "./cyber-ui-icons";
import { toneColor, uiStyle, uiVariant } from "./cyber-ui-kit";
import { drawCinemaDialog, drawSpeechDialog } from "./cyber-ui-talk-styles";
import type { UiRect } from "./cyber-ui-layout";
import { easeInOut, progress } from "./cyber-motion";
import { drawCyberText, wrapText } from "./cyber-text";

/** 对话框文字逐字打出的间隔（毫秒）与开始前的停顿。 */
const typeMs = 35;
const typeDelayMs = 200;

/**
 * 对话框：说话人标签、可选头像框、打字机文字；文字打完后右下角的小三角闪烁。
 * 头像框用图标（icon 字段），没有图标时文字占满整行。界面库选了气泡或电影字幕版式时交给对应画法。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 对话框节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawDialog(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const variant = uiVariant(kit, "dialog");
  if (variant === "speech") { drawSpeechDialog(context, kit, beat, rect, timeMs); return; }
  if (variant === "cinema") { drawCinemaDialog(context, kit, beat, rect, timeMs); return; }
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, toneColor(kit, beat.tone));
  if (beat.title) drawUiTab(context, kit, beat.title, rect.x + 8, rect.y, toneColor(kit, beat.tone));
  const portrait = Boolean(beat.icon);
  if (portrait) {
    drawUiWindow(context, kit, rect.x + 8, rect.y + 8, 38, 40, kit.palette.dim);
    drawUiIcon(context, kit, beat.icon, rect.x + 19, rect.y + 20, 2);
  }
  const finished = drawTypedText(context, kit, beat, timeMs, rect.x + 10 + (portrait ? 44 : 0), rect.y + 12, portrait ? 16 : 20);
  if (finished) drawNextMark(context, kit, rect.x + rect.width - 16, rect.y + rect.height - 12, timeMs);
}

/**
 * 打字机文字：最多两行，按时间逐字打出。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 对话框节拍。
 * @param timeMs - 全片时间。
 * @param x - 文字左边界。
 * @param y - 第一行顶边。
 * @param perLine - 每行字数。
 * @returns 文字是否已全部打完。
 */
export function drawTypedText(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, timeMs: number, x: number, y: number, perLine: number): boolean {
  const shown = Math.max(0, Math.floor((timeMs - beat.startMs - typeDelayMs) / typeMs));
  let remaining = shown;
  wrapText(beat.text, perLine).slice(0, 2).forEach((line, index) => {
    const characters = [...line];
    const part = characters.slice(0, Math.max(0, remaining)).join("");
    remaining -= characters.length;
    if (part) drawCyberText(context, part, x, y + index * 17, uiStyle(kit, 14), "left");
  });
  return remaining >= 0 && shown >= [...beat.text].length;
}

/**
 * 文字打完后闪烁的向下小三角，左上角在 (x, y)。
 *
 * @returns 不返回值。
 */
export function drawNextMark(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, timeMs: number): void {
  if (Math.floor(timeMs / 350) % 2 !== 0) return;
  context.fillStyle = kit.palette.accent;
  context.fillRect(x, y, 6, 2);
  context.fillRect(x + 1, y + 2, 4, 2);
  context.fillRect(x + 2, y + 4, 2, 2);
}

/**
 * 选择框：顶部是问题，下面是 2 到 4 个选项；选项随各自时间依次出现，光标在点击前 500 毫秒开始移向选中项，
 * 点击时选中项闪一下并高亮，其余选项变暗。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 选择框节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @param label - 窗口顶边的标签文字，确认弹窗写“确认”。
 * @param accent - 窗口边框与标签的颜色，确认弹窗用负面色。
 * @returns 不返回值。
 */
export function drawChoice(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number, label = "选择", accent: string = kit.palette.border): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, accent);
  drawUiTab(context, kit, label, rect.x + 8, rect.y, accent === kit.palette.border ? kit.palette.accent : accent);
  drawCyberText(context, beat.title, rect.x + 12, rect.y + 7, uiStyle(kit, 14), "left");
  const choice = beat.choice!;
  const clicked = timeMs >= choice.atMs;
  const travel = easeInOut(progress(timeMs, choice.atMs - 500, 450));
  const cursorRow = Math.round(travel * choice.pick * 100) / 100;
  beat.items.forEach((item, index) => {
    if (timeMs < item.atMs) return;
    const y = rect.y + 28 + index * 18;
    const picked = clicked && index === choice.pick;
    if (picked) {
      context.fillStyle = kit.palette.accent;
      context.fillRect(rect.x + 8, y - 1, rect.width - 16, 16);
    } else if (!clicked && Math.abs(cursorRow - index) < 0.5 && timeMs >= choice.atMs - 500) {
      context.fillStyle = kit.palette.inner;
      context.fillRect(rect.x + 8, y - 1, rect.width - 16, 16);
    }
    const color = picked ? kit.palette.shadow : clicked ? kit.palette.dim : kit.palette.text;
    drawCyberText(context, item.text, rect.x + 28, y, { ...uiStyle(kit, 13, color), outline: picked ? null : kit.palette.shadow }, "left");
  });
  const cursorY = rect.y + 28 + (clicked ? choice.pick : cursorRow) * 18 + 3;
  if (timeMs < choice.atMs - 600) return;
  context.fillStyle = clicked ? kit.palette.shadow : kit.palette.accent;
  context.fillRect(rect.x + 14, cursorY, 3, 8);
  context.fillRect(rect.x + 17, cursorY + 2, 2, 4);
  if (clicked && timeMs - choice.atMs < 160) {
    context.fillStyle = kit.palette.light;
    context.fillRect(rect.x + 8, rect.y + 28 + choice.pick * 18 - 1, rect.width - 16, 2);
  }
}
