import type { CyberActorBeat, CyberCharacter } from "@foundation/contracts";
import { actorSprite, type ActorRim } from "./cyber-actor-sprite";
import type { ActorState } from "./cyber-actor-state";
import { codeFigure } from "./cyber-code-figure";
import { spriteFigure } from "./cyber-sprite-figure";

/**
 * 某一帧角色的贴图与锚点（贴图像素坐标，按面朝右理解）：脚底中心、前手、表情气泡挂点与头顶所在行。
 * 贴图默认面朝右；mirrored 为 true 表示原图面朝左，绘制时要反向翻转。
 * scale 为每个贴图像素对应的世界逻辑像素；smooth 为 true 时缩放用平滑插值，否则按最近邻放大保持粗像素。
 */
export interface ActorFigure {
  image: CanvasImageSource & { width: number; height: number };
  foot: readonly [number, number];
  hand: readonly [number, number];
  head: readonly [number, number];
  crown: number;
  scale: number;
  smooth: boolean;
  mirrored: boolean;
}

/** 骨架贴图中脚底中心的列与总行数；节拍尺寸 size 对应原骨架每格的逻辑像素，所以绘制比例是 size / 2。 */
const rigFoot = [24, 70] as const;

/**
 * 取得角色在某一时刻的贴图：来自角色库的角色按图片、代码或骨架外观绘制，其余用编剧原定外观的代码骨架。
 *
 * @param character - 角色。
 * @param beat - 角色节拍。
 * @param state - 角色状态。
 * @param timeMs - 全片时间。
 * @param rim - 轮廓光。
 * @returns 贴图与锚点。
 */
export function actorFigure(character: CyberCharacter, beat: CyberActorBeat, state: ActorState, timeMs: number, rim: ActorRim): ActorFigure {
  const size = beat.size * state.scale;
  const figure = character.figure;
  if (figure?.body.kind === "code") return codeFigure(figure.body.source, state.frame, rim, size * figure.height);
  if (figure?.body.kind === "sprite") {
    const sprite = spriteFigure(figure.body, beat, state, timeMs, rim, size * figure.height);
    if (sprite) return sprite;
  }
  const rigged = figure?.body.kind === "rig";
  const rig = actorSprite(figure?.body.kind === "rig" ? figure.body.look : character.look, state.frame, rim);
  return { image: rig.image, foot: rigFoot, hand: rig.hand, head: [rigFoot[0] + 10, 8], crown: 0,
    scale: (rigged ? size * figure!.height : size) / 2, smooth: false, mirrored: false };
}

/**
 * 把贴图坐标换算到世界坐标。
 *
 * @param figure - 贴图。
 * @param origin - 脚底中心的世界坐标（已含跳起高度）。
 * @param facing - 当前朝向。
 * @param point - 贴图坐标。
 * @returns 世界坐标。
 */
export function figurePoint(figure: ActorFigure, origin: { x: number; y: number }, facing: 1 | -1, point: readonly [number, number]): { x: number; y: number } {
  return { x: origin.x + facing * (point[0] + 0.5 - figure.foot[0]) * figure.scale, y: origin.y + (point[1] + 0.5 - figure.foot[1]) * figure.scale };
}

/**
 * 把贴图画到世界：脚底中心对齐 origin，按朝向翻转。
 *
 * @param context - 世界坐标上下文。
 * @param figure - 贴图。
 * @param origin - 脚底中心的世界坐标。
 * @param facing - 当前朝向。
 * @returns 不返回值。
 */
export function drawFigure(context: CanvasRenderingContext2D, figure: ActorFigure, origin: { x: number; y: number }, facing: 1 | -1): void {
  context.save();
  context.translate(origin.x, origin.y);
  context.scale((figure.mirrored ? -facing : facing) * figure.scale, figure.scale);
  context.imageSmoothingEnabled = figure.smooth;
  if (figure.smooth) context.imageSmoothingQuality = "high";
  context.drawImage(figure.image, -figure.foot[0], -figure.foot[1]);
  context.restore();
}
