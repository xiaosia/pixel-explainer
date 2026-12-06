import { glow } from "./cyber-metaphor-art";
import { drawTag, type MetaphorBeat, type TagDrawer } from "./cyber-metaphor-labels";
import { drawPayslip } from "./cyber-metaphor-payslip";
import { drawPedestals } from "./cyber-metaphor-pedestals";
import { drawCoinPile, drawWheel } from "./cyber-metaphor-pile";
import { noSlots, type MetaphorSlots } from "./cyber-metaphor-slots";
import { drawTracks } from "./cyber-metaphor-tracks";
import { easeOutBack, progress } from "./cyber-motion";

type Context = CanvasRenderingContext2D;
type Painter = (context: Context, beat: MetaphorBeat, timeMs: number, tag: TagDrawer, slots: MetaphorSlots) => void;

const enterMs = 360;
const exitMs = 240;

/** 各画法的绘制函数。 */
const painters: Record<MetaphorBeat["variant"], Painter> = {
  payslip: drawPayslip, pedestals: drawPedestals, tracks: drawTracks, "coin-pile": drawCoinPile, wheel: drawWheel,
};

/**
 * 世界坐标中的场景隐喻道具：把抽象概念画成场景里的实物（工资条、石台、涨跌轨道、金币堆、仓鼠轮）。
 * 实物先画在比舞台粗一倍的美术层上，带描边与分层着色，再整数倍放大；顶部打一束聚光，文字随台词逐项出现；
 * 整体按弹出与收起缩放。节拍的图片位可以放角色或道具图，缺省或没有对应图时用代码画的形象兜底。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 隐喻节拍。
 * @param timeMs - 全片时间。
 * @param slots - 图片位解析器；缺省时全部用代码形象。
 * @returns 不返回值。
 */
export function drawMetaphorWorld(context: Context, beat: MetaphorBeat, timeMs: number, slots: MetaphorSlots = noSlots): void {
  const enter = progress(timeMs, beat.startMs, enterMs);
  const exit = 1 - progress(timeMs, beat.endMs - exitMs, exitMs);
  const scale = Math.min(easeOutBack(enter), exit);
  if (scale <= 0) return;
  context.save();
  drawSpotlight(context, Math.min(1, enter) * exit);
  context.translate(240, 120);
  context.scale(scale, scale);
  context.translate(-240, -120);
  painters[beat.variant](context, beat, timeMs, (text, x, y, startMs, color) => drawTag(context, text, x, y, startMs, timeMs, color), slots);
  context.restore();
}

/**
 * 顶部一束渐隐的梯形光柱，落点处一圈柔和的地面光池。
 *
 * @param context - 世界坐标上下文。
 * @param alpha - 光柱强度，0 到 1，随进退场变化。
 * @returns 不返回值。
 */
function drawSpotlight(context: Context, alpha: number): void {
  context.save();
  context.globalAlpha = alpha;
  const beam = context.createLinearGradient(0, 0, 0, 215);
  beam.addColorStop(0, "rgba(159,246,242,0.20)");
  beam.addColorStop(1, "rgba(159,246,242,0.04)");
  context.fillStyle = beam;
  context.beginPath();
  context.moveTo(212, 0); context.lineTo(268, 0); context.lineTo(352, 212); context.lineTo(128, 212);
  context.closePath();
  context.fill();
  glow(context, 240, 212, 120, "159,246,242", 0.16);
  context.restore();
}
