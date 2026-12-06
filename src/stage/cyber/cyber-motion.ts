import { hash } from "./cyber-palette";

/** 关键帧：时间与数值。 */
export type Keyframe = readonly [timeMs: number, value: number];

/** 镜头：缩放倍数与对准的世界坐标。 */
export interface Camera {
  zoom: number;
  x: number;
  y: number;
}

/** 世界坐标中背景覆盖的范围，镜头不会露出背景外的空白。 */
const world = { left: -12, top: -7, right: 492, bottom: 277 } as const;

/**
 * 三次缓入缓出。
 *
 * @param p - 0 到 1 的进度。
 * @returns 缓动后的进度。
 */
export function easeInOut(p: number): number {
  return p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
}

/**
 * 回弹缓出，元素弹出时略微超过目标再回落。
 *
 * @param p - 0 到 1 的进度。
 * @returns 缓动后的进度。
 */
export function easeOutBack(p: number): number {
  const c = 1.9;
  return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2;
}

/**
 * 弹跳缓出，用于物体落地。
 *
 * @param p - 0 到 1 的进度。
 * @returns 缓动后的进度。
 */
export function easeOutBounce(p: number): number {
  if (p < 1 / 2.75) return 7.5625 * p * p;
  if (p < 2 / 2.75) return 7.5625 * (p -= 1.5 / 2.75) * p + 0.75;
  if (p < 2.5 / 2.75) return 7.5625 * (p -= 2.25 / 2.75) * p + 0.9375;
  return 7.5625 * (p -= 2.625 / 2.75) * p + 0.984375;
}

/**
 * 区间内的线性进度。
 *
 * @param timeMs - 当前时间。
 * @param startMs - 起点。
 * @param durationMs - 时长。
 * @returns 0 到 1 的进度。
 */
export function progress(timeMs: number, startMs: number, durationMs: number): number {
  return Math.min(1, Math.max(0, (timeMs - startMs) / durationMs));
}

/**
 * 在关键帧之间按缓入缓出插值。
 *
 * @param timeMs - 当前时间。
 * @param frames - 按时间升序的关键帧。
 * @returns 当前数值。
 */
export function track(timeMs: number, frames: readonly Keyframe[]): number {
  if (timeMs <= frames[0]![0]) return frames[0]![1];
  for (let index = 1; index < frames.length; index += 1) {
    const [t1, v1] = frames[index]!;
    const [t0, v0] = frames[index - 1]!;
    if (timeMs <= t1) return v0 + (v1 - v0) * easeInOut(progress(timeMs, t0, t1 - t0));
  }
  return frames[frames.length - 1]![1];
}

/**
 * 计算冲击震动偏移：在冲击后衰减，方向由伪随机决定。
 *
 * @param timeMs - 当前时间。
 * @param hits - 冲击发生的时间。
 * @param amplitude - 最大位移（舞台像素）。
 * @returns 水平与垂直偏移。
 */
export function shake(timeMs: number, hits: readonly number[], amplitude = 4): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (const hit of hits) {
    const p = progress(timeMs, hit, 260);
    if (p <= 0 || p >= 1) continue;
    const step = Math.floor(timeMs / 33);
    x += (hash(step, hit) - 0.5) * 2 * amplitude * (1 - p);
    y += (hash(step, hit + 7) - 0.5) * 2 * amplitude * (1 - p);
  }
  return { x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2 };
}

/**
 * 把镜头变换叠加到上下文：先震动，再以舞台中心为原点缩放，并限制在背景范围内。
 *
 * @param context - 已处于舞台逻辑坐标的上下文。
 * @param camera - 当前镜头。
 * @param offset - 震动偏移。
 * @returns 不返回值。
 */
export function applyCamera(context: CanvasRenderingContext2D, camera: Camera, offset: { x: number; y: number }): void {
  const halfWidth = 240 / camera.zoom;
  const halfHeight = 135 / camera.zoom;
  const x = Math.min(world.right - halfWidth, Math.max(world.left + halfWidth, camera.x));
  const y = Math.min(world.bottom - halfHeight, Math.max(world.top + halfHeight, camera.y));
  context.translate(240 + offset.x, 135 + offset.y);
  context.scale(camera.zoom, camera.zoom);
  context.translate(-x, -y);
}

/**
 * 以中心点按比例绘制贴图（最近邻）。
 *
 * @param context - 上下文。
 * @param sprite - 贴图。
 * @param centerX - 中心横坐标。
 * @param centerY - 中心纵坐标。
 * @param scale - 缩放倍数，0 时不绘制。
 * @returns 不返回值。
 */
export function drawScaled(context: CanvasRenderingContext2D, sprite: HTMLCanvasElement, centerX: number,
  centerY: number, scale: number): void {
  if (scale <= 0) return;
  const width = sprite.width * scale;
  const height = sprite.height * scale;
  context.drawImage(sprite, centerX - width / 2, centerY - height / 2, width, height);
}

/**
 * 把世界坐标换算到屏幕坐标，镜头位置的夹取规则与 applyCamera 相同。
 *
 * @param camera - 镜头。
 * @param point - 世界坐标点。
 * @returns 屏幕坐标点。
 */
export function worldToScreen(camera: Camera, point: { x: number; y: number }): { x: number; y: number } {
  const halfWidth = 240 / camera.zoom;
  const halfHeight = 135 / camera.zoom;
  const x = Math.min(world.right - halfWidth, Math.max(world.left + halfWidth, camera.x));
  const y = Math.min(world.bottom - halfHeight, Math.max(world.top + halfHeight, camera.y));
  return { x: 240 + (point.x - x) * camera.zoom, y: 135 + (point.y - y) * camera.zoom };
}
