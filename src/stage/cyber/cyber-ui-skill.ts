import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { drawUiTab, drawUiWindow } from "./cyber-ui-frame";
import { drawUiIcon } from "./cyber-ui-icons";
import { toneColor, uiStyle, uiVariant } from "./cyber-ui-kit";
import { drawSkillBanner, drawSkillList } from "./cyber-ui-skill-styles";
import type { UiRect } from "./cyber-ui-layout";
import { easeOutBack, progress } from "./cyber-motion";
import { drawCyberText, wrapText } from "./cyber-text";

/**
 * 画一排星星，已点亮的用强调色，其余用暗色；点亮的星星依次弹出。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param level - 星级 0–3。
 * @param centerX - 一排星星的中心横坐标。
 * @param y - 顶边。
 * @param ageMs - 组件已出现的时长。
 * @returns 不返回值。
 */
export function drawStars(context: CanvasRenderingContext2D, kit: PixelUiKit, level: number, centerX: number, y: number, ageMs: number): void {
  for (let index = 0; index < 3; index += 1) {
    const lit = index < level;
    const pop = lit ? easeOutBack(progress(ageMs, 300 + index * 140, 220)) : 1;
    context.save();
    context.globalAlpha *= lit ? 1 : 0.35;
    context.translate(centerX + (index - 1) * 16 + 4, y + 4);
    context.scale(pop, pop);
    drawUiIcon(context, kit, "star", -4, -4, 1);
    context.restore();
  }
}

/**
 * 技能卡：顶部“技能”标签、图标框、技能名、说明与星级；items 是随台词逐条出现的要点，最多 4 条。
 * 用于方法步骤（技能一 / 二 / 三），内容可以在显示期间按句更新。界面库选了横幅或清单版式时交给对应画法。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 技能卡节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawSkillCard(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const variant = uiVariant(kit, "skill-card");
  if (variant === "banner") { drawSkillBanner(context, kit, beat, rect, timeMs); return; }
  if (variant === "list") { drawSkillList(context, kit, beat, rect, timeMs); return; }
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, toneColor(kit, beat.tone));
  drawUiTab(context, kit, beat.text || "技能", rect.x + 8, rect.y, toneColor(kit, beat.tone));
  const centerX = rect.x + rect.width / 2;
  drawUiWindow(context, kit, centerX - 14, rect.y + 8, 28, 28, kit.palette.dim);
  drawUiIcon(context, kit, beat.icon || "star", centerX - 8, rect.y + 14, 2);
  drawCyberText(context, beat.title, centerX, rect.y + 41, uiStyle(kit, 14, kit.palette.accent), "center");
  drawStars(context, kit, beat.level, centerX, rect.y + 59, timeMs - beat.startMs);
  drawSkillItems(context, kit, beat, rect.x + 12, rect.y + 76, 9, timeMs);
}

/**
 * 技能要点：最多 3 条，每条到时间淡入，前面一个正面色小方块，每条只显示一行。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 技能卡节拍。
 * @param x - 方块左边界。
 * @param y - 第一条文字顶边。
 * @param perLine - 每条最多字数。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawSkillItems(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, x: number, y: number, perLine: number, timeMs: number): void {
  beat.items.slice(0, 3).forEach((item, index) => {
    if (timeMs < item.atMs) return;
    context.save();
    context.globalAlpha *= progress(timeMs, item.atMs, 200);
    context.fillStyle = kit.palette.good;
    context.fillRect(x, y + index * 13 + 7, 3, 3);
    drawCyberText(context, wrapText(item.text, perLine)[0] ?? "", x + 8, y + index * 13, uiStyle(kit, 11, kit.palette.text), "left");
    context.restore();
  });
}
