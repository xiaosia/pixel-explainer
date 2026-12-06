import type { CyberActorBeat, CyberEpisode } from "@foundation/contracts";
import { smooth } from "./cyber-lighting";
import { easeInOut, progress, worldToScreen, type Camera } from "./cyber-motion";

/** 聚焦圈收拢、停留与张开的时长。 */
const closeMs = 260;
const holdMs = 900;
const openMs = 320;
/** 聚焦圈收拢前从多大的半径开始。 */
const openRadius = 300;

/** 一次聚焦：世界坐标中的目标点与收拢后的半径。 */
interface Focus { atMs: number; x: number; y: number; radius: number }

const cache = new WeakMap<CyberEpisode, Focus[]>();

/**
 * 全片的聚焦时刻：印章落下处，以及角色获得、升级道具时的角色上半身。
 *
 * @param episode - 赛博规格。
 * @returns 按时间排序的聚焦点。
 */
function focusPoints(episode: CyberEpisode): Focus[] {
  const cached = cache.get(episode);
  if (cached) return cached;
  const list: Focus[] = episode.beats.flatMap((beat): Focus[] => beat.kind === "stamp" ? [{ atMs: beat.atMs, x: beat.x, y: beat.y, radius: 48 }] : []);
  for (const beat of episode.beats) {
    if (beat.kind !== "actor") continue;
    for (const action of beat.actions) {
      if (action.kind === "hold" && action.effect !== "none") list.push({ atMs: action.atMs, x: standingX(beat, action.atMs), y: beat.ground - 30 * beat.size, radius: 58 * beat.size });
    }
  }
  list.sort((left, right) => left.atMs - right.atMs);
  cache.set(episode, list);
  return list;
}

/**
 * 角色在某时刻的站位：取此前最后一次走位的终点。
 *
 * @returns 脚底中心横坐标。
 */
function standingX(actor: CyberActorBeat, timeMs: number): number {
  const walk = actor.actions.filter((action) => action.kind === "walk" && action.atMs <= timeMs).at(-1);
  return walk?.kind === "walk" ? walk.toX : actor.x;
}

/**
 * 屏幕层聚焦圈：关键时刻四周压暗，光圈从画面外收拢到目标上并描一圈金边，停留后张开退场；目标随镜头移动。
 *
 * @param context - 屏幕坐标上下文。
 * @param episode - 赛博规格。
 * @param camera - 当前镜头。
 * @param timeMs - 当前时间。
 * @returns 不返回值。
 */
export function drawSpotlight(context: CanvasRenderingContext2D, episode: CyberEpisode, camera: Camera, timeMs: number): void {
  const focus = focusPoints(episode).find((item) => timeMs >= item.atMs - 60 && timeMs < item.atMs - 60 + closeMs + holdMs + openMs);
  if (!focus) return;
  const local = timeMs - (focus.atMs - 60);
  const amount = easeInOut(progress(local, 0, closeMs)) * (1 - easeInOut(progress(local, closeMs + holdMs, openMs)));
  if (amount <= 0) return;
  const center = worldToScreen(camera, focus);
  const radius = focus.radius * camera.zoom + (1 - amount) * openRadius;
  context.save();
  smooth(context);
  const shade = context.createRadialGradient(center.x, center.y, radius * 0.82, center.x, center.y, radius * 1.3);
  shade.addColorStop(0, "rgba(3, 4, 10, 0)");
  shade.addColorStop(1, `rgba(3, 4, 10, ${(0.62 * amount).toFixed(3)})`);
  context.fillStyle = shade;
  context.fillRect(0, 0, 480, 270);
  context.strokeStyle = `rgba(255, 201, 77, ${(0.85 * amount).toFixed(3)})`;
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(center.x, center.y, radius, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}
