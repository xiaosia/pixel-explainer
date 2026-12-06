import { bevel, beginArt, blitArt, drawPerson, glow, sparkles } from "./cyber-metaphor-art";
import type { MetaphorBeat, TagDrawer } from "./cyber-metaphor-labels";
import type { MetaphorSlots } from "./cyber-metaphor-slots";
import { progress } from "./cyber-motion";
import { cyberColors, hash } from "./cyber-palette";

type Context = CanvasRenderingContext2D;

const coinTones = [
  ["#7a4a12", "#c98a1e", "#ffd45a"], ["#6b3f0f", "#b87a1a", "#f2c04a"], ["#8a5a14", "#d89a28", "#ffe08a"],
] as const;

/**
 * 金币堆：铺满画面下方的一大堆金币，每枚金币都有深色缝隙、中间色与高光，顶上立着几枚竖放的金币并闪着光；
 * 文字项出现时山体崩散，金币向四周飞出，只剩一小撮，红色文字落在原处。
 *
 * @param context - 舞台上下文。
 * @param beat - 隐喻节拍。
 * @param timeMs - 当前时间。
 * @param tag - 文字标签绘制函数。
 * @param slots - 图片位解析器；第一个图片位是站在堆顶的角色或道具。
 * @returns 不返回值。
 */
export function drawCoinPile(context: Context, beat: MetaphorBeat, timeMs: number, tag: TagDrawer, slots: MetaphorSlots): void {
  const item = beat.items[0]!;
  const drain = progress(timeMs, item.atMs, 900);
  const level = 1 - 0.82 * (1 - (1 - drain) ** 2);
  const height = 12 + Math.round(44 * level);
  const art = beginArt();
  glow(context, 240, 190, 150, "255,190,80", 0.22 * level);
  drawHeap(art, height, 34 + 70 * level, timeMs);
  if (drain > 0 && drain < 1) drawFlyingCoins(art, timeMs - item.atMs);
  sparkles(art, timeMs, 31, { x: 40, y: 135 - height - 6, width: 160, height: height + 6 }, 10, "#fff6d0");
  blitArt(context);
  const ground = (133 - height) * 2 + 10;
  const stood = slots.place(beat.slots[0], { x: 240, ground, height: 60, size: 2.5, pose: drain >= 1 ? "slump" : "idle" });
  tag(beat.title || "财富", 240, ground - (stood ? 78 : 28), beat.startMs + 150);
  tag(item.text, 240, stood ? ground - 102 : 180, item.atMs + 700, cyberColors.red);
}

/**
 * 画金币堆本体：自下而上一行一行铺金币，每行宽度随高度收窄并带随机抖动，金币宽度、色调按种子随机。
 *
 * @param art - 美术层上下文。
 * @param height - 堆的高度（美术像素）。
 * @param baseHalf - 堆底的半宽（美术像素）。
 * @param timeMs - 当前时间，用于顶上竖放金币的微动。
 * @returns 不返回值。
 */
function drawHeap(art: Context, height: number, baseHalf: number, timeMs: number): void {
  const baseY = 134;
  const rows = Math.ceil(height / 3);
  let topHalf = 0;
  for (let row = 0; row < rows; row += 1) {
    const rise = (row * 3) / height;
    const half = Math.max(6, baseHalf * (1 - rise ** 1.6) + (hash(row, 3) - 0.5) * 7);
    const y = baseY - (row + 1) * 3;
    topHalf = half;
    let x = 120 - half;
    for (let index = 0; x < 120 + half; index += 1) {
      const width = Math.min(5 + Math.floor(hash(row * 41 + index, 5) * 5), Math.ceil(120 + half - x));
      const tone = coinTones[Math.floor(hash(row * 17 + index, 9) * coinTones.length)]!;
      art.fillStyle = "#2a1805"; art.fillRect(x, y, width, 3);
      art.fillStyle = tone[1]; art.fillRect(x, y, width - 1, 2);
      art.fillStyle = tone[2]; art.fillRect(x, y, width - 1, 1);
      if (hash(row * 13 + index, 2) > 0.8) { art.fillStyle = tone[0]; art.fillRect(x + 1, y + 1, Math.max(1, width - 3), 1); }
      x += width;
    }
  }
  const topY = baseY - rows * 3;
  for (let index = 0; index < 5; index += 1) {
    const x = Math.round(120 + (hash(index, 11) - 0.5) * topHalf * 1.7);
    const y = topY - 5 + Math.round(Math.sin(timeMs / 600 + index) * 0.6);
    art.fillStyle = "#2a1805"; art.fillRect(x - 1, y - 1, 5, 9);
    bevel(art, x, y, 3, 7, ["#7a4a12", "#d89a28", "#ffe08a"]);
  }
}

/**
 * 崩散时飞出的金币：向上抛出后受重力落下，带深色描边。
 *
 * @param art - 美术层上下文。
 * @param sinceMs - 距崩散开始的时间。
 * @returns 不返回值。
 */
function drawFlyingCoins(art: Context, sinceMs: number): void {
  const elapsed = sinceMs / 1000;
  for (let index = 0; index < 18; index += 1) {
    const angle = -Math.PI / 2 + (hash(index, 7) - 0.5) * 2.6;
    const speed = 36 + hash(index, 9) * 48;
    const x = Math.round(120 + Math.cos(angle) * speed * elapsed * 1.3);
    const y = Math.round(96 + Math.sin(angle) * speed * elapsed + 130 * elapsed * elapsed);
    art.fillStyle = "#2a1805"; art.fillRect(x - 1, y - 1, 6, 5);
    art.fillStyle = "#d89a28"; art.fillRect(x, y, 4, 3);
    art.fillStyle = "#ffe08a"; art.fillRect(x, y, 4, 1);
  }
}

/**
 * 仓鼠轮：占画面近六成高的大轮，带齿的外圈随转动缓缓旋转，内侧一圈金边，深色辐条带高光，下面是两条支脚与脚垫；
 * 穿西装的小人在轮底拼命奔跑；顶部聚光由外层统一打；文字项出现在轮子两侧。
 *
 * @param context - 舞台上下文。
 * @param beat - 隐喻节拍。
 * @param timeMs - 当前时间。
 * @param tag - 文字标签绘制函数。
 * @param slots - 图片位解析器；第一个图片位是轮里奔跑的角色或道具。
 * @returns 不返回值。
 */
export function drawWheel(context: Context, beat: MetaphorBeat, timeMs: number, tag: TagDrawer, slots: MetaphorSlots): void {
  const centerX = 120; const centerY = 56; const radius = 46;
  const spin = (timeMs - beat.startMs) / 900;
  const art = beginArt();
  for (const side of [-1, 1]) drawLeg(art, centerX, centerY, side);
  for (let step = 0; step < 76; step += 1) {
    const angle = step / 76 * Math.PI * 2 + spin * 0.4;
    const outer = step % 2 === 0 ? radius : radius + 1;
    const x = Math.round(centerX + Math.cos(angle) * outer);
    const y = Math.round(centerY + Math.sin(angle) * outer);
    art.fillStyle = cyberColors.ink; art.fillRect(x - 1, y - 1, 4, 4);
    art.fillStyle = step % 2 === 0 ? "#5a6688" : "#2f384f"; art.fillRect(x, y, 2, 2);
  }
  art.fillStyle = "#c8962e";
  for (let step = 0; step < 220; step += 1) {
    const angle = step / 220 * Math.PI * 2;
    art.fillRect(Math.round(centerX + Math.cos(angle) * (radius - 3)), Math.round(centerY + Math.sin(angle) * (radius - 3)), 1, 1);
  }
  for (let spoke = 0; spoke < 8; spoke += 1) {
    const angle = spin + spoke / 8 * Math.PI * 2;
    for (let along = 4; along < radius - 4; along += 1) {
      const x = Math.round(centerX + Math.cos(angle) * along);
      const y = Math.round(centerY + Math.sin(angle) * along);
      art.fillStyle = "#3a4666"; art.fillRect(x, y, 2, 2);
      art.fillStyle = "#8a97c0"; art.fillRect(x, y, 1, 1);
    }
  }
  art.fillStyle = cyberColors.ink; art.fillRect(centerX - 5, centerY - 5, 10, 10);
  bevel(art, centerX - 4, centerY - 4, 8, 8, ["#8a5a14", "#d89a28", "#ffe08a"]);
  const runner = slots.has(beat.slots[0]);
  if (!runner) drawPerson(art, centerX - 8, centerY + radius - 33, { swing: Math.sin(timeMs / 90), hair: "#6b4a2a" });
  sparkles(art, timeMs, 17, { x: centerX - radius, y: centerY - radius, width: radius * 2, height: radius * 2 }, 6, cyberColors.ice);
  blitArt(context);
  glow(context, centerX * 2, (centerY + radius) * 2, 90, "159,246,242", 0.12);
  slots.place(beat.slots[0], { x: 240, ground: (centerY + radius - 3) * 2, height: 64, size: 2.5, run: true });
  tag(beat.title, 64, 112, beat.startMs + 200);
  beat.items.forEach((item, index) => tag(item.text, 240 + (radius + 34) * 2, 100 + index * 26, item.atMs, cyberColors.orange));
}

/**
 * 轮子的支脚：从轴心斜向落到地面的深色钢条，末端一块带高光的脚垫。
 *
 * @param art - 美术层上下文。
 * @param centerX - 轴心横坐标。
 * @param centerY - 轴心纵坐标。
 * @param side - -1 为左脚，1 为右脚。
 * @returns 不返回值。
 */
function drawLeg(art: Context, centerX: number, centerY: number, side: number): void {
  const footX = centerX + side * 34;
  const footY = 112;
  for (let step = 0; step <= 60; step += 1) {
    const t = step / 60;
    const x = Math.round(centerX + (footX - centerX) * t);
    const y = Math.round(centerY + (footY - centerY) * t);
    art.fillStyle = cyberColors.ink; art.fillRect(x - 1, y - 1, 4, 4);
  }
  for (let step = 0; step <= 60; step += 1) {
    const t = step / 60;
    const x = Math.round(centerX + (footX - centerX) * t);
    const y = Math.round(centerY + (footY - centerY) * t);
    art.fillStyle = "#2f384f"; art.fillRect(x, y, 2, 2);
  }
  art.fillStyle = cyberColors.ink; art.fillRect(footX - 12, footY - 1, 24, 5);
  bevel(art, footX - 11, footY, 22, 3, ["#2f384f", "#4a557f", "#7a86ad"]);
}
