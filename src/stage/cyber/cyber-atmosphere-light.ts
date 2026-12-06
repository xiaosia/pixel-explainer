import type { AtmosphereTone } from "@foundation/contracts";
import { toneColors } from "./cyber-atmosphere-particles";
import { hash } from "./cyber-palette";

const width = 480;
const height = 270;

/**
 * 把十六进制颜色换成带透明度的 rgba 字符串。
 *
 * @param hex - 形如 #rrggbb 的颜色。
 * @param alpha - 透明度 0–1。
 * @returns CSS 颜色。
 */
function withAlpha(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgba(${value >> 16},${(value >> 8) & 255},${value & 255},${alpha.toFixed(3)})`;
}

/**
 * 光线：从画面上方斜射下来的几道光柱，顶部最亮、向下渐隐，随时间缓慢摆动并轻微明暗起伏；每道光柱由宽、中、窄三层叠成，中间亮、边缘柔；用叠加混合，暗处被照亮。
 *
 * @param context - 舞台上下文。
 * @param timeMs - 当前时间。
 * @param seed - 场景种子，决定光柱的位置。
 * @param count - 光柱数量。
 * @param tone - 色调。
 * @param strength - 强度 0–1。
 * @returns 不返回值。
 */
export function drawRays(context: CanvasRenderingContext2D, timeMs: number, seed: number, count: number, tone: AtmosphereTone, strength: number): void {
  context.save();
  context.globalCompositeOperation = "lighter";
  for (let index = 0; index < count; index += 1) {
    const top = width * (0.15 + 0.7 * (index + hash(index, seed + 1) * 0.6) / count);
    const lean = 110 + Math.sin(timeMs / 3_500 + index * 1.7 + seed) * 30;
    const spread = 34 + hash(index, seed + 2) * 30;
    const level = strength * (0.2 + 0.05 * Math.sin(timeMs / 1_300 + index));
    for (const [widthScale, share] of [[1, 0.5], [0.62, 0.55], [0.3, 0.6]] as const) {
      const gradient = context.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, withAlpha(toneColors[tone], level * share));
      gradient.addColorStop(1, withAlpha(toneColors[tone], 0));
      context.fillStyle = gradient;
      context.beginPath();
      context.moveTo(top - 6 * widthScale, 0);
      context.lineTo(top + 6 * widthScale, 0);
      context.lineTo(top + lean + spread * widthScale, height);
      context.lineTo(top + lean - spread * widthScale, height);
      context.closePath();
      context.fill();
    }
  }
  context.restore();
}

/**
 * 雾：三团压扁的柔和椭圆沿画面下半部缓缓横向漂移，用来压低画面对比、加深纵深感。
 *
 * @param context - 舞台上下文。
 * @param timeMs - 当前时间。
 * @param tone - 色调。
 * @param strength - 强度 0–1。
 * @returns 不返回值。
 */
export function drawFog(context: CanvasRenderingContext2D, timeMs: number, tone: AtmosphereTone, strength: number): void {
  for (let index = 0; index < 3; index += 1) {
    const center = ((timeMs * 0.006 * (1 + index * 0.4) + index * 220) % (width + 440)) - 220;
    context.save();
    context.translate(center, height * 0.72 + index * 12);
    context.scale(1, 0.35);
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 230);
    gradient.addColorStop(0, withAlpha(toneColors[tone], strength * 0.34));
    gradient.addColorStop(1, withAlpha(toneColors[tone], 0));
    context.fillStyle = gradient;
    context.fillRect(-230, -230, 460, 460);
    context.restore();
  }
}
