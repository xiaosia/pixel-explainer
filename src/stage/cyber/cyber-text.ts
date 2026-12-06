import { canvas } from "./cyber-palette";

/** 赛博文字样式：字族、字号、字重、颜色、描边色与描边粗细。 */
export interface CyberTextStyle {
  font: "sans" | "mono";
  size: number;
  weight?: number;
  color: string;
  outline: string | null;
  outlineWidth?: number;
}

const families = { sans: "\"Noto Sans SC\"", mono: "\"Geist Mono\", \"Noto Sans SC\"" } as const;
const cache = new Map<string, HTMLCanvasElement>();

/**
 * 生成去抗锯齿、可加粗描边的像素文字贴图；同一参数只生成一次。
 *
 * @param text - 单行文本。
 * @param style - 文字样式。
 * @returns 文字贴图，四周各留描边宽度的边距。
 */
export function cyberText(text: string, style: CyberTextStyle): HTMLCanvasElement {
  const key = JSON.stringify([text, style]);
  const cached = cache.get(key);
  if (cached) return cached;
  const pad = style.outline ? style.outlineWidth ?? 1 : 0;
  const font = `${style.weight ?? 400} ${style.size}px ${families[style.font]}`;
  const measure = canvas(1, 1).getContext("2d")!;
  measure.font = font;
  const sprite = canvas(Math.ceil(measure.measureText(text).width) + pad * 2 + 1, style.size + 3 + pad * 2);
  const context = sprite.getContext("2d", { willReadFrequently: true })!;
  context.font = font;
  context.textBaseline = "top";
  context.fillStyle = "#fff";
  context.fillText(text, pad, pad + 1);
  const image = context.getImageData(0, 0, sprite.width, sprite.height);
  const solid = Array.from({ length: sprite.width * sprite.height }, (_, index) => image.data[index * 4 + 3]! >= 120);
  const fill = rgb(style.color);
  const edge = style.outline ? rgb(style.outline) : null;
  for (let y = 0; y < sprite.height; y += 1) {
    for (let x = 0; x < sprite.width; x += 1) {
      const index = y * sprite.width + x;
      const color = solid[index] ? fill : edge && near(solid, sprite.width, sprite.height, x, y, pad) ? edge : null;
      image.data.set(color ? [...color, 255] : [0, 0, 0, 0], index * 4);
    }
  }
  context.putImageData(image, 0, 0);
  cache.set(key, sprite);
  return sprite;
}

/**
 * 绘制文字，支持左、中、右对齐。
 *
 * @param context - 舞台上下文。
 * @param text - 单行文本。
 * @param x - 对齐点横坐标。
 * @param y - 顶部纵坐标。
 * @param style - 文字样式。
 * @param align - 对齐方式。
 * @returns 文字贴图宽度。
 */
export function drawCyberText(context: CanvasRenderingContext2D, text: string, x: number, y: number,
  style: CyberTextStyle, align: "left" | "center" | "right" = "left"): number {
  const sprite = cyberText(text, style);
  const left = align === "center" ? x - sprite.width / 2 : align === "right" ? x - sprite.width : x;
  context.drawImage(sprite, Math.round(left), Math.round(y));
  return sprite.width;
}

/**
 * 判断像素在给定半径的方形邻域内是否有字形。
 *
 * @param solid - 字形掩码。
 * @param width - 贴图宽度。
 * @param height - 贴图高度。
 * @param x - 横坐标。
 * @param y - 纵坐标。
 * @param radius - 描边宽度。
 * @returns 邻域内有字形时返回 true。
 */
function near(solid: boolean[], width: number, height: number, x: number, y: number, radius: number): boolean {
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && solid[ny * width + nx]) return true;
    }
  }
  return false;
}

/**
 * 解析 #rrggbb。
 *
 * @param hex - 颜色。
 * @returns RGB 三元组。
 */
function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** 不能出现在行首的标点（留在上一行末尾）与不能出现在行尾的标点（移到下一行开头）。 */
const noLineStart = new Set([..."，。！？；：、）」』”’》…—,.!?;:)%"]);
const noLineEnd = new Set([..."（「『“‘《([$¥"]);

/**
 * 把文字折成均衡的多行：先算出需要的行数再平均分配，避免最后一行只剩一两个字；
 * 行满时优先在最后三个字内的标点后断开；标点遵守中文禁则，连续的字母数字不拆开（按约 0.6 个汉字宽计算）。
 *
 * @param text - 原文。
 * @param perLine - 每行最多容纳的汉字数。
 * @returns 各行文字。
 */
export function wrapText(text: string, perLine: number): string[] {
  const tokens = text.trim().match(/[A-Za-z0-9.%$¥+\-]+|./gsu) ?? [];
  const width = (token: string) => token.length > 1 || /[A-Za-z0-9.%$¥+\-]/u.test(token) ? Math.ceil(token.length * 0.6) : 1;
  const total = tokens.reduce((sum, token) => sum + width(token), 0);
  if (total <= perLine) return tokens.length ? [tokens.join("")] : [];
  const target = Math.ceil(total / Math.ceil(total / perLine));
  const lines: string[][] = [[]];
  let used = 0;
  tokens.forEach((token, index) => {
    const line = lines.at(-1)!;
    const size = width(token);
    const full = used + size > target && line.length > 0;
    if (full && !noLineStart.has(token)) {
      let pause = -1;
      for (let position = line.length - 2; position >= Math.max(0, line.length - 3); position -= 1) {
        if (noLineStart.has(line[position]!)) { pause = position; break; }
      }
      const carried = pause >= 0 ? line.splice(pause + 1) : noLineEnd.has(line.at(-1) ?? "") ? [line.pop()!] : [];
      lines.push([...carried, token]);
      used = carried.reduce((sum, item) => sum + width(item), 0) + size;
    } else {
      line.push(token);
      used += size;
    }
    if (index === tokens.length - 1 && lines.length > 1 && used <= 1 && lines.at(-2)!.length > 2) {
      lines.at(-1)!.unshift(lines.at(-2)!.pop()!);
    }
  });
  return lines.map((line) => line.join("")).filter(Boolean);
}
