import { easeOutBack, progress } from "./cyber-motion";
import { canvas } from "./cyber-palette";
import type { StateFrame } from "./cyber-prop-state";

/** 道具在舞台上的摆放：中心、缩放、横向压扁与透明度。 */
export interface Placement {
  x: number;
  y: number;
  scale: number;
  squash: number;
  alpha: number;
}

/** 按状态编号取贴图；编号缺省时取道具本身的图片。 */
export type StateSpriteOf = (stateId: string | undefined) => HTMLCanvasElement;

const masks = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
const shards = 6;

/**
 * 取贴图的纯白剪影：保留透明度，颜色全白，用来画闪光与辉光。按贴图缓存。
 *
 * @param sprite - 道具贴图。
 * @returns 同尺寸的白色剪影。
 */
function whiteMask(sprite: HTMLCanvasElement): HTMLCanvasElement {
  let mask = masks.get(sprite);
  if (mask) return mask;
  mask = canvas(sprite.width, sprite.height);
  const context = mask.getContext("2d")!;
  context.drawImage(sprite, 0, 0);
  context.globalCompositeOperation = "source-in";
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, sprite.width, sprite.height);
  masks.set(sprite, mask);
  return mask;
}

/**
 * 按摆放把贴图画到舞台上。
 *
 * @param context - 舞台上下文。
 * @param sprite - 贴图。
 * @param at - 摆放。
 * @param alpha - 本次叠加的透明度，会与摆放的透明度相乘。
 * @param grow - 额外放大系数。
 * @param offset - 额外平移。
 * @returns 不返回值。
 */
function blit(context: CanvasRenderingContext2D, sprite: HTMLCanvasElement, at: Placement, alpha: number, grow = 1, offset: [number, number] = [0, 0]): void {
  if (alpha <= 0) return;
  const width = sprite.width * at.scale * at.squash * grow;
  const height = sprite.height * at.scale * grow;
  context.globalAlpha = Math.min(1, at.alpha * alpha);
  context.drawImage(sprite, at.x + offset[0] - width / 2, at.y + offset[1] - height / 2, width, height);
}

/**
 * 绘制道具的状态切换：叠化、闪光变身、破碎、点亮。过渡完成后只画当前状态。
 *
 * @param context - 舞台上下文。
 * @param frame - 当前状态帧。
 * @param spriteOf - 按状态编号取贴图。
 * @param at - 摆放。
 * @returns 不返回值。
 */
export function paintStateSprite(context: CanvasRenderingContext2D, frame: StateFrame, spriteOf: StateSpriteOf, at: Placement): void {
  const current = spriteOf(frame.current);
  const previous = spriteOf(frame.previous);
  const { t } = frame;
  if (t >= 1) blit(context, current, at, 1);
  else if (frame.fx === "crossfade") { blit(context, previous, at, 1); blit(context, current, at, t); }
  else if (frame.fx === "flash") paintFlash(context, previous, current, t, at);
  else if (frame.fx === "break") paintBreak(context, previous, current, t, at);
  else { blit(context, previous, at, 1); blit(context, current, at, Math.min(1, t * 2)); paintGlow(context, current, t, at); }
  context.globalAlpha = 1;
}

/** 闪光变身：旧图越来越白，过半后换成新图并回弹放大，白光褪去。 */
function paintFlash(context: CanvasRenderingContext2D, previous: HTMLCanvasElement, current: HTMLCanvasElement, t: number, at: Placement): void {
  if (t < 0.5) { blit(context, previous, at, 1); blit(context, whiteMask(previous), at, t * 2); return; }
  const grow = 1.25 - 0.25 * easeOutBack(progress(t, 0.5, 0.5));
  blit(context, current, at, 1, grow);
  blit(context, whiteMask(current), at, 1 - (t - 0.5) * 2, grow);
}

/** 破碎：旧图先抖动，再裂成竖条向两侧飞散下坠并淡出，新图随之淡入。 */
function paintBreak(context: CanvasRenderingContext2D, previous: HTMLCanvasElement, current: HTMLCanvasElement, t: number, at: Placement): void {
  if (t < 0.3) { blit(context, previous, at, 1, 1, [Math.floor(t * 60) % 2 ? 2 : -2, 0]); return; }
  const u = progress(t, 0.3, 0.7);
  blit(context, current, at, u);
  const width = previous.width / shards;
  context.globalAlpha = Math.max(0, at.alpha * (1 - u));
  for (let index = 0; index < shards; index += 1) {
    const x = at.x + (index - shards / 2) * width * at.scale * at.squash + (index - (shards - 1) / 2) * 14 * u;
    context.drawImage(previous, index * width, 0, width, previous.height, x, at.y - previous.height * at.scale / 2 + 30 * u * u - 6 * u,
      width * at.scale * at.squash, previous.height * at.scale);
  }
}

/** 点亮：新图淡入的同时叠一层有上限的白色辉光，先强后弱。 */
function paintGlow(context: CanvasRenderingContext2D, current: HTMLCanvasElement, t: number, at: Placement): void {
  context.globalCompositeOperation = "lighter";
  blit(context, whiteMask(current), at, 0.35 * Math.sin(Math.PI * t), 1.06);
  context.globalCompositeOperation = "source-over";
}
