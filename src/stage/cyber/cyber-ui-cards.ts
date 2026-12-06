import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { easeOutBack, progress } from "./cyber-motion";
import { drawUiTab, drawUiWindow } from "./cyber-ui-frame";
import { drawUiIcon } from "./cyber-ui-icons";
import { toneColor, uiStyle } from "./cyber-ui-kit";
import type { UiRect } from "./cyber-ui-layout";
import { drawCyberText, wrapText } from "./cyber-text";

/** 稀有度颜色与名称：白、绿、蓝、紫、橙；是游戏里通用的分级，不随界面库变化。 */
export const rarity = [{ color: "#c8d4e8", name: "普通" }, { color: "#4dffb0", name: "优秀" }, { color: "#3aa0ff", name: "稀有" },
  { color: "#b36bff", name: "史诗" }, { color: "#ffa64d", name: "传说" }] as const;

/**
 * 任务追踪：任务名加若干项待办，每项前有一个方框，到该项的时间打勾并闪一下；全部完成后窗口边框变正面色。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 任务追踪节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawQuest(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const allDone = beat.items.length > 0 && beat.items.every((item) => timeMs >= item.atMs);
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, allDone ? kit.palette.good : kit.palette.border);
  drawUiTab(context, kit, "任务", rect.x + 6, rect.y, allDone ? kit.palette.good : kit.palette.accent);
  drawCyberText(context, beat.title, rect.x + 9, rect.y + 6, uiStyle(kit, 13, kit.palette.accent), "left");
  beat.items.forEach((item, index) => {
    const y = rect.y + 24 + index * 15;
    const done = timeMs >= item.atMs;
    context.fillStyle = kit.palette.shadow;
    context.fillRect(rect.x + 9, y + 1, 10, 10);
    context.fillStyle = done ? kit.palette.good : kit.palette.inner;
    context.fillRect(rect.x + 10, y + 2, 8, 8);
    if (done) {
      context.fillStyle = kit.palette.shadow;
      context.fillRect(rect.x + 12, y + 6, 2, 2);
      context.fillRect(rect.x + 14, y + 4, 2, 2);
      context.fillRect(rect.x + 13, y + 7, 2, 2);
      const flash = 1 - progress(timeMs, item.atMs, 260);
      if (flash > 0) { context.save(); context.globalAlpha *= flash * 0.6; context.fillStyle = kit.palette.light; context.fillRect(rect.x + 8, y, 12, 12); context.restore(); }
    }
    drawCyberText(context, item.text, rect.x + 25, y, uiStyle(kit, 12, done ? kit.palette.dim : kit.palette.text), "left");
  });
}

/**
 * 增益 / 减益：图标框、名称与说明，底部一条随显示时间缩短的剩余时间条；tone 为绿色是增益，红色是减益。
 * 用于一个人身上的心理偏差或有利条件，如“处置效应”。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 增益节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawBuff(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const color = toneColor(kit, beat.tone);
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, color);
  drawUiTab(context, kit, beat.tone === "red" ? "减益" : "增益", rect.x + 6, rect.y, color);
  drawUiWindow(context, kit, rect.x + 6, rect.y + 7, 20, 20, color);
  drawUiIcon(context, kit, beat.icon || (beat.tone === "red" ? "heart" : "shield"), rect.x + 10, rect.y + 11, 1);
  drawCyberText(context, beat.title, rect.x + 31, rect.y + 6, uiStyle(kit, 13), "left");
  if (beat.text) drawCyberText(context, beat.text, rect.x + 31, rect.y + 19, uiStyle(kit, 11, kit.palette.dim), "left");
  const left = 1 - progress(timeMs, beat.startMs, beat.endMs - beat.startMs);
  context.fillStyle = kit.palette.shadow;
  context.fillRect(rect.x + 5, rect.y + rect.height - 6, rect.width - 10, 3);
  context.fillStyle = color;
  context.fillRect(rect.x + 6, rect.y + rect.height - 5, Math.round((rect.width - 12) * left), 1);
}

/**
 * 物品详情卡：图标框、按稀有度（level 0–4）着色的名称与边框、稀有度标签和两行说明；用于介绍一个概念或工具。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 物品详情节拍。
 * @param rect - 组件矩形。
 * @returns 不返回值。
 */
export function drawItemCard(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect): void {
  const grade = rarity[Math.min(rarity.length - 1, Math.max(0, beat.level))]!;
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, grade.color);
  drawUiTab(context, kit, grade.name, rect.x + 6, rect.y, grade.color);
  drawUiWindow(context, kit, rect.x + 8, rect.y + 10, 36, 36, grade.color);
  drawUiIcon(context, kit, beat.icon || "bag", rect.x + 14, rect.y + 16, 3);
  drawCyberText(context, beat.title, rect.x + 52, rect.y + 9, uiStyle(kit, 14, grade.color), "left");
  wrapText(beat.text, 8).slice(0, 3).forEach((line, index) => drawCyberText(context, line, rect.x + 52, rect.y + 27 + index * 13, uiStyle(kit, 11, kit.palette.text), "left"));
}

/**
 * 背包格子：每个物品一个方格，物品按各自的时间依次弹入，格内写物品名第一个字；用于持仓与手里的东西。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 背包节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawInventory(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  drawUiTab(context, kit, beat.title || "背包", rect.x + 6, rect.y);
  const slots = Math.max(5, Math.ceil(beat.items.length / 5) * 5);
  for (let slot = 0; slot < slots; slot += 1) {
    const x = rect.x + 9 + (slot % 5) * 28;
    const y = rect.y + 12 + Math.floor(slot / 5) * 28;
    context.fillStyle = kit.palette.shadow;
    context.fillRect(x, y, 24, 24);
    context.fillStyle = kit.palette.inner;
    context.fillRect(x + 1, y + 1, 22, 22);
    const item = beat.items[slot];
    if (!item || timeMs < item.atMs) continue;
    const pop = easeOutBack(progress(timeMs, item.atMs, 220));
    context.save();
    context.translate(x + 12, y + 12);
    context.scale(pop, pop);
    context.fillStyle = kit.palette.accent;
    context.fillRect(-10, -10, 20, 20);
    drawCyberText(context, [...item.text][0] ?? "", 0, -8, { ...uiStyle(kit, 14, kit.palette.shadow), weight: 800, outline: null }, "center");
    context.restore();
  }
}
