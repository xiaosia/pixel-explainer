import type { CyberBeat, CyberEpisode, CyberTransition } from "@foundation/contracts";
import { beatStart } from "@foundation/pixel-explainer";
import { easeInOut, progress } from "./cyber-motion";
import { canvas, cyberColors } from "./cyber-palette";
import { drawWorld, type CyberSceneAssets, type WorldResult } from "./cyber-world";

/** 各转场的总时长，以场景切换点为中心；硬切与故障不需要同时画两个场景。 */
export const transitionMs: Record<CyberTransition, number> = { cut: 0, glitch: 0, dissolve: 520, slide: 460, zoom: 520, iris: 560 };

/** 正在进行的转场。 */
export interface ActiveTransition {
  kind: CyberTransition;
  from: number;
  to: number;
  boundary: number;
  p: number;
}

const offscreens = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

/**
 * 找出当前时刻正在进行的双场景转场。
 *
 * @param episode - 赛博规格。
 * @param timeMs - 当前时间。
 * @returns 转场，没有则为 null。
 */
export function transitionAt(episode: CyberEpisode, timeMs: number): ActiveTransition | null {
  for (let index = 1; index < episode.scenes.length; index += 1) {
    const scene = episode.scenes[index]!;
    const duration = transitionMs[scene.transition];
    if (!duration || Math.abs(timeMs - scene.startMs) >= duration / 2) continue;
    return { kind: scene.transition, from: index - 1, to: index, boundary: scene.startMs, p: progress(timeMs, scene.startMs - duration / 2, duration) };
  }
  return null;
}

/**
 * 画出转场中的两个场景：叠化、横移、推进或圆形展开。切换点前开始且很快结束的节拍归旧场景，其余归新场景，避免重复。
 *
 * @param context - 舞台上下文。
 * @param episode - 赛博规格。
 * @param transition - 转场。
 * @param timeMs - 当前时间。
 * @param assets - 素材。
 * @param active - 当前生效的节拍。
 * @returns 新场景的镜头与主光。
 */
export function drawTransition(context: CanvasRenderingContext2D, episode: CyberEpisode, transition: ActiveTransition, timeMs: number,
  assets: CyberSceneAssets, active: readonly CyberBeat[]): WorldResult {
  const half = transitionMs[transition.kind] / 2;
  const old = active.filter((beat) => beatStart(beat) < transition.boundary && beat.endMs <= transition.boundary + half);
  const fresh = active.filter((beat) => !old.includes(beat));
  const eased = easeInOut(transition.p);
  const draw = (index: number, beats: readonly CyberBeat[]) => drawWorld(context, episode, index, timeMs, assets, beats);
  if (transition.kind === "dissolve") {
    const result = draw(transition.to, fresh);
    const layer = offscreen(context.canvas);
    const layerContext = layer.getContext("2d")!;
    layerContext.setTransform(context.getTransform());
    layerContext.imageSmoothingEnabled = false;
    layerContext.fillStyle = cyberColors.ink;
    layerContext.fillRect(0, 0, 480, 270);
    drawWorld(layerContext, episode, transition.from, timeMs, assets, old);
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalAlpha = 1 - eased;
    context.drawImage(layer, 0, 0);
    context.restore();
    return result;
  }
  if (transition.kind === "slide") {
    context.save(); context.translate(-480 * eased, 0); draw(transition.from, old); context.restore();
    context.save(); context.translate(480 * (1 - eased), 0);
    const result = draw(transition.to, fresh);
    context.restore();
    return result;
  }
  if (transition.kind === "zoom") return drawZoom(context, transition.p, () => draw(transition.from, old), () => draw(transition.to, fresh));
  draw(transition.from, old);
  const radius = 300 * eased;
  context.save();
  context.beginPath();
  context.arc(240, 135, Math.max(1, radius), 0, Math.PI * 2);
  context.clip();
  context.fillStyle = cyberColors.ink;
  context.fillRect(0, 0, 480, 270);
  const result = draw(transition.to, fresh);
  context.restore();
  context.strokeStyle = "#ffc94d";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(240, 135, Math.max(1, radius), 0, Math.PI * 2);
  context.stroke();
  return result;
}

/**
 * 推进转场：前半段镜头冲进旧场景并压暗，后半段新场景从略大缩回原位并亮起。
 *
 * @returns 新场景的镜头与主光。
 */
function drawZoom(context: CanvasRenderingContext2D, p: number, drawOld: () => WorldResult, drawNew: () => WorldResult): WorldResult {
  const first = p < 0.5;
  const local = easeInOut(first ? p * 2 : (p - 0.5) * 2);
  const scale = first ? 1 + local * 0.7 : 1.25 - 0.25 * local;
  context.save();
  context.translate(240, 135);
  context.scale(scale, scale);
  context.translate(-240, -135);
  const result = first ? drawOld() : drawNew();
  context.restore();
  context.save();
  context.globalAlpha = first ? local : 1 - local;
  context.fillStyle = cyberColors.ink;
  context.fillRect(0, 0, 480, 270);
  context.restore();
  return result;
}

/**
 * 与主画布同尺寸的离屏画布，用于叠化。
 *
 * @param target - 主画布。
 * @returns 离屏画布。
 */
function offscreen(target: HTMLCanvasElement): HTMLCanvasElement {
  let layer = offscreens.get(target);
  if (!layer || layer.width !== target.width || layer.height !== target.height) {
    layer = canvas(target.width, target.height);
    offscreens.set(target, layer);
  }
  return layer;
}
