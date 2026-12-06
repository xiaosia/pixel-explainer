import type { AtmosphereTone } from "@foundation/contracts";
import { toneColors } from "./cyber-atmosphere-particles";
import { hash } from "./cyber-palette";

const width = 480;
const height = 270;

type Context = CanvasRenderingContext2D;

/**
 * 闪烁：整个画面叠一层色光，亮度按固定步长随机跳变，像霓虹灯接触不良；rate 是每秒跳变次数。
 *
 * @param context - 舞台上下文。
 * @param timeMs - 当前时间。
 * @param seed - 场景种子。
 * @param tone - 色调。
 * @param strength - 强度 0–1。
 * @param rate - 每秒跳变次数。
 * @returns 不返回值。
 */
export function drawFlicker(context: Context, timeMs: number, seed: number, tone: AtmosphereTone, strength: number, rate: number): void {
  const step = Math.floor(timeMs * rate / 1_000);
  const level = hash(step, seed) > 0.55 ? hash(step, seed + 9) : 0.08;
  context.save();
  context.globalCompositeOperation = "lighter";
  context.globalAlpha = strength * level * 0.5;
  context.fillStyle = toneColors[tone];
  context.fillRect(0, 0, width, height);
  context.restore();
}

/**
 * 调色：整个画面用“颜色”混合模式铺一层色调——保留原画面的明暗，只把色相与饱和度往目标色调推，
 * 再用一层柔光补一点对比，避免叠加模式在深蓝底上发灰。
 *
 * @param context - 舞台上下文。
 * @param tone - 色调。
 * @param strength - 强度 0–1，数值越大越像电影调色。
 * @returns 不返回值。
 */
export function drawGrade(context: Context, tone: AtmosphereTone, strength: number): void {
  context.save();
  context.fillStyle = toneColors[tone];
  context.globalCompositeOperation = "color";
  context.globalAlpha = Math.min(1, strength * 1.4);
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "soft-light";
  context.globalAlpha = Math.min(1, strength * 0.9);
  context.fillRect(0, 0, width, height);
  context.restore();
}

/**
 * 扫描线：每隔三个像素一条半透明的暗线，像老式显示器。
 *
 * @param context - 舞台上下文。
 * @param strength - 强度 0–1。
 * @returns 不返回值。
 */
export function drawScanlines(context: Context, strength: number): void {
  context.fillStyle = `rgba(0,0,0,${(strength * 0.5).toFixed(3)})`;
  for (let y = 0; y < height; y += 3) context.fillRect(0, y, width, 1);
}

/**
 * 胶片颗粒：每 80 毫秒换一批随机位置的黑白噪点，数量随强度增加。
 *
 * @param context - 舞台上下文。
 * @param timeMs - 当前时间。
 * @param strength - 强度 0–1。
 * @returns 不返回值。
 */
export function drawGrain(context: Context, timeMs: number, strength: number): void {
  const step = Math.floor(timeMs / 80);
  const count = Math.floor(80 + 260 * strength);
  for (let index = 0; index < count; index += 1) {
    context.fillStyle = hash(index, step + 3) > 0.5 ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.28)";
    context.fillRect(Math.floor(hash(index, step) * width), Math.floor(hash(index, step + 7) * height), 1, 1);
  }
}

/**
 * 暗角：从画面中心向四角渐暗，比场景自带的离光源渐暗更均匀，用来把视线收到中间。
 *
 * @param context - 舞台上下文。
 * @param strength - 强度 0–1。
 * @returns 不返回值。
 */
export function drawVignette(context: Context, strength: number): void {
  const gradient = context.createRadialGradient(width / 2, height / 2, 90, width / 2, height / 2, 300);
  gradient.addColorStop(0, "rgba(0,0,0,0)");
  gradient.addColorStop(1, `rgba(0,0,0,${(strength * 0.75).toFixed(3)})`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
}
