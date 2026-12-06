import { canvas, cyberColors, hash } from "./cyber-palette";

/** 舞台尺寸。 */
const width = 480;
const height = 270;

/**
 * 绘制雨丝：每滴雨的位置由序号和时间决定，同一时间总是同一画面。
 *
 * @param context - 舞台上下文。
 * @param timeMs - 当前时间。
 * @param count - 雨滴数量。
 * @returns 不返回值。
 */
export function drawRain(context: CanvasRenderingContext2D, timeMs: number, count = 90): void {
  for (let index = 0; index < count; index += 1) {
    const speed = 0.32 + hash(index, 1) * 0.18;
    const y = Math.floor((hash(index, 2) * height + timeMs * speed) % (height + 20)) - 10;
    const x = Math.floor((hash(index, 3) * (width + 60) - timeMs * speed * 0.25) % (width + 60) + width + 60) % (width + 60) - 30;
    context.fillStyle = hash(index, 4) > 0.7 ? cyberColors.ice : "#5a7fa8";
    context.fillRect(x, y, 1, 3);
    context.fillRect(x - 1, y + 3, 1, 2);
  }
}

/**
 * 绘制上升的数据粒子，用于数据中心场景。
 *
 * @param context - 舞台上下文。
 * @param timeMs - 当前时间。
 * @returns 不返回值。
 */
export function drawParticles(context: CanvasRenderingContext2D, timeMs: number): void {
  for (let index = 0; index < 40; index += 1) {
    const speed = 0.02 + hash(index, 5) * 0.03;
    const y = height - Math.floor((hash(index, 6) * height + timeMs * speed) % height);
    const x = 150 + Math.floor(hash(index, 7) * 180 + Math.sin(timeMs / 600 + index) * 3);
    context.fillStyle = hash(index, 8) > 0.5 ? cyberColors.cyan : cyberColors.gold;
    context.fillRect(x, y, 1, 1);
  }
}

/**
 * 故障转场：横向撕裂错位加洋红、青色色条，强度在窗口中间最大。
 *
 * @param context - 舞台上下文，已绘制完整画面。
 * @param timeMs - 当前时间。
 * @param centerMs - 转场中心时间。
 * @param spanMs - 转场半宽。
 * @returns 不返回值。
 */
export function drawGlitch(context: CanvasRenderingContext2D, timeMs: number, centerMs: number, spanMs: number): void {
  const distance = Math.abs(timeMs - centerMs);
  if (distance >= spanMs) return;
  const strength = 1 - distance / spanMs;
  const step = Math.floor(timeMs / 33);
  const { width: pixelWidth, height: pixelHeight } = context.canvas;
  const unit = pixelWidth / width;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  for (let strip = 0; strip < Math.round(10 * strength) + 2; strip += 1) {
    const y = Math.floor(hash(step, strip) * height) * unit;
    const stripHeight = (2 + Math.floor(hash(step, strip + 50) * 10)) * unit;
    const shift = Math.round((hash(step, strip + 100) - 0.5) * 60 * strength) * unit;
    context.drawImage(context.canvas, 0, y, pixelWidth, stripHeight, shift, y, pixelWidth, stripHeight);
    if (hash(step, strip + 150) > 0.6) {
      context.fillStyle = hash(step, strip + 200) > 0.5 ? cyberColors.magenta : cyberColors.cyan;
      context.fillRect(0, y, pixelWidth, unit);
    }
  }
  if (distance < 34) {
    context.fillStyle = cyberColors.ink;
    context.fillRect(0, 0, pixelWidth, pixelHeight);
  }
  context.restore();
}
