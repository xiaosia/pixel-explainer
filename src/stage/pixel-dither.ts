const patternCache = new Map<string, CanvasPattern>();

/**
 * 用 2×2 棋盘格填充矩形，代替半透明混合：像素画的传统“半透明”，且逐字节可复现。
 *
 * @param context - 舞台上下文。
 * @param x - 左边界。
 * @param y - 顶边界。
 * @param width - 宽度。
 * @param height - 高度。
 * @param color - 棋盘格中实心格的颜色。
 * @returns 不返回值。
 */
export function ditherRect(context: CanvasRenderingContext2D, x: number, y: number,
  width: number, height: number, color: string): void {
  context.fillStyle = checkerPattern(context, color);
  context.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
}

/**
 * 取得某颜色的 2×2 棋盘图案；图案以画布原点对齐，同一位置总是同样的格子。
 *
 * @param context - 用于创建图案的上下文。
 * @param color - 实心格颜色。
 * @returns 可作为 fillStyle 的图案。
 */
function checkerPattern(context: CanvasRenderingContext2D, color: string): CanvasPattern {
  const cached = patternCache.get(color);
  if (cached) return cached;
  const tile = document.createElement("canvas");
  tile.width = 2;
  tile.height = 2;
  const tileContext = tile.getContext("2d")!;
  tileContext.fillStyle = color;
  tileContext.fillRect(0, 0, 1, 1);
  tileContext.fillRect(1, 1, 1, 1);
  const pattern = context.createPattern(tile, "repeat")!;
  patternCache.set(color, pattern);
  return pattern;
}
