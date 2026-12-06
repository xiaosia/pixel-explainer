import { adaptivePalette, analyzeLight, mapToPalette } from "./cyber-light-analysis";
import { buildLightLayers, type LightLayers } from "./cyber-lighting";

/** 赛博主题色板：深蓝青暗部、洋红青色霓虹、暖橙点缀、K 线红绿。 */
export const cyberColors = {
  ink: "#05070f", navy: "#0b1020", deep: "#141a33", steel: "#2b3d6b",
  cyan: "#36d1d1", ice: "#9ff6f2", magenta: "#ff3fb4", pink: "#ff9be0",
  orange: "#ffa64d", gold: "#ffd28a", green: "#2fbf71", red: "#e0414f", white: "#e9ecf5",
} as const;

/** 背景美术像素网格与放大倍数：504×284，每个美术像素一个逻辑像素（1080p 下 4 像素），比舞台略大以便平移镜头。 */
export const backgroundGrid = { width: 504, height: 284, scale: 1 } as const;

/** 背景在世界坐标中的左上角（比舞台略大，便于平移镜头）。 */
export const backgroundOrigin = { x: -12, y: -7 } as const;
/** 背景自适应色板的颜色数。 */
const paletteSize = 40;

/** 一张背景：正常与霓虹熄灭两个版本（用于逐格闪烁），以及配套的光照图层。 */
export interface CyberBackground {
  normal: HTMLCanvasElement;
  dimmed: HTMLCanvasElement;
  blurred: HTMLCanvasElement;
  /** 浅景深版本：轻度虚化并略微压暗，镜头推近角色时叠在背景上。 */
  soft: HTMLCanvasElement;
  layers: LightLayers;
}

/**
 * 把 AI 背景压成粗像素：面积采样缩小，按图片自身颜色提取色板并无抖动量化，再整数倍放大；
 * 同时生成霓虹熄灭版本，并分析主光生成泛光、光锥与明暗图层。
 *
 * @param image - 已解码的背景图片。
 * @returns 正常与熄灭两个版本的背景画布。
 */
export function pixelateCyberBackground(image: HTMLImageElement): CyberBackground {
  const { width, height, scale } = backgroundGrid;
  const small = canvas(width, height);
  const context = small.getContext("2d", { willReadFrequently: true })!;
  const ratio = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, (width - image.naturalWidth * ratio) / 2, (height - image.naturalHeight * ratio) / 2,
    image.naturalWidth * ratio, image.naturalHeight * ratio);
  const pixels = context.getImageData(0, 0, width, height);
  mapToPalette(pixels, adaptivePalette(pixels.data, paletteSize));
  context.putImageData(pixels, 0, 0);
  const dimmedSmall = canvas(width, height);
  dimmedSmall.getContext("2d")!.putImageData(dimNeon(pixels), 0, 0);
  const layers = buildLightLayers(small, scale, analyzeLight(pixels, scale, backgroundOrigin));
  const normal = upscale(small, scale);
  return { normal, dimmed: upscale(dimmedSmall, scale), blurred: blurDark(normal), soft: blurred(normal, "blur(1.6px) brightness(0.82)"), layers };
}

/**
 * 没有背景图时的兜底：分层深蓝渐变。
 *
 * @returns 正常与熄灭相同的背景。
 */
export function fallbackCyberBackground(): CyberBackground {
  const { width, height, scale } = backgroundGrid;
  const small = canvas(width, height);
  const context = small.getContext("2d")!;
  ["#05070f", "#0b1020", "#141a33", "#1f2a4d"].forEach((color, band) => {
    context.fillStyle = color;
    context.fillRect(0, Math.round(band * height / 4), width, Math.ceil(height / 4));
  });
  const normal = upscale(small, scale);
  const light = { x: 240, y: 30, color: [120, 200, 230] as const, ambient: [20, 26, 51] as const, side: 1 as const };
  return { normal, dimmed: normal, blurred: blurDark(normal), soft: normal, layers: buildLightLayers(small, scale, light) };
}

/**
 * 基于整数输入的确定性伪随机数，代替 Math.random 保证同一时间同一画面。
 *
 * @param a - 第一个整数种子。
 * @param b - 第二个整数种子。
 * @returns 0 到 1 之间的伪随机数。
 */
export function hash(a: number, b = 0): number {
  let value = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

/**
 * 生成霓虹熄灭版本：把高饱和的亮色像素压暗。
 *
 * @param source - 量化后的背景像素。
 * @returns 新的像素数据。
 */
function dimNeon(source: ImageData): ImageData {
  const copy = new ImageData(new Uint8ClampedArray(source.data), source.width, source.height);
  const { data } = copy;
  for (let index = 0; index < data.length; index += 4) {
    const max = Math.max(data[index]!, data[index + 1]!, data[index + 2]!);
    const min = Math.min(data[index]!, data[index + 1]!, data[index + 2]!);
    if (max < 150 || max - min < 110) continue;
    for (let channel = 0; channel < 3; channel += 1) data[index + channel] = Math.round(data[index + channel]! * 0.6);
  }
  return copy;
}

/**
 * 特写用的背景：模糊并压暗，让前景道具成为唯一主体。
 *
 * @param source - 放大后的背景。
 * @returns 新画布。
 */
function blurDark(source: HTMLCanvasElement): HTMLCanvasElement {
  return blurred(source, "blur(5px) brightness(0.45) saturate(0.8)");
}

/**
 * 按滤镜生成背景的虚化副本。
 *
 * @param source - 放大后的背景。
 * @param filter - CSS 滤镜。
 * @returns 新画布。
 */
function blurred(source: HTMLCanvasElement, filter: string): HTMLCanvasElement {
  const target = canvas(source.width, source.height);
  const context = target.getContext("2d")!;
  context.filter = filter;
  context.drawImage(source, 0, 0);
  return target;
}

/**
 * 最近邻整数倍放大。
 *
 * @param source - 小画布。
 * @param scale - 放大倍数。
 * @returns 放大后的画布。
 */
function upscale(source: HTMLCanvasElement, scale: number): HTMLCanvasElement {
  const target = canvas(source.width * scale, source.height * scale);
  const context = target.getContext("2d", { willReadFrequently: true })!;
  context.imageSmoothingEnabled = false;
  context.drawImage(source, 0, 0, target.width, target.height);
  return target;
}

/**
 * 创建画布。
 *
 * @param width - 宽度。
 * @param height - 高度。
 * @returns 新画布。
 */
export function canvas(width: number, height: number): HTMLCanvasElement {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  return element;
}
