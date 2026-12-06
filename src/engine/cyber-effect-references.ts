import type { CyberBeat, PixelEffect } from "@foundation/contracts";

/**
 * 核对节拍引用的 AI 定制特效都存在，且 fx 节拍引用的是关键时刻特效、卡片引用的是同类卡片特效。
 *
 * @param beats - 节拍。
 * @param effects - 本期定制特效。
 * @returns 不返回值。
 * @throws {Error} 引用缺失或类型不符时抛出。
 */
export function requireEffectReferences(beats: readonly CyberBeat[], effects: readonly PixelEffect[]): void {
  const byId = new Map(effects.map((effect) => [effect.id, effect]));
  for (const beat of beats) {
    const effectId = "effectId" in beat ? beat.effectId : undefined;
    if (!effectId) continue;
    const effect = byId.get(effectId);
    const expected = beat.kind === "fx" ? "moment" : beat.kind;
    if (!effect) throw new Error(`节拍 ${beat.id} 引用的定制特效 ${effectId} 不存在。`);
    if (effect.target !== expected) throw new Error(`节拍 ${beat.id} 引用的定制特效 ${effectId} 用途不符。`);
  }
}
