/** RGB 三元组。 */
export type Rgb = readonly [number, number, number];

/** 所有题材共用的基础像素色板，保证不同来源的背景压到同一质感。 */
const basePalette: readonly string[] = [
  "#0b0d18", "#1b1f33", "#2c3350", "#3f4a6e", "#5b6b94", "#8a9bc0", "#c3cfe4", "#f4f1e8",
  "#24170f", "#4a2e1c", "#7a4b2a", "#a8703f", "#d6a565", "#f2d39a",
  "#1c3324", "#2f5a3a", "#4f8a4f", "#8cc06a",
  "#3a1424", "#6e2234", "#a8343d", "#d9583f", "#f08a4b", "#f7c548",
  "#1d4a5c", "#2f7f8f", "#5fb8b0",
];

/** 4×4 Bayer 有序抖动矩阵，取值 0 到 15。 */
const bayer4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

/**
 * 把 #rrggbb 解析为 RGB。
 *
 * @param hex - 已校验的六位十六进制颜色。
 * @returns RGB 三元组。
 */
export function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/**
 * 按比例调暗或调亮颜色，用于像素阴影与高光。
 *
 * @param hex - 原始颜色。
 * @param factor - 小于 1 调暗，大于 1 调亮。
 * @returns 新的 CSS 颜色。
 */
export function shade(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex).map((channel) => Math.min(255, Math.round(channel * factor)));
  return `rgb(${r},${g},${b})`;
}

/**
 * 组合基础色板与单期色调，作为背景量化目标。
 *
 * @param extra - 单期色调中的颜色。
 * @returns 去重后的 RGB 色板。
 */
export function buildQuantizePalette(extra: readonly string[]): Rgb[] {
  return [...new Set([...basePalette, ...extra])].map(hexToRgb);
}

/**
 * 把图像像素量化到固定色板，并叠加轻度有序抖动和整体压暗，保证背景不抢前景。
 *
 * @param image - 已缩放到舞台分辨率的 RGBA 数据，原地修改。
 * @param palette - 量化目标色板。
 * @param dim - 量化前的亮度系数。
 * @returns 不返回值。
 */
export function quantizeImage(image: ImageData, palette: readonly Rgb[], dim: number): void {
  const { data, width } = image;
  for (let index = 0; index < data.length; index += 4) {
    const pixel = index / 4;
    const threshold = (bayer4[(pixel % width & 3) + ((Math.floor(pixel / width) & 3) << 2)]! / 16 - 0.5) * 18;
    const color = nearest(palette, data[index]! * dim + threshold,
      data[index + 1]! * dim + threshold, data[index + 2]! * dim + threshold);
    data[index] = color[0];
    data[index + 1] = color[1];
    data[index + 2] = color[2];
    data[index + 3] = 255;
  }
}

/**
 * 查找感知加权距离最近的色板颜色。
 *
 * @param palette - 候选颜色。
 * @param r - 红色通道。
 * @param g - 绿色通道。
 * @param b - 蓝色通道。
 * @returns 最接近的色板颜色。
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
