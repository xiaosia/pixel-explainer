import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { drawUiTab, drawUiWindow } from "./cyber-ui-frame";
import { drawUiIcon } from "./cyber-ui-icons";
import { toneColor, uiStyle } from "./cyber-ui-kit";
import type { UiRect } from "./cyber-ui-layout";
import { drawSkillItems, drawStars } from "./cyber-ui-skill";
import { drawCyberText } from "./cyber-text";

/**
 * 横幅版技能卡：横向窗口，左侧图标框，右侧技能名与星级，要点排在下方，比竖卡更扁、更适合放在画面上沿或两侧。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 技能卡节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawSkillBanner(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const color = toneColor(kit, beat.tone);
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, color);
  drawUiTab(context, kit, beat.text || "技能", rect.x + 8, rect.y, color);
  drawUiWindow(context, kit, rect.x + 8, rect.y + 8, 30, 30, kit.palette.dim);
  drawUiIcon(context, kit, beat.icon || "star", rect.x + 15, rect.y + 15, 2);
  drawCyberText(context, beat.title, rect.x + 46, rect.y + 8, uiStyle(kit, 14, kit.palette.accent), "left");
  drawStars(context, kit, beat.level, rect.x + 70, rect.y + 27, timeMs - beat.startMs);
  context.fillStyle = kit.palette.inner;
  context.fillRect(rect.x + 8, rect.y + 41, rect.width - 16, 1);
  drawSkillItems(context, kit, beat, rect.x + 10, rect.y + 44, 12, timeMs);
}

/**
 * 清单版技能卡：没有大图标，标题行是小图标、技能名与右侧星级，下面直接列要点，窗口高度随要点数变化，最省地方。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 技能卡节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawSkillList(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const color = toneColor(kit, beat.tone);
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, color);
  drawUiTab(context, kit, beat.text || "技能", rect.x + 8, rect.y, color);
  drawUiIcon(context, kit, beat.icon || "star", rect.x + 9, rect.y + 9, 1);
  drawCyberText(context, beat.title, rect.x + 21, rect.y + 5, uiStyle(kit, 13, kit.palette.accent), "left");
  drawStars(context, kit, beat.level, rect.x + rect.width - 30, rect.y + 9, timeMs - beat.startMs);
  drawSkillItems(context, kit, beat, rect.x + 10, rect.y + 23, 11, timeMs);
}
