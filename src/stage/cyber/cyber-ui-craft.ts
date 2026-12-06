import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { easeOutBack, progress } from "./cyber-motion";
import { drawCyberText } from "./cyber-text";
import { rarity } from "./cyber-ui-cards";
import { drawUiTab, drawUiWindow } from "./cyber-ui-frame";
import { drawUiIcon } from "./cyber-ui-icons";
import { uiStyle } from "./cyber-ui-kit";
import type { UiRect } from "./cyber-ui-layout";
import { appear } from "./cyber-ui-rows";

/**
 * 画一个凹槽：深色底加内框，物品放在里面。
 *
 * @returns 不返回值。
 */
function drawSlot(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, size: number, edge: string = kit.palette.shadow): void {
  context.fillStyle = edge;
  context.fillRect(x, y, size, size);
  context.fillStyle = kit.palette.inner;
  context.fillRect(x + 1, y + 1, size - 2, size - 2);
}

/**
 * 合成强化：items 为 2 到 3 个材料，依次放进格子；放齐后材料向中间收拢、闪光，右边的成品格亮出 text 写的成品，level 决定成品的稀有度颜色。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 合成节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawCraft(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const grade = rarity[Math.min(4, Math.max(0, beat.level))]!;
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  drawUiTab(context, kit, beat.title || "合成", rect.x + 6, rect.y);
  const lastAt = beat.items.reduce((latest, item) => Math.max(latest, item.atMs), beat.startMs);
  const doneAt = Math.min(lastAt + 700, beat.endMs - 400);
  const merge = progress(timeMs, doneAt - 300, 300);
  const born = timeMs >= doneAt;
  beat.items.slice(0, 3).forEach((item, index) => {
    const x = rect.x + 12 + index * 30;
    const y = rect.y + 22;
    drawSlot(context, kit, x, y, 26);
    const shown = easeOutBack(appear(item.atMs, timeMs));
    if (shown <= 0) return;
    context.save();
    context.globalAlpha *= 1 - merge;
    context.translate(x + 13 + merge * (rect.x + 82 - x), y + 13);
    context.scale(shown * (1 - merge * 0.4), shown * (1 - merge * 0.4));
    context.fillStyle = kit.palette.accent;
    context.fillRect(-10, -10, 20, 20);
    drawCyberText(context, [...item.text][0] ?? "", 0, -8, { ...uiStyle(kit, 14, kit.palette.shadow), weight: 800, outline: null }, "center");
    context.restore();
  });
  const blink = !born && Math.floor(timeMs / 260) % 2 === 0;
  drawCyberText(context, "→", rect.x + 119, rect.y + 28, uiStyle(kit, 18, blink ? kit.palette.dim : kit.palette.accent, "mono"), "center");
  const slotX = rect.x + 138;
  drawSlot(context, kit, slotX, rect.y + 18, 38, born ? grade.color : kit.palette.shadow);
  if (!born) { drawCyberText(context, "?", slotX + 19, rect.y + 27, uiStyle(kit, 18, kit.palette.dim, "mono"), "center"); return; }
  const pop = easeOutBack(progress(timeMs, doneAt, 320));
  const flash = 1 - progress(timeMs, doneAt, 420);
  context.save();
  context.translate(slotX + 19, rect.y + 37);
  context.scale(pop, pop);
  drawUiIcon(context, kit, beat.icon || "sword", -12, -12, 3);
  context.restore();
  if (flash > 0) { context.save(); context.globalAlpha *= flash * 0.8; context.fillStyle = kit.palette.light; context.fillRect(slotX - 6, rect.y + 12, 50, 50); context.restore(); }
  context.save();
  context.globalAlpha *= Math.min(1, pop);
  drawCyberText(context, [...beat.text].slice(0, 4).join(""), rect.x + 182, rect.y + 22, uiStyle(kit, 13, grade.color), "left");
  drawCyberText(context, [...beat.text].slice(4, 8).join(""), rect.x + 182, rect.y + 37, uiStyle(kit, 13, grade.color), "left");
  context.restore();
}

/**
 * 抽卡：开头约一秒卡面在各稀有度颜色间轮转并抖动，随后闪光亮出结果；text 写结果名，level 为稀有度（0–4），传说级会有放射光芒。
 *
 * @returns 不返回值。
 */
export function drawGacha(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const grade = rarity[Math.min(4, Math.max(0, beat.level))]!;
  const revealAt = beat.startMs + Math.min(1_000, (beat.endMs - beat.startMs) * 0.55);
  const spinning = timeMs < revealAt;
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, spinning ? kit.palette.border : grade.color);
  drawUiTab(context, kit, beat.title || "抽卡", rect.x + 6, rect.y);
  const cardX = rect.x + 24;
  const cardY = rect.y + 14;
  const shake = spinning ? Math.round(Math.sin(timeMs / 35) * 2) : 0;
  const color = spinning ? rarity[Math.floor(timeMs / 90) % rarity.length]!.color : grade.color;
  if (!spinning && beat.level >= 3) {
    context.save();
    context.globalAlpha *= 0.35 * (1 - progress(timeMs, revealAt, 1_400) * 0.5);
    context.fillStyle = color;
    for (let ray = 0; ray < 8; ray += 1) {
      const angle = ray * Math.PI / 4 + timeMs / 2_000;
      context.save(); context.translate(cardX + 36, cardY + 42); context.rotate(angle); context.fillRect(30, -2, 26, 4); context.restore();
    }
    context.restore();
  }
  context.fillStyle = kit.palette.shadow;
  context.fillRect(cardX + shake - 1, cardY - 1, 74, 86);
  context.fillStyle = color;
  context.fillRect(cardX + shake, cardY, 72, 84);
  context.fillStyle = kit.palette.fill;
  context.fillRect(cardX + shake + 3, cardY + 3, 66, 78);
  if (spinning) {
    drawCyberText(context, "?", cardX + 36 + shake, cardY + 26, { ...uiStyle(kit, 30, color, "mono"), weight: 800 }, "center");
    return;
  }
  const pop = easeOutBack(progress(timeMs, revealAt, 360));
  context.save();
  context.translate(cardX + 36, cardY + 36);
  context.scale(pop, pop);
  drawUiIcon(context, kit, beat.icon || "star", -16, -16, 4);
  context.restore();
  const flash = 1 - progress(timeMs, revealAt, 380);
  if (flash > 0) { context.save(); context.globalAlpha *= flash * 0.85; context.fillStyle = "#ffffff"; context.fillRect(cardX, cardY, 72, 84); context.restore(); }
  context.save();
  context.globalAlpha *= Math.min(1, pop);
  drawCyberText(context, beat.text, rect.x + rect.width / 2, rect.y + 104, uiStyle(kit, 14, color), "center");
  const stars = beat.level + 1;
  for (let star = 0; star < stars; star += 1) drawUiIcon(context, kit, "star", Math.round(rect.x + rect.width / 2 - stars * 5 + star * 10), rect.y + 121, 1);
  context.restore();
}

/**
 * 装备栏：中间一个像素小人，items 依次装进两侧的格子（偶数项在左、奇数项在右）；最新装上的那件在底部亮出全名。
 *
 * @returns 不返回值。
 */
export function drawEquip(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  drawUiTab(context, kit, beat.title || "装备", rect.x + 6, rect.y);
  const cx = rect.x + rect.width / 2;
  context.fillStyle = kit.palette.dim;
  context.fillRect(cx - 7, rect.y + 16, 14, 14);
  context.fillRect(cx - 11, rect.y + 32, 22, 26);
  context.fillRect(cx - 11, rect.y + 60, 9, 22);
  context.fillRect(cx + 2, rect.y + 60, 9, 22);
  let latest: (typeof beat.items)[number] | null = null;
  beat.items.slice(0, 6).forEach((item, index) => {
    const x = index % 2 === 0 ? rect.x + 10 : rect.x + rect.width - 38;
    const y = rect.y + 14 + Math.floor(index / 2) * 30;
    drawSlot(context, kit, x, y, 28);
    const shown = easeOutBack(appear(item.atMs, timeMs));
    if (shown <= 0) return;
    if (!latest || item.atMs >= latest.atMs) latest = item;
    context.save();
    context.translate(x + 14, y + 14);
    context.scale(shown, shown);
    context.fillStyle = kit.palette.accent;
    context.fillRect(-11, -11, 22, 22);
    drawCyberText(context, [...item.text][0] ?? "", 0, -8, { ...uiStyle(kit, 14, kit.palette.shadow), weight: 800, outline: null }, "center");
    context.restore();
  });
  if (latest) drawCyberText(context, (latest as { text: string }).text, cx, rect.y + rect.height - 22, uiStyle(kit, 12, kit.palette.accent), "center");
}
