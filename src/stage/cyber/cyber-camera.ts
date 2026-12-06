import type { CyberCameraEase, CyberCameraKey, CyberScene } from "@foundation/contracts";
import { easeInOut, progress, shake, track, type Camera } from "./cyber-motion";

/** 镜头运动曲线：0 到 1 的进度映射到 0 到 1 的位移比例。 */
const cameraEases: Record<CyberCameraEase, (p: number) => number> = {
  smooth: easeInOut,
  linear: (p) => p,
  punch: (p) => 1 - (1 - p) ** 4,
  overshoot: (p) => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2,
  cut: (p) => (p >= 1 ? 1 : 0),
};

/**
 * 当前镜头：有关键帧时按每段的运动曲线插值，否则在场景内缓慢推近。
 *
 * @param scene - 场景。
 * @param timeMs - 当前时间。
 * @returns 镜头。
 */
export function cameraAt(scene: CyberScene, timeMs: number): Camera {
  if (!scene.camera.length) return { zoom: track(timeMs, [[scene.startMs, 1], [scene.endMs, 1.08]]), x: 240, y: 135 };
  const keys = scene.camera;
  if (timeMs <= keys[0]!.atMs) return keyCamera(keys[0]!);
  const next = keys.findIndex((key) => timeMs <= key.atMs);
  if (next < 0) return keyCamera(keys.at(-1)!);
  const from = keys[next - 1]!;
  const to = keys[next]!;
  const p = cameraEases[to.ease ?? "smooth"](progress(timeMs, from.atMs, to.atMs - from.atMs));
  return { zoom: from.zoom + (to.zoom - from.zoom) * p, x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p };
}

/**
 * 场景镜头关键帧带来的冲击震动：每个带 shake 的关键帧在到达时刻按自身强度震一下。
 *
 * @param scene - 场景。
 * @param timeMs - 当前时间。
 * @returns 水平与垂直偏移（舞台像素）。
 */
export function cameraShake(scene: CyberScene, timeMs: number): { x: number; y: number } {
  let x = 0;
  let y = 0;
  for (const key of scene.camera) {
    if (!key.shake) continue;
    const offset = shake(timeMs, [key.atMs], key.shake);
    x += offset.x;
    y += offset.y;
  }
  return { x, y };
}

/** 关键帧本身的镜头。 */
function keyCamera(key: CyberCameraKey): Camera {
  return { zoom: key.zoom, x: key.x, y: key.y };
}
