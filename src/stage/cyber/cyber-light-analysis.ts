import type { Rgb } from "../pixel-colors";

/** 场景主光：世界坐标中的位置、光色、环境色，以及光从哪一侧照来（-1 左、1 右）。 */
export interface SceneLight {
  x: number;
  y: number;
  color: Rgb;
  ambient: Rgb;
  side: 1 | -1;
}

/**
 * 用中位切分从图像自身提取色板：反复按最长颜色通道在中位数处切开像素盒，取每盒平均色。
 *
 * @param data - RGBA 像素。
 * @param count - 目标颜色数。
 * @returns 色板。
 */
export function adaptivePalette(data: Uint8ClampedArray, count: number): Rgb[] {
  const pixels: Rgb[] = [];
  for (let index = 0; index < data.length; index += 4) pixels.push([data[index]!, data[index + 1]!, data[index + 2]!]);
  let boxes: Rgb[][] = [pixels];
  while (boxes.length < count) {
    let pick = -1;
    let score = 0;
    boxes.forEach((box, index) => {
      if (box.length < 2) return;
      const value = Math.max(...[0, 1, 2].map((channel) => range(box, channel))) * Math.sqrt(box.length);
      if (value > score) { score = value; pick = index; }
    });
    if (pick < 0) break;
    const box = boxes[pick]!;
    const channel = [0, 1, 2].reduce((best, current) => range(box, current) > range(box, best) ? current : best, 0);
    const sorted = [...box].sort((left, right) => left[channel]! - right[channel]!);
    const middle = Math.floor(sorted.length / 2);
    boxes = [...boxes.slice(0, pick), sorted.slice(0, middle), sorted.slice(middle), ...boxes.slice(pick + 1)];
  }
  return boxes.map(average);
}

/**
 * 把像素映射到色板中最接近的颜色，不加抖动。
 *
 * @param image - 原地修改的像素。
 * @param palette - 色板。
 * @returns 不返回值。
 */
export function mapToPalette(image: ImageData, palette: readonly Rgb[]): void {
  const { data } = image;
  const cache = new Map<number, Rgb>();
  for (let index = 0; index < data.length; index += 4) {
    const key = (data[index]! >> 2) << 12 | (data[index + 1]! >> 2) << 6 | data[index + 2]! >> 2;
    let color = cache.get(key);
    if (!color) {
      let best = palette[0]!;
      let distance = Infinity;
      for (const candidate of palette) {
        const value = 3 * (candidate[0] - data[index]!) ** 2 + 4 * (candidate[1] - data[index + 1]!) ** 2 + 2 * (candidate[2] - data[index + 2]!) ** 2;
        if (value < distance) { distance = value; best = candidate; }
      }
      color = best;
      cache.set(key, color);
    }
    data[index] = color[0]; data[index + 1] = color[1]; data[index + 2] = color[2]; data[index + 3] = 255;
  }
}

/**
 * 找出场景主光：最亮 2% 像素的重心为光源位置，其平均色提亮后为光色，全图平均为环境色。
 *
 * @param image - 背景小图像素。
 * @param scale - 小图到世界坐标的放大倍数。
 * @param offset - 背景在世界坐标中的左上角。
 * @returns 主光。
 */
export function analyzeLight(image: ImageData, scale: number, offset: { x: number; y: number }): SceneLight {
  const { data, width, height } = image;
  const luma: number[] = [];
  for (let index = 0; index < data.length; index += 4) luma.push(0.3 * data[index]! + 0.59 * data[index + 1]! + 0.11 * data[index + 2]!);
  const threshold = [...luma].sort((left, right) => right - left)[Math.floor(luma.length * 0.02)] ?? 255;
  let sumX = 0, sumY = 0, count = 0;
  const bright: Rgb[] = [];
  luma.forEach((value, pixel) => {
    if (value < threshold) return;
    sumX += pixel % width; sumY += Math.floor(pixel / width); count += 1;
    bright.push([data[pixel * 4]!, data[pixel * 4 + 1]!, data[pixel * 4 + 2]!]);
  });
  const all: Rgb[] = [];
  for (let index = 0; index < data.length; index += 16) all.push([data[index]!, data[index + 1]!, data[index + 2]!]);
  const raw = average(bright);
  const peak = Math.max(1, ...raw);
  const color: Rgb = [Math.round(raw[0] / peak * 255), Math.round(raw[1] / peak * 255), Math.round(raw[2] / peak * 255)];
  const x = count ? sumX / count : width / 2;
  const y = count ? sumY / count : height / 3;
  return { x: offset.x + x * scale, y: offset.y + y * scale, color, ambient: average(all), side: x < width / 2 ? -1 : 1 };
}

/** 一组像素在某通道上的极差。 */
function range(box: readonly Rgb[], channel: number): number {
  let low = 255, high = 0;
  for (const pixel of box) { if (pixel[channel]! < low) low = pixel[channel]!; if (pixel[channel]! > high) high = pixel[channel]!; }
  return high - low;
}

/** 一组像素的平均色。 */
function average(box: readonly Rgb[]): Rgb {
  if (!box.length) return [128, 128, 128];
  const sum = box.reduce((total, pixel) => [total[0] + pixel[0], total[1] + pixel[1], total[2] + pixel[2]], [0, 0, 0]);
  return [Math.round(sum[0] / box.length), Math.round(sum[1] / box.length), Math.round(sum[2] / box.length)];
}
