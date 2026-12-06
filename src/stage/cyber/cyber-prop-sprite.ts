import type { Rgb } from "../pixel-colors";
import { adaptivePalette } from "./cyber-light-analysis";
import { canvas, cyberColors } from "./cyber-palette";
import { spriteOutline } from "./cyber-sprite-pixelate";

/** 道具贴图的最大美术像素边长。 */
const maxArtSize = 56;

/** 背景扣除的颜色容差（RGB 欧氏距离）。 */
const keyTolerance = 60;

/** 道具自适应色板的颜色数。 */
const paletteSize = 24;

/**
 * 把 AI 生成的道具图加工成像素贴图：自带透明背景时直接用透明通道，否则从四周扣掉纯色背景并去掉边缘溢色；
 * 然后裁到主体、缩成粗像素、按自身颜色提取色板量化并加描边。
 *
 * @param image - 已解码的道具图片（主体居中，透明或纯色背景）。
 * @returns 每格一个美术像素、带透明背景的贴图。
 */
export function buildPropSprite(image: HTMLImageElement): HTMLCanvasElement {
  const ratio = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
  const work = canvas(Math.round(image.naturalWidth * ratio), Math.round(image.naturalHeight * ratio));
  const context = work.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, work.width, work.height);
  const pixels = context.getImageData(0, 0, work.width, work.height);
  if (!hasTransparency(pixels)) keyOutBackground(pixels);
  context.putImageData(pixels, 0, 0);
  const box = opaqueBounds(pixels);
  if (!box) return placeholderSprite();
  const fit = Math.min(maxArtSize / box.width, maxArtSize / box.height, 1);
  const art = canvas(Math.max(1, Math.round(box.width * fit)) + 2, Math.max(1, Math.round(box.height * fit)) + 2);
  const artContext = art.getContext("2d", { willReadFrequently: true })!;
  artContext.imageSmoothingQuality = "high";
  artContext.drawImage(work, box.x, box.y, box.width, box.height, 1, 1, art.width - 2, art.height - 2);
  const result = artContext.getImageData(0, 0, art.width, art.height);
  posterize(result);
  artContext.putImageData(result, 0, 0);
  return art;
}

/**
 * 没有道具图时的占位贴图：全息虚线框加问号。
 *
 * @returns 20×20 占位贴图。
 */
export function placeholderSprite(): HTMLCanvasElement {
  const sprite = canvas(20, 20);
  const context = sprite.getContext("2d")!;
  context.fillStyle = cyberColors.navy;
  context.fillRect(1, 1, 18, 18);
  context.fillStyle = cyberColors.cyan;
  for (let step = 1; step < 19; step += 3) { context.fillRect(step, 0, 2, 1); context.fillRect(step, 19, 2, 1); context.fillRect(0, step, 1, 2); context.fillRect(19, step, 1, 2); }
  for (const [x, y, w, h] of [[7, 5, 6, 2], [11, 7, 2, 2], [9, 9, 2, 3], [9, 13, 2, 2]]) context.fillRect(x!, y!, w!, h!);
  return sprite;
}

/**
 * 图片是否已经带透明背景：四角中有任意一个几乎全透明。
 *
 * @param image - 像素数据。
 * @returns 带透明背景时返回 true。
 */
function hasTransparency(image: ImageData): boolean {
  const { data, width, height } = image;
  return [0, width - 1, (height - 1) * width, height * width - 1].some((pixel) => data[pixel * 4 + 3]! < 16);
}

/**
 * 从图像四边出发泛洪，扣除与四角平均色相近的连通背景。
 *
 * @param image - 原地修改的像素数据。
 * @returns 不返回值。
 */
function keyOutBackground(image: ImageData): void {
  const { data, width, height } = image;
  const corners = [0, width - 1, (height - 1) * width, height * width - 1];
  const key = [0, 1, 2].map((channel) => corners.reduce((sum, pixel) => sum + data[pixel * 4 + channel]!, 0) / 4);
  const visited = new Uint8Array(width * height);
  const stack: number[] = [];
  for (let x = 0; x < width; x += 1) stack.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y += 1) stack.push(y * width, y * width + width - 1);
  while (stack.length) {
    const pixel = stack.pop()!;
    if (visited[pixel]) continue;
    visited[pixel] = 1;
    const index = pixel * 4;
    const distance = Math.hypot(data[index]! - key[0]!, data[index + 1]! - key[1]!, data[index + 2]! - key[2]!);
    if (distance > keyTolerance) {
      despill(data, index, key);
      continue;
    }
    data[index + 3] = 0;
    const x = pixel % width;
    if (x > 0) stack.push(pixel - 1);
    if (x < width - 1) stack.push(pixel + 1);
    if (pixel >= width) stack.push(pixel - width);
    if (pixel < width * (height - 1)) stack.push(pixel + width);
  }
}

/**
 * 计算不透明像素的外接矩形。
 *
 * @param image - 像素数据。
 * @returns 外接矩形；全透明时返回 null。
 */
function opaqueBounds(image: ImageData): { x: number; y: number; width: number; height: number } | null {
  let left = image.width; let top = image.height; let right = -1; let bottom = -1;
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      if (image.data[(y * image.width + x) * 4 + 3]! < 128) continue;
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/**
 * 透明度二值化、不透明像素量化到从道具自身提取的色板，并在主体外围补一圈与图片角色相同的纯黑描边。
 *
 * @param image - 原地修改的像素数据。
 * @returns 不返回值。
 */
function posterize(image: ImageData): void {
  const { data, width, height } = image;
  const solid = new Uint8Array(width * height);
  const opaque: number[] = [];
  for (let index = 0; index < data.length; index += 4) if (data[index + 3]! >= 110) opaque.push(data[index]!, data[index + 1]!, data[index + 2]!, 255);
  const palette = opaque.length ? adaptivePalette(new Uint8ClampedArray(opaque), paletteSize) : [[128, 128, 128] as const];
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const index = pixel * 4;
    if (data[index + 3]! < 110) { data[index + 3] = 0; continue; }
    solid[pixel] = 1;
    const color = nearest(palette, data[index]!, data[index + 1]!, data[index + 2]!);
    data.set([color[0], color[1], color[2], 255], index);
  }
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    if (solid[pixel]) continue;
    const x = pixel % width;
    const touches = (x > 0 && solid[pixel - 1]) || (x < width - 1 && solid[pixel + 1])
      || (pixel >= width && solid[pixel - width]) || (pixel < width * (height - 1) && solid[pixel + width]);
    if (touches) data.set([...spriteOutline, 255], pixel * 4);
  }
}

/**
 * 查找最接近的色板颜色。
 *
 * @param palette - 色板。
 * @param r - 红。
 * @param g - 绿。
 * @param b - 蓝。
 * @returns 色板颜色。
 */
function nearest(palette: readonly Rgb[], r: number, g: number, b: number): Rgb {
  let best = palette[0]!;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const color of palette) {
    const distance = 3 * (color[0] - r) ** 2 + 4 * (color[1] - g) ** 2 + 2 * (color[2] - b) ** 2;
    if (distance < bestDistance) { best = color; bestDistance = distance; }
  }
  return best;
}

/**
 * 去掉紧挨背景的主体像素里混入的背景色（如绿幕留下的绿边）：背景是鲜艳的颜色时，把它最强的通道压到另外两个通道的较大值。
 *
 * @param data - 像素数据。
 * @param index - 像素起始下标。
 * @param key - 背景色。
 * @returns 不返回值。
 */
function despill(data: Uint8ClampedArray, index: number, key: readonly number[]): void {
  if (Math.max(...key) - Math.min(...key) < 80) return;
  const channel = key.indexOf(Math.max(...key));
  const others = [0, 1, 2].filter((item) => item !== channel).map((item) => data[index + item]!);
  data[index + channel] = Math.min(data[index + channel]!, Math.max(...others));
}
