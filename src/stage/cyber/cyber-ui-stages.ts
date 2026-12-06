import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { easeOutBack, progress } from "./cyber-motion";
import { drawUiTab, drawUiWindow } from "./cyber-ui-frame";
import { drawUiIcon } from "./cyber-ui-icons";
import { toneColor, uiStyle } from "./cyber-ui-kit";
import type { UiRect } from "./cyber-ui-layout";
import { drawCyberText } from "./cyber-text";

/**
 * 关卡卡：窗口里是大号关卡名，顶边标签写“第几关”（取 text），下方一条强调色线从中间向两侧展开；用于章节开场。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 关卡卡节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawLevelCard(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  drawUiTab(context, kit, beat.text || "第一关", rect.x + 8, rect.y);
  drawCyberText(context, beat.title, rect.x + rect.width / 2, rect.y + 12, { ...uiStyle(kit, 18), weight: 800 }, "center");
  const half = Math.round((rect.width - 40) / 2 * progress(timeMs, beat.startMs + 150, 400));
  context.fillStyle = kit.palette.accent;
  context.fillRect(rect.x + rect.width / 2 - half, rect.y + rect.height - 10, half * 2, 2);
}

/**
 * 升级：一道淡色光柱从下往上升起，“LEVEL UP”弹出并轻轻上浮，下面是说明文字，周围有几粒闪光；用于认知升级。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 升级节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawLevelUp(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const age = timeMs - beat.startMs;
  const centerX = rect.x + rect.width / 2;
  const rise = progress(age, 0, 500);
  context.save();
  context.globalAlpha *= 0.28 * Math.sin(Math.PI * Math.min(1, age / Math.max(1, beat.endMs - beat.startMs)));
  context.fillStyle = toneColor(kit, beat.tone);
  context.fillRect(centerX - 26, rect.y + rect.height - rise * (rect.height + 40), 52, rise * (rect.height + 40));
  context.restore();
  const pop = easeOutBack(progress(age, 100, 350));
  context.save();
  context.translate(centerX, rect.y + 20 - Math.min(10, age / 90));
  context.scale(pop, pop);
  drawCyberText(context, beat.title || "LEVEL UP", 0, -12, { ...uiStyle(kit, 22, kit.palette.accent, "mono"), weight: 800, outlineWidth: 2 }, "center");
  context.restore();
  if (beat.text) drawCyberText(context, beat.text, centerX, rect.y + 36, uiStyle(kit, 13), "center");
  context.fillStyle = kit.palette.light;
  for (let spark = 0; spark < 6; spark += 1) {
    const phase = (age / 600 + spark / 6) % 1;
    context.fillRect(Math.round(centerX - 40 + spark * 16 + (spark % 2) * 4), Math.round(rect.y + 50 - phase * 40), 2, 2);
  }
}

/**
 * 结算界面：顶边标签“结算”，左边是大号评级字母（取 text，如 S / A / B）与三颗星，右边是随台词逐条出现的成绩行。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 结算节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawResult(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, kit.palette.accent);
  drawUiTab(context, kit, beat.title || "结算", rect.x + 8, rect.y);
  const pop = easeOutBack(progress(timeMs, beat.startMs + 150, 350));
  context.save();
  context.translate(rect.x + 36, rect.y + 36);
  context.scale(pop, pop);
  drawCyberText(context, beat.text || "A", 0, -22, { ...uiStyle(kit, 40, kit.palette.accent, "mono"), weight: 800, outlineWidth: 2 }, "center");
  context.restore();
  for (let index = 0; index < 3; index += 1) {
    context.save();
    context.globalAlpha *= index < beat.level ? 1 : 0.3;
    drawUiIcon(context, kit, "star", rect.x + 10 + index * 18, rect.y + 62, 2);
    context.restore();
  }
  beat.items.slice(0, 5).forEach((item, index) => {
    if (timeMs < item.atMs) return;
    context.save();
    context.globalAlpha *= progress(timeMs, item.atMs, 200);
    drawCyberText(context, item.text, rect.x + 82, rect.y + 12 + index * 15, uiStyle(kit, 12), "left");
    context.restore();
  });
}

/**
 * 失败界面：红色边框的横幅，大号“GAME OVER”（取 title）与说明文字，扫描线微微闪动；用于错误做法的后果。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 失败节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawGameOver(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, kit.palette.bad);
  const centerX = rect.x + rect.width / 2;
  drawCyberText(context, beat.title || "GAME OVER", centerX, rect.y + 8, { ...uiStyle(kit, 22, kit.palette.bad, "mono"), weight: 800, outlineWidth: 2 }, "center");
  if (beat.text) drawCyberText(context, beat.text, centerX, rect.y + 36, uiStyle(kit, 12, kit.palette.dim), "center");
  context.save();
  context.globalAlpha *= 0.12 + 0.05 * Math.sin(timeMs / 120);
  context.fillStyle = kit.palette.bad;
  for (let y = rect.y + 3; y < rect.y + rect.height - 3; y += 4) context.fillRect(rect.x + 3, y, rect.width - 6, 1);
  context.restore();
}
