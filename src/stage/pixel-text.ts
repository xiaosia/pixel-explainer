/** 像素文字绘制参数。 */
export interface PixelTextStyle {
  size: number;
  color: string;
  outline: string | null;
}

const fontFamily = "\"Noto Sans SC\"";
const spriteCache = new Map<string, HTMLCanvasElement>();

/**
 * 生成去抗锯齿的像素文字贴图：阈值化字形，再按 8 邻域补一圈描边。
 *
 * @param text - 要绘制的单行文本。
 * @param style - 字号、颜色与可选描边色。
 * @returns 可直接贴到舞台的贴图；同一参数总是返回同一贴图。
 */
export function pixelTextSprite(text: string, style: PixelTextStyle): HTMLCanvasElement {
  const key = `${style.size}|${style.color}|${style.outline}|${text}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.font = `${style.size}px ${fontFamily}`;
  canvas.width = Math.max(1, Math.ceil(context.measureText(text).width) + 2);
  canvas.height = style.size + 4;
  context.font = `${style.size}px ${fontFamily}`;
  context.textBaseline = "top";
  context.fillStyle = "#ffffff";
  context.fillText(text, 1, 1);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  context.putImageData(paintGlyphs(image, style), 0, 0);
  spriteCache.set(key, canvas);
  return canvas;
}

/**
 * 在舞台上绘制像素文字。
 *
 * @param context - 舞台画布上下文。
 * @param text - 单行文本。
 * @param x - 左上角横坐标。
 * @param y - 左上角纵坐标。
 * @param style - 字号、颜色与描边。
 * @returns 文字贴图宽度，便于排版下一段。
 */
export function drawPixelText(context: CanvasRenderingContext2D, text: string, x: number, y: number,
  style: PixelTextStyle): number {
  const sprite = pixelTextSprite(text, style);
  context.drawImage(sprite, Math.round(x), Math.round(y));
  return sprite.width - 2;
}

/**
 * 把抗锯齿字形转为硬边像素并上色、描边。
 *
 * @param image - 白色字形的 RGBA 数据。
 * @param style - 目标颜色与描边色。
 * @returns 处理后的同一 ImageData。
 */
function paintGlyphs(image: ImageData, style: PixelTextStyle): ImageData {
  const { data, width, height } = image;
  const fill = data.map((_, index) => index % 4 === 3 && data[index]! >= 120 ? 1 : 0);
  const color = parseCss(style.color);
  const outline = style.outline ? parseCss(style.outline) : null;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const solid = fill[index + 3] === 1;
      const edge = !solid && outline && hasNeighbor(fill, width, height, x, y);
      const target = solid ? color : edge ? outline : null;
      data[index] = target?.[0] ?? 0;
      data[index + 1] = target?.[1] ?? 0;
      data[index + 2] = target?.[2] ?? 0;
      data[index + 3] = target ? 255 : 0;
    }
  }
  return image;
}

/**
 * 判断像素的 8 邻域内是否有字形像素。
 *
 * @param fill - 每像素第 4 通道标记字形的数组。
 * @param width - 贴图宽度。
 * @param height - 贴图高度。
 * @param x - 当前横坐标。
 * @param y - 当前纵坐标。
 * @returns 邻域内存在字形像素时返回 true。
 */
function hasNeighbor(fill: Uint8ClampedArray, width: number, height: number, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && fill[(ny * width + nx) * 4 + 3] === 1) return true;
    }
  }
  return false;
}

/**
 * 解析 #rrggbb 或 rgb(r,g,b) 颜色。
 *
 * @param css - 颜色字符串。
 * @returns RGB 三元组；无法解析时返回白色。
 */
function parseCss(css: string): [number, number, number] {
  const hex = /^#([0-9a-f]{6})$/iu.exec(css);
  if (hex) {
    const value = Number.parseInt(hex[1]!, 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }
  const rgb = /^rgb\((\d+),(\d+),(\d+)\)$/u.exec(css.replace(/\s/gu, ""));
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : [255, 255, 255];
}
