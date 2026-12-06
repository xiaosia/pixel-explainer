import type { CyberMetaphorItem } from "@foundation/contracts";
import { bevel, beginArt, blitArt, drawOutlined, drawPerson, glow, sparkles } from "./cyber-metaphor-art";
import { drawPlaque, type MetaphorBeat, type TagDrawer } from "./cyber-metaphor-labels";
import type { MetaphorSlots } from "./cyber-metaphor-slots";
import { progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";

type Context = CanvasRenderingContext2D;
type Ramp = readonly [string, string, string];

const goldRamp: Ramp = ["#7a4a12", "#e0a52a", "#ffe08a"];
const redRamp: Ramp = ["#4a1018", "#d04050", "#ff8a98"];

/**
 * 涨跌轨道：一座桥式轨道，桥墩一路垂到地面；同一个起点分出一条上扬的金轨和一条下坠的红轨，枕木整齐，
 * 轨道逐段铺出，铺到头时终点的矿车出现，车后亮起金色或红色的光晕，文字弹出；矿车上可以坐角色或放道具图。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 隐喻节拍：恰好两个文字项，第一项是上扬轨终点文字，第二项是下坠轨终点文字。
 * @param timeMs - 当前时间。
 * @param tag - 文字标签回调。
 * @param slots - 图片位解析器；第 0 个坐上扬轨矿车，第 1 个坐下坠轨矿车。
 * @returns 不返回值。
 */
export function drawTracks(context: Context, beat: MetaphorBeat, timeMs: number, tag: TagDrawer, slots: MetaphorSlots): void {
  const [up, down] = beat.items as [CyberMetaphorItem, CyberMetaphorItem];
  const startX = 44; const endX = 196; const startY = 78;
  const finish = Math.max(beat.startMs + 900, Math.min(up.atMs, down.atMs));
  const reveal = progress(timeMs, beat.startMs + 300, finish - beat.startMs - 300);
  const art = beginArt();
  const upAt = (t: number) => startY - 46 * (Math.exp(3 * t) - 1) / (Math.exp(3) - 1);
  const downAt = (t: number) => startY + 22 * (1 - (1 - t) ** 2);
  const columns = Math.floor((endX - startX) * reveal);
  art.fillStyle = "#1c2440";
  for (let column = 0; column <= columns; column += 8) {
    const t = column / (endX - startX);
    art.fillRect(startX + column, Math.round(upAt(t)) + 3, 1, 132 - Math.round(upAt(t)));
    art.fillRect(startX + column + 4, Math.round(downAt(t)) + 3, 1, 132 - Math.round(downAt(t)));
  }
  for (let column = 0; column <= columns; column += 1) {
    const t = column / (endX - startX);
    drawRail(art, startX + column, Math.round(upAt(t)), column, goldRamp);
    drawRail(art, startX + column, Math.round(downAt(t)), column, redRamp);
  }
  drawStartPost(art, startX, startY, timeMs);
  const endUp = upAt(1); const endDown = downAt(1);
  if (timeMs >= up.atMs) drawCart(art, endX, Math.round(endUp), goldRamp, Math.min(1, (timeMs - up.atMs) / 260), slots.has(beat.slots[0]));
  if (timeMs >= down.atMs) drawCart(art, endX, Math.round(endDown), redRamp, Math.min(1, (timeMs - down.atMs) / 260), slots.has(beat.slots[1]));
  if (timeMs >= up.atMs) glow(context, endX * 2, endUp * 2 - 10, 70, "255,200,90", 0.38 * Math.min(1, (timeMs - up.atMs) / 400));
  if (timeMs >= down.atMs) glow(context, endX * 2, endDown * 2 - 10, 80, "224,65,79", 0.34 * Math.min(1, (timeMs - down.atMs) / 400));
  sparkles(art, timeMs, 9, { x: 120, y: 10, width: 90, height: 40 }, 6, cyberColors.gold);
  blitArt(context);
  if (timeMs >= up.atMs) slots.place(beat.slots[0], { x: endX * 2, ground: endUp * 2 - 8, height: 44, size: 2, pose: "cheer" });
  if (timeMs >= down.atMs) slots.place(beat.slots[1], { x: endX * 2, ground: endDown * 2 - 8, height: 44, size: 2, pose: "slump" });
  drawPlaque(context, beat.title, 240, 14);
  tag(up.text, endX * 2 - 64, endUp * 2 + 8, up.atMs, cyberColors.gold);
  tag(down.text, endX * 2 - 70, endDown * 2 + 22, down.atMs, "#ff6a78");
}

/**
 * 起点信号灯柱：钢色灯柱，顶上红灯闪烁。
 *
 * @param art - 美术层上下文。
 * @param x - 起点横坐标（美术像素）。
 * @param y - 起点纵坐标（美术像素）。
 * @param timeMs - 当前时间，驱动闪烁。
 * @returns 不返回值。
 */
function drawStartPost(art: Context, x: number, y: number, timeMs: number): void {
  drawOutlined(art, x - 8, y - 12, 8, 22, (c) => {
    bevel(c, 0, 4, 8, 18, ["#2f384f", "#4a557f", "#7a86ad"]);
    c.fillStyle = Math.floor(timeMs / 400) % 2 ? cyberColors.red : "#7a1f2a"; c.fillRect(2, 0, 4, 4);
  });
}

/**
 * 轨道的一格：上下深色描边夹着两像素亮轨，每隔几格一根枕木。
 *
 * @param art - 美术层上下文。
 * @param x - 这一格的横坐标（美术像素）。
 * @param y - 轨面纵坐标（美术像素）。
 * @param column - 从起点数起的格序号，决定枕木位置。
 * @param ramp - 轨道的深、中、亮三层颜色。
 * @returns 不返回值。
 */
function drawRail(art: Context, x: number, y: number, column: number, ramp: Ramp): void {
  art.fillStyle = cyberColors.ink; art.fillRect(x, y - 1, 1, 4);
  art.fillStyle = ramp[1]; art.fillRect(x, y, 1, 2);
  art.fillStyle = ramp[2]; art.fillRect(x, y, 1, 1);
  if (column % 6 === 0) { art.fillStyle = ramp[0]; art.fillRect(x, y + 3, 2, 3); }
}

/**
 * 轨道终点的矿车：带描边的车斗；没有图片位时车里坐着代码画的小人；弹出时从下往上浮起。
 *
 * @param art - 美术层上下文。
 * @param x - 车中心横坐标（美术像素）。
 * @param y - 轨道终点纵坐标（美术像素）。
 * @param ramp - 车斗的深、中、亮三层颜色。
 * @param grow - 弹出进度，0 到 1。
 * @param hasRider - 为 true 时车上由图片位的角色或道具占位，不再画代码小人。
 * @returns 不返回值。
 */
function drawCart(art: Context, x: number, y: number, ramp: Ramp, grow: number, hasRider: boolean): void {
  const lift = Math.round((1 - grow) * 8);
  if (!hasRider) drawPerson(art, x - 8, y - 28 + lift, { swing: 0, armsUp: ramp === redRamp });
  drawOutlined(art, x - 11, y - 6 + lift, 22, 8, (c) => {
    bevel(c, 0, 0, 22, 8, ramp);
    c.fillStyle = cyberColors.ice; c.fillRect(3, 6, 4, 2); c.fillRect(15, 6, 4, 2);
  });
}
