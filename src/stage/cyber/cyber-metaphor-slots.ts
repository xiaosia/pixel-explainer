import type { CyberActorBeat, CyberActorPose } from "@foundation/contracts";
import { drawActorWorld, type ActorEnvironment } from "./cyber-beat-actor";
import { actorState } from "./cyber-actor-state";

/** 隐喻道具上的一个图片位：脚底中心、地面高度与期望尺寸（舞台逻辑坐标）。 */
export interface SlotSpot {
  x: number;
  ground: number;
  /** 道具图的目标高度（逻辑像素）；角色用 size 倍数而不是高度。 */
  height: number;
  /** 角色尺寸倍数，缺省 1.5。 */
  size?: 1 | 1.5 | 2 | 2.5 | 3;
  pose?: CyberActorPose;
  facing?: "left" | "right";
  /** 为 true 时角色原地奔跑（脚步移动，位置不变）。 */
  run?: boolean;
  /** 为 true 时只接受道具图，角色引用视为没有图片。 */
  propOnly?: boolean;
}

/** 图片位解析器：把角色编号或道具编号对应的形象画到图片位上。 */
export interface MetaphorSlots {
  /** 该引用能否作为这个位置的图片；空串或不满足限制时为 false，调用方应改画代码形象。 */
  has(ref: string | undefined, propOnly?: boolean): boolean;
  /** 在图片位上绘制角色（带脚下阴影与待机动画）或道具图（等比缩放、带脚下阴影）；返回是否画了东西。 */
  place(ref: string | undefined, spot: SlotSpot): boolean;
}

/** 没有任何图片位的解析器：所有位置都用代码形象。 */
export const noSlots: MetaphorSlots = { has: () => false, place: () => false };

/**
 * 创建图片位解析器：角色编号走正式的角色绘制（库角色用精灵，代码角色用骨架），其余当作道具图。
 *
 * @param context - 世界坐标上下文。
 * @param environment - 角色绘制环境（角色表、道具贴图、场景主光）。
 * @param timeMs - 当前全片时间。
 * @param startMs - 隐喻节拍开始时间，作为合成角色节拍的起点。
 * @returns 图片位解析器。
 */
export function createSlots(context: CanvasRenderingContext2D, environment: ActorEnvironment, timeMs: number, startMs: number): MetaphorSlots {
  const has = (ref: string | undefined, propOnly = false) => !!ref && (!propOnly || !environment.cast.has(ref));
  return {
    has,
    place(ref, spot) {
      if (!ref || !has(ref, spot.propOnly)) return false;
      if (environment.cast.has(ref)) drawCharacter(context, environment, ref, spot, timeMs, startMs);
      else drawPropImage(context, environment.propSprite(ref), spot, timeMs);
      return true;
    },
  };
}

/**
 * 用合成的角色节拍画一个站在图片位上的角色；原地奔跑时让角色沿一条很长的路线行走，再把位移抵消掉。
 *
 * @param context - 世界坐标上下文。
 * @param environment - 角色绘制环境。
 * @param ref - 角色编号。
 * @param spot - 图片位的站位、尺寸与姿势。
 * @param timeMs - 当前全片时间。
 * @param startMs - 合成角色节拍的起点时间。
 * @returns 不返回值。
 */
function drawCharacter(context: CanvasRenderingContext2D, environment: ActorEnvironment, ref: string, spot: SlotSpot, timeMs: number, startMs: number): void {
  const beat: CyberActorBeat = { id: `slot-${ref}`, kind: "actor", startMs, endMs: startMs + 3_600_000, characterId: ref, x: spot.x,
    ground: spot.ground, size: spot.size ?? 1.5, facing: spot.facing ?? "right", enter: "none", exit: "none",
    actions: [{ kind: "pose", atMs: startMs, pose: spot.pose ?? "idle" },
      ...(spot.run ? [{ kind: "walk" as const, atMs: startMs, toX: spot.x + 4_000 }] : [])] };
  const shared = { ...environment, actors: [beat], calm: true };
  const travel = spot.run ? actorState(beat, timeMs, [beat], true).x - spot.x : 0;
  context.save();
  context.translate(-travel, 0);
  drawActorWorld(context, beat, timeMs, shared);
  context.restore();
}

/**
 * 画一张道具图：等比缩放到目标高度（宽度不超过两倍高度），脚底中心对齐地面，脚下一个椭圆阴影，轻轻上下浮动。
 *
 * @param context - 世界坐标上下文。
 * @param sprite - 道具贴图。
 * @param spot - 图片位的站位与目标高度。
 * @param timeMs - 当前时间，驱动上下浮动。
 * @returns 不返回值。
 */
function drawPropImage(context: CanvasRenderingContext2D, sprite: HTMLCanvasElement, spot: SlotSpot, timeMs: number): void {
  const scale = Math.min(spot.height / sprite.height, spot.height * 2 / sprite.width);
  const width = Math.round(sprite.width * scale);
  const height = Math.round(sprite.height * scale);
  const bob = Math.round(Math.sin(timeMs / 420 + spot.x) * 1.5);
  context.save();
  context.fillStyle = "rgba(0,0,0,0.35)";
  context.beginPath();
  context.ellipse(spot.x, spot.ground, width * 0.42, 3, 0, 0, Math.PI * 2);
  context.fill();
  const smoothing = context.imageSmoothingEnabled;
  context.imageSmoothingEnabled = false;
  context.drawImage(sprite, Math.round(spot.x - width / 2), spot.ground - height + bob, width, height);
  context.imageSmoothingEnabled = smoothing;
  context.restore();
}
