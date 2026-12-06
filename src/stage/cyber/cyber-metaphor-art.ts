import { canvas, cyberColors, hash } from "./cyber-palette";

/** 隐喻道具的美术网格：逻辑 480×270 的一半，每个美术像素放大为 2×2，得到比普通元素更粗的像素。 */
export const artWidth = 240;
export const artHeight = 135;

type Context = CanvasRenderingContext2D;

const layer = canvas(artWidth, artHeight);
const layerContext = layer.getContext("2d")!;
const scratch = canvas(160, 128);
const scratchContext = scratch.getContext("2d")!;
const ring = canvas(160, 128);
const ringContext = ring.getContext("2d")!;
const outlineOffsets = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const;

/**
 * 清空并返回美术层上下文；同一时刻只有一个隐喻道具，共用一张画布。
 *
 * @returns 美术层上下文。
 */
export function beginArt(): Context {
  layerContext.clearRect(0, 0, artWidth, artHeight);
  return layerContext;
}

/**
 * 把美术层以整数倍放大、不平滑地画到舞台上。
 *
 * @param context - 舞台上下文。
 * @returns 不返回值。
 */
export function blitArt(context: Context): void {
  const smoothing = context.imageSmoothingEnabled;
  context.imageSmoothingEnabled = false;
  context.drawImage(layer, 0, 0, artWidth * 2, artHeight * 2);
  context.imageSmoothingEnabled = smoothing;
}

/**
 * 画一个带一像素深色轮廓的物体：先画到临时画布，按八个方向错位铺一圈轮廓色，再叠上物体本身。
 *
 * @param target - 美术层上下文。
 * @param x - 物体左上角横坐标（美术像素）。
 * @param y - 物体左上角纵坐标（美术像素）。
 * @param width - 物体宽度，不超过 158。
 * @param height - 物体高度，不超过 126。
 * @param paint - 在 (0,0)-(width,height) 范围内作画的函数。
 * @param outline - 轮廓色。
 * @returns 不返回值。
 */
export function drawOutlined(target: Context, x: number, y: number, width: number, height: number, paint: (context: Context) => void,
  outline: string = cyberColors.ink): void {
  const w = width + 2;
  const h = height + 2;
  scratchContext.clearRect(0, 0, w, h);
  scratchContext.save();
  scratchContext.translate(1, 1);
  paint(scratchContext);
  scratchContext.restore();
  ringContext.clearRect(0, 0, w, h);
  ringContext.globalCompositeOperation = "source-over";
  for (const [dx, dy] of outlineOffsets) ringContext.drawImage(scratch, 0, 0, w, h, dx, dy, w, h);
  ringContext.globalCompositeOperation = "source-in";
  ringContext.fillStyle = outline;
  ringContext.fillRect(0, 0, w, h);
  ringContext.globalCompositeOperation = "source-over";
  target.drawImage(ring, 0, 0, w, h, x - 1, y - 1, w, h);
  target.drawImage(scratch, 0, 0, w, h, x - 1, y - 1, w, h);
}

/**
 * 斜面着色的矩形：整体深色，主体中间色，上沿与左沿一像素高光。
 *
 * @param context - 上下文。
 * @param x - 左上角横坐标。
 * @param y - 左上角纵坐标。
 * @param width - 宽度。
 * @param height - 高度。
 * @param ramp - 深、中、亮三层颜色。
 * @returns 不返回值。
 */
export function bevel(context: Context, x: number, y: number, width: number, height: number, ramp: readonly [string, string, string]): void {
  context.fillStyle = ramp[0]; context.fillRect(x, y, width, height);
  context.fillStyle = ramp[1]; context.fillRect(x, y, width - 1, Math.max(1, height - 1));
  context.fillStyle = ramp[2]; context.fillRect(x, y, width - 1, 1); context.fillRect(x, y, 1, Math.max(1, height - 1));
}

/**
 * 棋盘格抖动：隔一个像素铺一个点，用来给大块平色做质感过渡。
 *
 * @param context - 上下文。
 * @param x - 左上角横坐标。
 * @param y - 左上角纵坐标。
 * @param width - 宽度。
 * @param height - 高度。
 * @param color - 点的颜色。
 * @returns 不返回值。
 */
export function dither(context: Context, x: number, y: number, width: number, height: number, color: string): void {
  context.fillStyle = color;
  for (let row = 0; row < height; row += 1) for (let column = (row + 1) % 2; column < width; column += 2) context.fillRect(x + column, y + row, 1, 1);
}

/**
 * 漂浮闪烁的小方块火花：自下而上缓缓飘升，隔一段时间闪一下。
 *
 * @param context - 美术层上下文。
 * @param timeMs - 当前时间。
 * @param seed - 随机种子。
 * @param box - 火花出没的范围（美术像素）。
 * @param count - 火花数量。
 * @param color - 颜色。
 * @returns 不返回值。
 */
export function sparkles(context: Context, timeMs: number, seed: number, box: { x: number; y: number; width: number; height: number }, count: number,
  color: string = cyberColors.gold): void {
  context.fillStyle = color;
  for (let index = 0; index < count; index += 1) {
    const phase = (timeMs / 2600 + hash(index, seed)) % 1;
    if (Math.floor(phase * 8 + index) % 3 === 0) continue;
    const size = hash(index, seed + 5) > 0.7 ? 2 : 1;
    context.fillRect(Math.round(box.x + hash(index, seed + 1) * box.width), Math.round(box.y + box.height * (1 - phase)), size, size);
  }
}

/**
 * 柔和光晕：径向渐变，画在舞台（逻辑）坐标上。
 *
 * @param context - 舞台上下文。
 * @param x - 中心横坐标（逻辑像素）。
 * @param y - 中心纵坐标（逻辑像素）。
 * @param radius - 半径（逻辑像素）。
 * @param rgb - 颜色，形如 "255,200,100"。
 * @param alpha - 中心强度。
 * @returns 不返回值。
 */
export function glow(context: Context, x: number, y: number, radius: number, rgb: string, alpha: number): void {
  const gradient = context.createRadialGradient(x, y, 2, x, y, radius);
  gradient.addColorStop(0, `rgba(${rgb},${alpha})`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  context.fillStyle = gradient;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** 小人的表演姿态。 */
export interface PersonPose {
  /** 跑步摆动，-1 到 1。 */
  swing: number;
  /** 发色。 */
  hair?: string;
  /** 为 true 时双臂举起。 */
  armsUp?: boolean;
}

/**
 * 画一个带轮廓的西装小人（宽 16、高 28 美术像素），脚底在 y + 28 处。
 *
 * @param context - 美术层上下文。
 * @param x - 左上角横坐标。
 * @param y - 左上角纵坐标。
 * @param pose - 姿态。
 * @returns 不返回值。
 */
export function drawPerson(context: Context, x: number, y: number, pose: PersonPose): void {
  const swing = Math.round(pose.swing * 2);
  drawOutlined(context, x, y, 16, 28, (c) => {
    c.fillStyle = "#1d2748";
    c.fillRect(4 + swing, 20, 3, 8); c.fillRect(9 - swing, 20, 3, 8);
    c.fillStyle = "#0b0f1d";
    c.fillRect(4 + swing, 26, 4, 2); c.fillRect(9 - swing, 26, 4, 2);
    const armY = pose.armsUp ? 4 : 12;
    c.fillStyle = "#2c4380";
    c.fillRect(0 - (pose.armsUp ? 0 : swing), armY, 3, 7); c.fillRect(13 + (pose.armsUp ? 0 : swing), armY, 3, 7);
    c.fillStyle = "#e8b48a";
    c.fillRect(0 - (pose.armsUp ? 0 : swing), armY - 1, 3, 2); c.fillRect(13 + (pose.armsUp ? 0 : swing), armY - 1, 3, 2);
    bevel(c, 3, 11, 10, 10, ["#1d2d5c", "#2c4380", "#3e5db0"]);
    c.fillStyle = cyberColors.white; c.fillRect(6, 11, 4, 3);
    c.fillStyle = cyberColors.red; c.fillRect(7, 12, 2, 6);
    c.fillStyle = "#c98f66"; c.fillRect(3, 1, 10, 10);
    c.fillStyle = "#e8b48a"; c.fillRect(3, 1, 9, 10);
    c.fillStyle = pose.hair ?? "#3a2a1c"; c.fillRect(3, 1, 10, 3); c.fillRect(3, 4, 1, 2);
    c.fillStyle = cyberColors.ink; c.fillRect(6, 6, 1, 2); c.fillRect(10, 6, 1, 2);
    c.fillStyle = "#8c3b3b"; c.fillRect(7, 9, 3, 1);
  });
}
