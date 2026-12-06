import type { PixelEpisodePalette } from "@foundation/contracts";
import { buildQuantizePalette, quantizeImage, shade } from "./pixel-colors";

/** 背景量化前的亮度系数，给前景组件和字幕留出对比度。 */
const backgroundDim = 0.78;

/**
 * 把 AI 生成的任意分辨率背景压成舞台尺寸的像素画：面积采样缩小、居中裁切、量化到统一色板。
 *
 * @param image - 已解码的背景图片。
 * @param width - 舞台逻辑宽度。
 * @param height - 舞台逻辑高度。
 * @param palette - 单期色调，参与量化色板。
 * @returns 只在加载时生成一次的背景画布。
 */
export function pixelateBackground(image: HTMLImageElement, width: number, height: number,
  palette: PixelEpisodePalette): HTMLCanvasElement {
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  const pixels = context.getImageData(0, 0, width, height);
  quantizeImage(pixels, buildQuantizePalette(Object.values(palette)), backgroundDim);
  context.putImageData(pixels, 0, 0);
  return canvas;
}

/**
 * 没有背景资产时用代码绘制通用演播室：分层天色、后墙窗格、地板与踢脚线。
 *
 * @param width - 舞台逻辑宽度。
 * @param height - 舞台逻辑高度。
 * @param palette - 单期色调。
 * @returns 只在加载时生成一次的背景画布。
 */
export function drawStudioBackground(width: number, height: number, palette: PixelEpisodePalette): HTMLCanvasElement {
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const floorTop = Math.round(height * 0.72);
  for (let band = 0; band < 6; band += 1) {
    context.fillStyle = shade(palette.sky, 0.55 + band * 0.08);
    context.fillRect(0, Math.round(floorTop * band / 6), width, Math.ceil(floorTop / 6));
  }
  context.fillStyle = shade(palette.sky, 0.42);
  for (let column = 0; column < 5; column += 1) {
    const x = 24 + column * 92;
    context.fillRect(x, 26, 64, 92);
    context.fillStyle = shade(palette.sky, 0.95);
    context.fillRect(x + 4, 30, 26, 40);
    context.fillRect(x + 34, 30, 26, 40);
    context.fillRect(x + 4, 74, 26, 40);
    context.fillRect(x + 34, 74, 26, 40);
    context.fillStyle = shade(palette.sky, 0.42);
  }
  context.fillStyle = palette.floor;
  context.fillRect(0, floorTop, width, height - floorTop);
  context.fillStyle = shade(palette.floor, 1.25);
  context.fillRect(0, floorTop, width, 2);
  context.fillStyle = shade(palette.floor, 0.8);
  for (let x = 0; x < width; x += 32) context.fillRect(x, floorTop + 2, 1, height - floorTop);
  return canvas;
}

/**
 * 创建固定尺寸的离屏画布。
 *
 * @param width - 画布宽度。
 * @param height - 画布高度。
 * @returns 新画布。
 */
function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
