import type { CyberCharacterLook } from "@foundation/contracts";
import { addOutline } from "../pixel-character";
import { paintActor, rigHeight, rigWidth, type RigFrame } from "./cyber-actor-rig";
import { bevel, eyeHighlights, scale2x } from "./cyber-actor-detail";
import { canvas } from "./cyber-palette";

/** 角色贴图：骨架按 Scale2x 放大到两倍细节并加明暗、眼睛高光与描边，以及前手在贴图中的位置（放大后的格子）。 */
export interface ActorSprite {
  image: HTMLCanvasElement;
  hand: readonly [number, number];
}

/** 默认轮廓光：没有场景光信息时使用青色、从右侧照来。 */
export const defaultRim: ActorRim = { color: [126, 240, 255], side: 1 };
const rimStrength = 0.45;

/** 角色轮廓光：颜色与相对贴图朝向的照射侧（1 右、-1 左）。 */
export interface ActorRim {
  color: readonly [number, number, number];
  side: 1 | -1;
}

/** 整体压暗，避免角色比背景亮太多。 */
const dim = 0.9;

const cache = new Map<string, ActorSprite>();

/**
 * 取得某外观与帧的角色贴图；同一参数只生成一次。
 *
 * @param look - 角色外观。
 * @param frame - 帧造型。
 * @param rim - 轮廓光颜色与照射侧。
 * @returns 贴图与手部锚点。
 */
export function actorSprite(look: CyberCharacterLook, frame: RigFrame, rim: ActorRim = defaultRim): ActorSprite {
  const key = JSON.stringify([look, frame, rim]);
  const cached = cache.get(key);
  if (cached) return cached;
  const grid = canvas(rigWidth + 2, rigHeight + 2);
  const gridContext = grid.getContext("2d", { willReadFrequently: true })!;
  const painted = paintActor((x, y, width, height, color) => {
    gridContext.fillStyle = color;
    gridContext.fillRect(x + 1, y + 1, width, height);
  }, look, frame);
  const detailed = scale2x(gridContext.getImageData(0, 0, grid.width, grid.height));
  bevel(detailed, rim.side === 1 ? -1 : 1);
  eyeHighlights(detailed, painted.eyes, 1);
  const image = canvas(detailed.width, detailed.height);
  const context = image.getContext("2d", { willReadFrequently: true })!;
  context.putImageData(detailed, 0, 0);
  lightSprite(context, image.width, image.height, rim);
  addOutline(context, image.width, image.height);
  const sprite = { image, hand: [(painted.hand[0] + 1) * 2, (painted.hand[1] + 1) * 2] as const };
  cache.set(key, sprite);
  return sprite;
}

/**
 * 压暗整体并给受光一侧的边缘加场景光色的轮廓光；骨架角色与角色库角色共用。
 *
 * @param context - 贴图画布上下文。
 * @param width - 宽度。
 * @param height - 高度。
 * @param rim - 轮廓光。
 * @returns 不返回值。
 */
export function lightSprite(context: CanvasRenderingContext2D, width: number, height: number, rim: ActorRim): void {
  const image = context.getImageData(0, 0, width, height);
  const data = image.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3]! > 24;
  const edge = new Set<number>();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) if (solid(x, y) && (!solid(x + rim.side, y) || !solid(x, y - 1))) edge.add(y * width + x);
  }
  for (let index = 0; index < width * height; index += 1) {
    if (data[index * 4 + 3] === 0) continue;
    for (let channel = 0; channel < 3; channel += 1) {
      const base = data[index * 4 + channel]! * dim;
      data[index * 4 + channel] = Math.round(edge.has(index) ? base + (rim.color[channel]! - base) * rimStrength : base);
    }
  }
  context.putImageData(image, 0, 0);
}
