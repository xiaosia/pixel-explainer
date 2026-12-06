import { cyberCameraEases, cyberCameraShakeMax, type CyberCameraKey } from "@foundation/contracts";
import { readChoice, readList, readNumber, readRecord, readTime } from "./validation-primitives.js";

/**
 * 校验场景的镜头关键帧：时间必须落在场景内，缩放与坐标在舞台范围内；运动曲线与震动强度可选，缺省时不写入。
 *
 * @param value - 未信任的关键帧数组。
 * @param span - 场景时间区间。
 * @param durationMs - 单期总时长。
 * @param label - 场景名称。
 * @returns 按时间排序的关键帧。
 * @throws {Error} 关键帧越界、运动曲线未知或震动强度超出 0 到上限时抛出。
 */
export function readCamera(value: unknown, span: { startMs: number; endMs: number }, durationMs: number, label: string): CyberCameraKey[] {
  return readList(value, `${label}镜头`, 0, 1_000).map((item, index) => {
    const fields = readRecord(item, `${label}第 ${index + 1} 个镜头关键帧`);
    const atMs = readTime(fields.atMs, durationMs, `${label}镜头时间`);
    if (atMs < span.startMs || atMs > span.endMs) throw new Error(`${label}镜头关键帧必须在场景时间内。`);
    const key: CyberCameraKey = { atMs, zoom: readNumber(fields.zoom, 1, 2.5, `${label}镜头缩放`),
      x: readNumber(fields.x, 0, 480, `${label}镜头横坐标`), y: readNumber(fields.y, 0, 270, `${label}镜头纵坐标`) };
    if (fields.ease != null) key.ease = readChoice(fields.ease, cyberCameraEases, `${label}镜头运动曲线`);
    if (fields.shake != null) key.shake = readNumber(fields.shake, 0, cyberCameraShakeMax, `${label}镜头震动`);
    return key;
  }).sort((left, right) => left.atMs - right.atMs);
}
