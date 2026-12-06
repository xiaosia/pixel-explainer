import { bevel, beginArt, blitArt, drawOutlined } from "./cyber-metaphor-art";
import { drawPlaque, type MetaphorBeat, type TagDrawer } from "./cyber-metaphor-labels";
import type { MetaphorSlots } from "./cyber-metaphor-slots";
import { easeOutBack, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";

type Context = CanvasRenderingContext2D;

const slab = ["#1f2438", "#333a55", "#5a6486"] as const;
const brass = ["#8a5a14", "#d89a28", "#ffe08a"] as const;

/**
 * 石台：红旗高悬，黑边石台带斜面高光，台下是分开的金色底块，地面一圈蓝色虚线光圈，两侧是燃着火焰的金色火盆；
 * 石台上可以站角色或放道具图；文字逐个出现在台面上方，判定时胜方台面发金光、头顶戴上皇冠，周围有一圈环绕的光点。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 隐喻节拍：2 到 3 个文字项对应各石台，verdict 为胜出石台。
 * @param timeMs - 当前时间。
 * @param tag - 文字标签回调。
 * @param slots - 图片位解析器；第 i 个图片位站在第 i 个石台上。
 * @returns 不返回值。
 */
export function drawPedestals(context: Context, beat: MetaphorBeat, timeMs: number, tag: TagDrawer, slots: MetaphorSlots): void {
  const count = beat.items.length;
  const gap = count === 2 ? 66 : 48;
  const art = beginArt();
  drawFloor(art);
  for (const side of [-1, 1]) drawBrazier(art, 120 + side * 108, timeMs);
  const winner = beat.verdict !== null && beat.verdictAtMs !== null && timeMs >= beat.verdictAtMs ? beat.verdict : -1;
  const tops: number[] = [];
  beat.items.forEach((_, index) => {
    const x = Math.round(120 + (index - (count - 1) / 2) * gap);
    const rise = Math.min(1, easeOutBack(progress(timeMs, beat.startMs + index * 120, 320)));
    const top = 70 + Math.round((1 - rise) * 24);
    tops.push(top);
    drawBanner(art, x, 12, index);
    drawDashedEllipse(art, x, 95, 28, 4, timeMs);
    drawSlab(art, x, top, index === winner ? timeMs : null);
    if (index === winner) drawOrbit(art, x, top - 12, timeMs - beat.verdictAtMs!);
  });
  blitArt(context);
  drawPlaque(context, beat.title, 240, 14);
  beat.items.forEach((item, index) => {
    const x = Math.round(240 + (index - (count - 1) / 2) * gap * 2);
    const ground = tops[index]! * 2;
    const stood = slots.place(beat.slots[index], { x, ground, height: 56, size: 2.5 });
    tag(item.text, x, stood ? ground + 24 : ground - 18 + (index === winner ? -2 : 0), item.atMs, index === winner ? cyberColors.gold : cyberColors.white);
  });
}

/**
 * 地面：一条深色横线和间隔的砖缝。
 *
 * @param art - 美术层上下文。
 * @returns 不返回值。
 */
function drawFloor(art: Context): void {
  art.fillStyle = "#1a2036"; art.fillRect(0, 96, 240, 1);
  art.fillStyle = "#12172a"; art.fillRect(0, 97, 240, 38);
  art.fillStyle = "#1a2036";
  for (let x = 6; x < 240; x += 24) art.fillRect(x, 97, 1, 38);
  art.fillRect(0, 116, 240, 1);
}

/**
 * 金色火盆：立柱、盆沿与三层跳动的火焰。
 *
 * @param art - 美术层上下文。
 * @param x - 火盆中心横坐标（美术像素）。
 * @param timeMs - 当前时间，驱动火焰跳动。
 * @returns 不返回值。
 */
function drawBrazier(art: Context, x: number, timeMs: number): void {
  drawOutlined(art, x - 8, 70, 16, 40, (c) => {
    bevel(c, 6, 12, 5, 28, brass);
    bevel(c, 0, 8, 16, 5, brass);
    const flicker = Math.round(Math.sin(timeMs / 90 + x));
    c.fillStyle = cyberColors.red; c.fillRect(3, 3, 10, 5);
    c.fillStyle = cyberColors.orange; c.fillRect(5 + flicker, 0, 6, 5);
    c.fillStyle = "#ffe08a"; c.fillRect(7 - flicker, 0, 3, 3);
  });
}

/**
 * 竖挂红旗：金杆、旗面带高光边与金色十字，底边燕尾，随种子轻微摆动。
 *
 * @param art - 美术层上下文。
 * @param x - 旗中心横坐标（美术像素）。
 * @param y - 旗顶纵坐标（美术像素）。
 * @param seed - 摆动相位种子。
 * @returns 不返回值。
 */
function drawBanner(art: Context, x: number, y: number, seed: number): void {
  const sway = Math.round(Math.sin(seed * 2 + 1));
  drawOutlined(art, x - 7, y, 14, 28, (c) => {
    c.fillStyle = cyberColors.gold; c.fillRect(0, 0, 14, 2);
    bevel(c, 1 + sway, 2, 12, 20, ["#5a1226", "#8c1f3a", "#b23a58"]);
    c.fillStyle = cyberColors.gold; c.fillRect(6 + sway, 6, 2, 8); c.fillRect(4 + sway, 9, 6, 2);
    c.fillStyle = "#8c1f3a"; c.fillRect(1 + sway, 22, 4, 4); c.fillRect(9 + sway, 22, 4, 4);
  });
}

/**
 * 石台：黑边、斜面高光，下面一块较窄的金色底块；获胜时台沿金光闪烁。
 *
 * @param art - 美术层上下文。
 * @param x - 石台中心横坐标（美术像素）。
 * @param top - 台面纵坐标（美术像素）。
 * @param glowTime - 获胜后的当前时间；未获胜为 null。
 * @returns 不返回值。
 */
function drawSlab(art: Context, x: number, top: number, glowTime: number | null): void {
  drawOutlined(art, x - 20, top, 40, 26, (c) => {
    bevel(c, 0, 0, 40, 22, slab);
    c.fillStyle = "#2a3150"; c.fillRect(2, 14, 36, 1);
    bevel(c, 11, 22, 18, 4, brass);
  });
  if (glowTime === null) return;
  art.fillStyle = cyberColors.gold;
  art.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(glowTime / 160));
  art.fillRect(x - 20, top - 1, 40, 1);
  art.globalAlpha = 1;
}

/**
 * 台下地面的蓝色椭圆虚线光圈，虚线随时间缓慢流动。
 *
 * @param art - 美术层上下文。
 * @param x - 中心横坐标（美术像素）。
 * @param y - 中心纵坐标（美术像素）。
 * @param radiusX - 横向半径。
 * @param radiusY - 纵向半径。
 * @param timeMs - 当前时间。
 * @returns 不返回值。
 */
function drawDashedEllipse(art: Context, x: number, y: number, radiusX: number, radiusY: number, timeMs: number): void {
  art.fillStyle = "#4a78d0";
  for (let step = 0; step < 40; step += 1) {
    if ((step + Math.floor(timeMs / 140)) % 2) continue;
    const angle = step / 40 * Math.PI * 2;
    art.fillRect(Math.round(x + Math.cos(angle) * radiusX), Math.round(y + Math.sin(angle) * radiusY), 1, 1);
  }
}

/**
 * 获胜台的环绕光点与皇冠：一圈金色虚点缓缓旋转并逐渐展开，皇冠轻轻上下浮动。
 *
 * @param art - 美术层上下文。
 * @param x - 中心横坐标（美术像素）。
 * @param y - 光圈中心纵坐标（美术像素）。
 * @param sinceMs - 距判定时刻的时间。
 * @returns 不返回值。
 */
function drawOrbit(art: Context, x: number, y: number, sinceMs: number): void {
  const grow = Math.min(1, sinceMs / 300);
  for (let step = 0; step < 36; step += 2) {
    const angle = step / 36 * Math.PI * 2 + sinceMs / 700;
    art.fillStyle = step % 4 === 0 ? "#ffe08a" : "#c98a1e";
    art.fillRect(Math.round(x + Math.cos(angle) * 30 * grow), Math.round(y + Math.sin(angle) * 20 * grow), 2, 2);
  }
  const bob = Math.round(Math.abs(Math.sin(sinceMs / 180)) * 2);
  drawOutlined(art, x - 6, y - 12 - bob, 12, 8, (c) => {
    bevel(c, 0, 3, 12, 5, brass);
    c.fillStyle = "#ffd45a"; c.fillRect(0, 0, 2, 4); c.fillRect(5, 0, 2, 4); c.fillRect(10, 0, 2, 4);
    c.fillStyle = cyberColors.red; c.fillRect(5, 5, 2, 2);
  });
}
