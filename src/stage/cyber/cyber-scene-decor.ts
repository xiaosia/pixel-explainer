import type { CyberScene } from "@foundation/contracts";
import type { PropSpriteOf } from "./cyber-beat-prop";
import type { SceneLight } from "./cyber-light-analysis";
import { canvas } from "./cyber-palette";

/** 陈设整体压暗系数与受光边缘的混色强度。 */
const dim = 0.82;
const rimStrength = 0.4;
const lit = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();

/**
 * 绘制场景陈设：按场景主光加轮廓光并略微压暗，按指定高度等比放大，脚底贴地；阴影投向背光一侧；远处的先画。
 *
 * @param context - 世界坐标上下文。
 * @param scene - 当前场景。
 * @param spriteOf - 按道具编号取贴图。
 * @param light - 场景主光。
 * @returns 不返回值。
 */
export function drawSceneDecor(context: CanvasRenderingContext2D, scene: CyberScene, spriteOf: PropSpriteOf, light: SceneLight): void {
  for (const item of [...scene.decor].sort((left, right) => left.ground - right.ground)) {
    const sprite = litSprite(spriteOf(item.propId), light);
    const scale = item.height / Math.max(1, sprite.height);
    const width = Math.round(sprite.width * scale * 2) / 2;
    const height = Math.round(item.height * 2) / 2;
    const left = Math.round((item.x - width / 2) * 2) / 2;
    context.fillStyle = "#03040a";
    context.fillRect(left + width * 0.1 - light.side * width * 0.12, item.ground - 1, width * 0.8, 2);
    context.drawImage(sprite, left, item.ground - height, width, height);
  }
}

/**
 * 给贴图加场景光：整体压暗，朝光源一侧与顶部的边缘混入光色；同一贴图与光照只生成一次。
 *
 * @param sprite - 原贴图。
 * @param light - 场景主光。
 * @returns 受光后的贴图。
 */
export function litSprite(sprite: HTMLCanvasElement, light: SceneLight): HTMLCanvasElement {
  const key = `${light.color.join(",")}|${light.side}`;
  let variants = lit.get(sprite);
  if (!variants) { variants = new Map(); lit.set(sprite, variants); }
  const cached = variants.get(key);
  if (cached) return cached;
  const result = canvas(sprite.width, sprite.height);
  const context = result.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(sprite, 0, 0);
  const image = context.getImageData(0, 0, sprite.width, sprite.height);
  const { data, width, height } = image;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3]! > 0;
  const edge = new Set<number>();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) if (solid(x, y) && (!solid(x + light.side, y) || !solid(x, y - 1))) edge.add(y * width + x);
  }
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    if (data[pixel * 4 + 3] === 0) continue;
    for (let channel = 0; channel < 3; channel += 1) {
      const base = data[pixel * 4 + channel]! * dim;
      data[pixel * 4 + channel] = Math.round(edge.has(pixel) ? base + (light.color[channel]! - base) * rimStrength : base);
    }
  }
  context.putImageData(image, 0, 0);
  variants.set(key, result);
  return result;
}
