import type { PixelCharacterLook } from "@foundation/contracts";
import { characterGridHeight, characterGridWidth, paintCharacter, type PixelPose } from "./pixel-character-parts";

/** 人物精灵在舞台上的放大倍数（每个美术像素占用的舞台像素）。 */
export const characterScale = 3;

const outlineColor = [20, 20, 32] as const;
const spriteCache = new Map<string, HTMLCanvasElement>();

/**
 * 取得某外观与姿态的人物精灵；同一参数只生成一次。
 *
 * @param look - 人物外观。
 * @param pose - 当前姿态。
 * @returns 已放大、带外描边的人物精灵画布。
 */
export function characterSprite(look: PixelCharacterLook, pose: PixelPose): HTMLCanvasElement {
  const key = JSON.stringify([look, pose]);
  const cached = spriteCache.get(key);
  if (cached) return cached;
  const grid = document.createElement("canvas");
  grid.width = characterGridWidth + 2;
  grid.height = characterGridHeight + 2;
  const context = grid.getContext("2d", { willReadFrequently: true })!;
  paintCharacter((x, y, width, height, color) => {
    context.fillStyle = color;
    context.fillRect(x + 1, y + 1, width, height);
  }, look, pose);
  addOutline(context, grid.width, grid.height);
  const sprite = document.createElement("canvas");
  sprite.width = grid.width * characterScale;
  sprite.height = grid.height * characterScale;
  const spriteContext = sprite.getContext("2d")!;
  spriteContext.imageSmoothingEnabled = false;
  spriteContext.drawImage(grid, 0, 0, sprite.width, sprite.height);
  spriteCache.set(key, sprite);
  return sprite;
}

/**
 * 给人物轮廓外围补一圈深色描边，保持像素画的剪影清晰。
 *
 * @param context - 网格画布上下文。
 * @param width - 网格宽度。
 * @param height - 网格高度。
 * @returns 不返回值。
 */
export function addOutline(context: CanvasRenderingContext2D, width: number, height: number): void {
  const image = context.getImageData(0, 0, width, height);
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height
    && image.data[(y * width + x) * 4 + 3]! > 0;
  const edges: number[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) {
        edges.push((y * width + x) * 4);
      }
    }
  }
  for (const index of edges) {
    image.data.set([...outlineColor, 255], index);
  }
  context.putImageData(image, 0, 0);
}
