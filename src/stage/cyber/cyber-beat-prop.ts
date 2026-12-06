import type { CyberBeat, CyberPropSlot } from "@foundation/contracts";
import { drawScaled, easeOutBack, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { paintStateSprite } from "./cyber-prop-fx";
import { drawPropSlots } from "./cyber-prop-slots";
import { stateFrame } from "./cyber-prop-state";
import { drawSparks } from "./cyber-props";
import { anticipateMs, drawFocusRing } from "./cyber-reveal";
import { cyberText } from "./cyber-text";

type PropBeat = Extract<CyberBeat, { kind: "prop" }>;

/** 按道具编号取得已加工的贴图。 */
export type PropSpriteOf = (propId: string, stateId?: string) => HTMLCanvasElement;

/** 给屏幕卡片让位：输入物体中心与尺寸（世界坐标），返回新的中心、缩放与透明度。 */
/** 按道具编号取它定义的槽位（承载文字、数字、格子的区域）。 */
export type SlotsOf = (propId: string) => readonly CyberPropSlot[] | undefined;

export type PlaceObject = (box: { x: number; y: number; width: number; height: number }) => { x: number; y: number; scale: number; alpha: number };

const enterMs = 320;
const exitMs = 200;

/**
 * 绘制道具节拍：先在落点出现聚焦环蓄势，再进场、落定迸出火花；之后持续动作、退场缩小、可选变身与标签。贴图按整数倍放大，保持粗像素。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 道具节拍。
 * @param timeMs - 全片时间。
 * @param spriteOf - 按道具编号取贴图。
 * @param place - 给屏幕卡片让位的摆放函数；缺省不让位。
 * @param slotsOf - 按道具编号取槽位定义；缺省时不画槽位内容。
 * @returns 不返回值。
 */
export function drawPropWorld(context: CanvasRenderingContext2D, beat: PropBeat, timeMs: number, spriteOf: PropSpriteOf, place?: PlaceObject, slotsOf?: SlotsOf): void {
  const morphed = beat.morphTo !== null && timeMs >= beat.morphTo.atMs;
  const sprite = spriteOf(morphed ? beat.morphTo!.propId : beat.propId);
  const unit = Math.max(1, Math.round(beat.size / Math.max(sprite.width, sprite.height)));
  const age = timeMs - beat.startMs;
  if (age < anticipateMs) {
    drawFocusRing(context, beat.x, beat.y, age);
    return;
  }
  const begin = beat.startMs + anticipateMs;
  const enter = progress(timeMs, begin, enterMs);
  const exit = 1 - progress(timeMs, beat.endMs - exitMs, exitMs);
  let scale = unit * Math.min(enterScale(beat, enter), exit);
  let { x, y } = beat;
  if (beat.enter === "drop") y = dropY(beat, timeMs - begin);
  if (beat.enter === "slide") x += 140 * (1 - easeOutBack(enter));
  if (beat.motion === "float") y += Math.round(Math.sin(timeMs / 420) * 3);
  if (beat.motion === "pulse") scale *= 1 + 0.06 * Math.sin(timeMs / 170);
  if (morphed) scale *= 1.35 - 0.35 * easeOutBack(progress(timeMs, beat.morphTo!.atMs, 240));
  const squash = beat.motion === "spin" ? Math.max(0.2, Math.abs(Math.cos(timeMs / 300))) : 1;
  const dodge = place?.({ x, y, width: sprite.width * unit, height: sprite.height * unit });
  const labelX = dodge?.x ?? beat.x;
  const labelY = (dodge ? dodge.y - y + beat.y : beat.y) + sprite.height * unit * (dodge?.scale ?? 1) / 2 + 10;
  if (dodge) { x = dodge.x; y = dodge.y; scale *= dodge.scale; }
  const alpha = (beat.enter === "fade" ? Math.ceil(enter * 4) / 4 : 1) * (dodge?.alpha ?? 1);
  const frame = stateFrame(beat, timeMs);
  if (frame) paintStateSprite(context, frame, (stateId) => spriteOf(beat.propId, stateId), { x, y, scale, squash, alpha });
  else {
    context.globalAlpha = alpha;
    context.drawImage(sprite, x - sprite.width * scale * squash / 2, y - sprite.height * scale / 2,
      sprite.width * scale * squash, sprite.height * scale);
    context.globalAlpha = 1;
  }
  drawPropSlots(context, beat, timeMs, slotsOf?.(beat.propId), { x, y, width: sprite.width * scale * squash, height: sprite.height * scale }, alpha);
  if (beat.morphTo) drawSparks(context, timeMs, beat.morphTo.atMs, x, y, beat.startMs + 77);
  if (beat.enter === "drop") drawSparks(context, timeMs, begin + enterMs, x, beat.y + sprite.height * unit / 2, beat.startMs + 33);
  else drawSparks(context, timeMs, begin + enterMs * 0.6, x, y, beat.startMs + 51);
  if (beat.label && enter >= 1 && exit > 0) {
    drawScaled(context, cyberText(beat.label, { font: "sans", size: 12, color: cyberColors.white, outline: cyberColors.ink, outlineWidth: 2 }),
      labelX, labelY, Math.min(1, exit * 2));
  }
}

/**
 * 进场缩放：弹出与变身用回弹，其余方式直接满尺寸。
 *
 * @param beat - 道具节拍。
 * @param enter - 进场进度。
 * @returns 缩放系数。
 */
function enterScale(beat: PropBeat, enter: number): number {
  return beat.enter === "pop" ? easeOutBack(enter) : 1;
}

/**
 * 下落进场的纵坐标：加速落到目标位置后衰减弹跳。
 *
 * @param beat - 道具节拍。
 * @param elapsed - 距进场开始的时长。
 * @returns 当前纵坐标。
 */
function dropY(beat: PropBeat, elapsed: number): number {
  if (elapsed < enterMs) return -50 + (beat.y + 50) * (elapsed / enterMs) ** 2;
  const bounce = elapsed - enterMs;
  return beat.y - 14 * Math.abs(Math.sin(Math.PI * bounce / 160)) * Math.exp(-bounce / 140);
}
