import type { CyberMetaphorItem } from "@foundation/contracts";
import { bevel, beginArt, blitArt, dither, drawOutlined, sparkles } from "./cyber-metaphor-art";
import type { MetaphorBeat, TagDrawer } from "./cyber-metaphor-labels";
import type { MetaphorSlots } from "./cyber-metaphor-slots";
import { easeOutBack, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { cyberText } from "./cyber-text";

/**
 * 工资条：描边的金边卡片，钢蓝标题栏、抖动质感、头像框与灰色信息条；头像可以换成图片位里的道具图；
 * 前几项逐行出现，最后一项以红色印章砸下，落下时卡片震一下并迸出墨点。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 隐喻节拍：标题是工资条标题，文字项最后一项是印章。
 * @param timeMs - 当前时间。
 * @param _tag - 文字标签回调（工资条自己排版，不使用）。
 * @param slots - 图片位解析器；第一个图片位只接受道具图，作为头像。
 * @returns 不返回值。
 */
export function drawPayslip(context: CanvasRenderingContext2D, beat: MetaphorBeat, timeMs: number, _tag: TagDrawer, slots: MetaphorSlots): void {
  const portrait = slots.has(beat.slots[0], true);
  const stamp = beat.items[beat.items.length - 1]!;
  const hit = timeMs - stamp.atMs - 120;
  const jolt = hit > 0 && hit < 200 ? Math.round(Math.sin(hit / 25) * 2 * (1 - hit / 200)) : 0;
  const art = beginArt();
  drawOutlined(art, 65, 26 + jolt, 110, 56, (c) => paintCard(c, portrait));
  sparkles(art, timeMs, 3, { x: 60, y: 20, width: 120, height: 70 }, 5, cyberColors.gold);
  blitArt(context);
  if (portrait) slots.place(beat.slots[0], { x: 159, ground: 114 + jolt * 2, height: 30, propOnly: true });
  const header = cyberText(beat.title || "工资条", { font: "sans", size: 12, weight: 700, color: cyberColors.white, outline: cyberColors.ink, outlineWidth: 1 });
  context.drawImage(header, 140, 52 + jolt * 2 + 11 - Math.round(header.height / 2));
  beat.items.slice(0, -1).forEach((item, index) => {
    if (timeMs < item.atMs) return;
    const label = cyberText(item.text, { font: "sans", size: 13, weight: 700, color: cyberColors.white, outline: cyberColors.ink, outlineWidth: 1 });
    context.drawImage(label, 142, 126 + index * 17 + jolt * 2);
  });
  drawStamp(context, stamp, timeMs, jolt * 2);
}

/**
 * 在卡片局部坐标里画工资条本体：金边、抖动底、标题栏、头像（或头像框）与信息条。
 *
 * @param c - 卡片局部上下文，范围 110×56 美术像素。
 * @param portrait - 为 true 时只画头像框，由图片位填入头像。
 * @returns 不返回值。
 */
function paintCard(c: CanvasRenderingContext2D, portrait: boolean): void {
  c.fillStyle = cyberColors.gold; c.fillRect(0, 0, 110, 56);
  c.fillStyle = "#1c2240"; c.fillRect(2, 2, 106, 52);
  dither(c, 2, 30, 106, 24, "#232b50");
  bevel(c, 2, 2, 106, 9, ["#2b3a6b", "#3a4d8a", "#5b72b8"]);
  if (portrait) {
    c.fillStyle = cyberColors.gold; c.fillRect(6, 14, 17, 19);
    c.fillStyle = "#10152b"; c.fillRect(7, 15, 15, 17);
  } else {
    c.fillStyle = "#c98f66"; c.fillRect(7, 15, 15, 17); c.fillStyle = "#e8b48a"; c.fillRect(7, 15, 14, 17);
    c.fillStyle = "#2b2118"; c.fillRect(7, 15, 15, 5); c.fillRect(7, 20, 1, 3);
    c.fillStyle = cyberColors.ink; c.fillRect(11, 23, 2, 2); c.fillRect(17, 23, 2, 2); c.fillRect(11, 28, 6, 1);
  }
  c.fillStyle = "#33406b";
  for (let row = 0; row < 3; row += 1) c.fillRect(27, 17 + row * 6, 45 - row * 7, 3);
  c.fillStyle = cyberColors.gold; c.fillRect(0, 0, 3, 3); c.fillRect(107, 0, 3, 3); c.fillRect(0, 53, 3, 3); c.fillRect(107, 53, 3, 3);
}

/**
 * 红色印章：从 2.2 倍砸到原尺寸，边缘缺角模拟油墨，落下瞬间溅出墨点。
 *
 * @param context - 世界坐标上下文。
 * @param stamp - 印章文字项，atMs 为砸下时间。
 * @param timeMs - 当前时间。
 * @param jolt - 卡片震动造成的纵向偏移（逻辑像素）。
 * @returns 不返回值。
 */
function drawStamp(context: CanvasRenderingContext2D, stamp: CyberMetaphorItem, timeMs: number, jolt: number): void {
  const slam = easeOutBack(progress(timeMs, stamp.atMs, 220));
  if (slam <= 0) return;
  const label = cyberText(stamp.text, { font: "sans", size: 34, weight: 900, color: cyberColors.red, outline: null });
  const boxWidth = label.width + 20; const boxHeight = label.height + 10;
  context.save();
  context.translate(288, 118 + jolt); context.rotate(-0.16); context.scale(2.2 - 1.2 * slam, 2.2 - 1.2 * slam);
  context.globalAlpha = 0.94;
  context.fillStyle = cyberColors.red; context.fillRect(-boxWidth / 2, -boxHeight / 2, boxWidth, boxHeight);
  context.fillStyle = "#1c2240"; context.fillRect(-boxWidth / 2 + 3, -boxHeight / 2 + 3, boxWidth - 6, boxHeight - 6);
  context.clearRect(-boxWidth / 2 + 6, -boxHeight / 2, 4, 2); context.clearRect(boxWidth / 2 - 12, boxHeight / 2 - 2, 5, 2);
  context.drawImage(label, -label.width / 2, -label.height / 2);
  context.restore();
  const splash = progress(timeMs, stamp.atMs + 130, 260);
  if (splash <= 0 || splash >= 1) return;
  context.fillStyle = cyberColors.red;
  for (let index = 0; index < 10; index += 1) {
    const angle = index / 10 * Math.PI * 2;
    const reach = 46 + splash * 30 * (0.7 + (index % 3) * 0.2);
    const size = splash < 0.6 ? 3 : 2;
    context.fillRect(Math.round(288 + Math.cos(angle) * reach), Math.round(118 + jolt + Math.sin(angle) * reach * 0.6), size, size);
  }
}
