import type { PixelUiKit, PixelUiShape } from "@foundation/contracts";

/** 各外形的角部轮廓：第 i 行从左右两侧缩进的像素数，上下对称；方块类外形没有缩进。 */
const profiles: Record<PixelUiShape, { large: number[]; small: number[] }> = {
  block: { large: [], small: [] },
  double: { large: [], small: [] },
  bracket: { large: [], small: [] },
  round: { large: [3, 1, 1], small: [1] },
  cut: { large: [5, 4, 3, 2, 1], small: [2, 1] },
};

/**
 * 求窗口的角部轮廓：小窗口（如图标框）用更小的圆角或切角，避免角吃掉内容。
 *
 * @param shape - 窗口外形。
 * @param width - 窗口宽度。
 * @param height - 窗口高度。
 * @returns 每行缩进像素数。
 */
export function shapeProfile(shape: PixelUiShape, width: number, height: number): number[] {
  const entry = profiles[shape];
  return Math.min(width, height) < 28 ? entry.small : entry.large;
}

/**
 * 用当前填充样式按角部轮廓填充矩形：角部逐行缩进，形成像素圆角或切角。
 *
 * @param context - 屏幕坐标上下文。
 * @param x - 左边界。
 * @param y - 顶边界。
 * @param width - 宽度。
 * @param height - 高度。
 * @param profile - 每行缩进像素数。
 * @returns 不返回值。
 */
export function fillProfile(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, profile: number[]): void {
  if (width <= 0 || height <= 0) return;
  const rows = Math.min(profile.length, Math.floor(height / 2));
  for (let row = 0; row < rows; row += 1) {
    const inset = profile[row]!;
    context.fillRect(x + inset, y + row, width - 2 * inset, 1);
    context.fillRect(x + inset, y + height - 1 - row, width - 2 * inset, 1);
  }
  context.fillRect(x, y + rows, width, height - 2 * rows);
}

/**
 * 按比例混合两个 #rrggbb 颜色。
 *
 * @param from - 起始颜色。
 * @param to - 目标颜色。
 * @param amount - 目标颜色所占比例 0–1。
 * @returns 混合后的 #rrggbb 颜色。
 */
function mixHex(from: string, to: string, amount: number): string {
  const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5].map((at) => Math.round(channel(from, at) + (channel(to, at) - channel(from, at)) * amount).toString(16).padStart(2, "0")).join("")}`;
}

const patterns = new Map<string, CanvasPattern | null>();

/**
 * 取一张小平铺图案：扫描线（隔行压暗）或网点（4×4 里两点提亮），按颜色缓存。
 *
 * @param context - 屏幕坐标上下文。
 * @param kind - 图案种类。
 * @param color - 图案颜色。
 * @returns 平铺图案；环境不支持时为 null。
 */
function texture(context: CanvasRenderingContext2D, kind: "scanline" | "dither", color: string): CanvasPattern | null {
  const key = `${kind}${color}`;
  if (!patterns.has(key)) {
    const tile = document.createElement("canvas");
    tile.width = kind === "scanline" ? 1 : 4;
    tile.height = kind === "scanline" ? 2 : 4;
    const paint = tile.getContext("2d")!;
    paint.fillStyle = color;
    if (kind === "scanline") paint.fillRect(0, 1, 1, 1);
    else { paint.fillRect(0, 0, 1, 1); paint.fillRect(2, 2, 1, 1); }
    patterns.set(key, context.createPattern(tile, "repeat"));
  }
  return patterns.get(key) ?? null;
}

/**
 * 绘制窗口底面：按界面库质感画纯色、半透明玻璃（带一道高光）、由浅到深四级分段渐变、扫描线或网点，再画顶部一像素内高光。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param x - 底面左边界。
 * @param y - 底面顶边界。
 * @param width - 底面宽度。
 * @param height - 底面高度。
 * @param profile - 角部轮廓。
 * @returns 不返回值。
 */
export function paintSurface(context: CanvasRenderingContext2D, kit: PixelUiKit, x: number, y: number, width: number, height: number, profile: number[]): void {
  const { palette } = kit;
  const surface = kit.frame.surface ?? "solid";
  context.save();
  if (surface === "glass") context.globalAlpha *= 0.74;
  if (surface === "gradient") {
    const bands = context.createLinearGradient(0, y, 0, y + height);
    for (let band = 0; band < 4; band += 1) {
      const color = mixHex(palette.inner, palette.fill, band / 3);
      bands.addColorStop(band / 4, color);
      bands.addColorStop((band + 1) / 4 - 0.001, color);
    }
    context.fillStyle = bands;
  } else context.fillStyle = palette.fill;
  fillProfile(context, x, y, width, height, profile);
  if (surface === "scanline" || surface === "dither") {
    context.globalAlpha *= surface === "scanline" ? 0.45 : 0.6;
    context.fillStyle = texture(context, surface, surface === "scanline" ? palette.shadow : palette.inner) ?? palette.fill;
    fillProfile(context, x, y, width, height, profile);
  }
  context.restore();
  if (surface === "glass") {
    context.save();
    context.globalAlpha *= 0.22;
    context.fillStyle = palette.light;
    context.fillRect(x + (profile[1] ?? 0) + 1, y + 1, width - 2 * (profile[1] ?? 0) - 2, Math.max(2, Math.round(height * 0.3)));
    context.restore();
  }
  context.fillStyle = palette.inner;
  const inset = profile[0] ?? 0;
  context.fillRect(x + inset, y, width - 2 * inset, 1);
}
