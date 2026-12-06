import type { AtmosphereTone } from "@foundation/contracts";
import { hash } from "./cyber-palette";

const width = 480;
const height = 270;

/** 氛围光效的色调到颜色：舞台色板里的霓虹色，加暖光与冷光两个调色用的色调。 */
export const toneColors: Record<AtmosphereTone, string> = {
  cyan: "#36d1d1", ice: "#9ff6f2", magenta: "#ff3fb4", pink: "#ff9be0", orange: "#ffa64d", gold: "#ffd28a",
  green: "#5af08c", red: "#e0414f", white: "#e9ecf5", warm: "#ffb86b", cold: "#6aa8ff",
};

type Context = CanvasRenderingContext2D;

/**
 * 雪：每片的位置由序号、种子与时间决定，缓缓下落并左右飘，少数是两像素的大雪片。
 *
 * @param context - 舞台上下文。
 * @param timeMs - 当前时间。
 * @param seed - 场景种子，让不同场景的雪不同。
 * @param count - 雪片数量。
 * @param tone - 色调。
 * @returns 不返回值。
 */
export function drawSnow(context: Context, timeMs: number, seed: number, count: number, tone: AtmosphereTone): void {
  context.fillStyle = toneColors[tone];
  for (let index = 0; index < count; index += 1) {
    const speed = 0.02 + hash(index, seed + 1) * 0.025;
    const y = Math.floor((hash(index, seed + 2) * height + timeMs * speed) % (height + 10)) - 5;
    const x = Math.floor(hash(index, seed + 3) * width + Math.sin(timeMs / 900 + index) * 6);
    const size = hash(index, seed + 4) > 0.75 ? 2 : 1;
    context.globalAlpha = 0.55 + 0.4 * hash(index, seed + 5);
    context.fillRect(x, y, size, size);
  }
  context.globalAlpha = 1;
}

/**
 * 飘尘：很慢地漂浮的微粒，亮度分四档轮流闪烁，像灯光里的灰尘。
 *
 * @param context - 舞台上下文。
 * @param timeMs - 当前时间。
 * @param seed - 场景种子。
 * @param count - 微粒数量。
 * @param tone - 色调。
 * @returns 不返回值。
 */
export function drawDust(context: Context, timeMs: number, seed: number, count: number, tone: AtmosphereTone): void {
  context.fillStyle = toneColors[tone];
  for (let index = 0; index < count; index += 1) {
    const speed = 0.006 + hash(index, seed + 1) * 0.008;
    const y = height - Math.floor((hash(index, seed + 2) * height + timeMs * speed) % height);
    const x = Math.floor(hash(index, seed + 3) * width + Math.sin(timeMs / 1_300 + index * 2) * 9);
    context.globalAlpha = Math.floor((Math.sin(timeMs / 700 + index * 3) + 1) * 1.99) / 4 + 0.25;
    const size = hash(index, seed + 4) > 0.7 ? 2 : 1;
    context.fillRect(x, y, size, size);
  }
  context.globalAlpha = 1;
}

/**
 * 萤火虫：绕着各自的中心慢慢画李萨如曲线，亮度忽明忽暗，亮时带一圈淡淡的光晕。
 *
 * @param context - 舞台上下文。
 * @param timeMs - 当前时间。
 * @param seed - 场景种子。
 * @param count - 萤火虫数量。
 * @param tone - 色调。
 * @returns 不返回值。
 */
export function drawFireflies(context: Context, timeMs: number, seed: number, count: number, tone: AtmosphereTone): void {
  context.save();
  context.globalCompositeOperation = "lighter";
  context.fillStyle = toneColors[tone];
  for (let index = 0; index < count; index += 1) {
    const x = Math.floor(hash(index, seed + 1) * width + Math.sin(timeMs / 1_100 + index) * 18 + Math.cos(timeMs / 1_700 + index * 2) * 10);
    const y = Math.floor(hash(index, seed + 2) * height * 0.8 + 20 + Math.cos(timeMs / 900 + index * 1.7) * 12);
    const blink = (Math.sin(timeMs / 500 + index * 5) + 1) / 2;
    context.globalAlpha = 0.16 * blink;
    context.fillRect(x - 3, y - 3, 8, 8);
    context.globalAlpha = 0.3 * blink;
    context.fillRect(x - 1, y - 1, 4, 4);
    context.globalAlpha = 0.5 + 0.5 * blink;
    context.fillRect(x, y, 2, 2);
  }
  context.restore();
}

/**
 * 火星：从画面下方升起的小火星，边升边左右摇摆，越高越淡，起初是两像素。
 *
 * @param context - 舞台上下文。
 * @param timeMs - 当前时间。
 * @param seed - 场景种子。
 * @param count - 火星数量。
 * @param tone - 色调。
 * @returns 不返回值。
 */
export function drawEmbers(context: Context, timeMs: number, seed: number, count: number, tone: AtmosphereTone): void {
  context.save();
  context.globalCompositeOperation = "lighter";
  context.fillStyle = toneColors[tone];
  for (let index = 0; index < count; index += 1) {
    const period = 2_600 + hash(index, seed + 1) * 1_800;
    const phase = (timeMs / period + hash(index, seed + 2)) % 1;
    const x = Math.floor(hash(index, seed + 3) * width + Math.sin(phase * 9 + index) * 10);
    const y = Math.floor(height - phase * height * 0.9);
    context.globalAlpha = Math.max(0, 1 - phase) * 0.9;
    const size = phase < 0.3 ? 2 : 1;
    context.fillRect(x, y, size, size);
  }
  context.restore();
}

/**
 * 数字雨：一列列向下掉的方块，头部发白、尾巴逐格变淡，列的位置对齐到网格。
 *
 * @param context - 舞台上下文。
 * @param timeMs - 当前时间。
 * @param seed - 场景种子。
 * @param count - 列数。
 * @param tone - 色调。
 * @returns 不返回值。
 */
export function drawDigital(context: Context, timeMs: number, seed: number, count: number, tone: AtmosphereTone): void {
  for (let index = 0; index < count; index += 1) {
    const x = Math.floor(hash(index, seed + 1) * (width / 6)) * 6;
    const speed = 0.08 + hash(index, seed + 2) * 0.12;
    const head = (hash(index, seed + 3) * height * 2 + timeMs * speed) % (height * 1.6) - 20;
    for (let step = 0; step < 7; step += 1) {
      const y = Math.floor(head - step * 6);
      if (y < -4 || y > height) continue;
      context.globalAlpha = (1 - step / 7) * 0.85;
      context.fillStyle = step === 0 ? toneColors.white : toneColors[tone];
      context.fillRect(x, y, 3, 4);
      if (hash(index * 7 + step, Math.floor(timeMs / 120) + seed) > 0.6) context.fillRect(x + 1, y + 1, 1, 2);
    }
  }
  context.globalAlpha = 1;
}
