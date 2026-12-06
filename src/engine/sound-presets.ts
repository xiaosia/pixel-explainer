import type { PixelSound, PixelSoundTrigger } from "@foundation/contracts";

/** 内置音效的来源信息：随程序发布，不标作者署名。 */
const meta = { author: "内置", license: "随程序发布", version: 1, tags: ["内置"], createdAt: "2026-10-13T00:00:00.000Z" } as const;

/**
 * 构造一个内置音效。
 *
 * @param id - 音效编号。
 * @param name - 中文名。
 * @param trigger - 触发事件。
 * @param description - 一句话说明。
 * @param params - ZzFX 参数数组，顺序：音量、随机性、频率、起音、持续、释放、波形、曲线、滑音、滑音加速、跳音、跳音时间、重复、噪声、调制、位压缩、延迟、持续音量、衰减、颤音、滤波。
 * @returns 内置音效。
 */
function preset(id: string, name: string, trigger: PixelSoundTrigger, description: string, params: number[]): PixelSound {
  return { format: "pixel-sound/v1", id, name, description, trigger, enabled: true, volume: 0.6, engine: { kind: "zzfx", params }, meta: { ...meta, tags: [...meta.tags] }, source: "builtin" };
}

/** 内置音效库：覆盖角色动作与金币堆崩散；隐喻道具逐项出现与判定已有内置提示音，这里不重复提供。 */
export const builtinSounds: readonly PixelSound[] = [
  preset("pickup-chime", "拾取叮", "actor.get", "拿到道具的清脆两连音", [1, 0, 988, 0, 0.03, 0.2, 0, 1, 0, 0, 494, 0.05, 0, 0, 0, 0, 0, 0.8]),
  preset("upgrade-rise", "升级上扬", "actor.upgrade", "道具变身时的上扬音", [1, 0, 330, 0, 0.06, 0.4, 0, 1, 12, 0, 330, 0.12, 0, 0, 0, 0, 0.05, 0.9, 0.05]),
  preset("give-swish", "递出滑音", "actor.give", "递东西时轻快上滑", [0.8, 0, 300, 0.03, 0.04, 0.18, 0, 1, 15, 0, 0, 0, 0, 0.2]),
  preset("jump-blip", "起跳", "actor.jump", "短促的上扬起跳声", [0.9, 0, 240, 0, 0.04, 0.16, 0, 1, 28]),
  preset("throw-whoosh", "抛出呼啸", "actor.throw", "把东西扔出画面的风声", [0.7, 0, 400, 0.04, 0.05, 0.22, 4, 1, -6, 0, 0, 0, 0, 1, 0, 0, 0, 0.7, 0, 0, 2000]),
  preset("cheer-trill", "欢呼颤音", "actor.cheer", "角色欢呼时的快速上行颤音", [0.8, 0, 660, 0, 0.1, 0.3, 0, 1, 0, 0, 330, 0.08, 0.1]),
  preset("slump-down", "垂头下行", "actor.slump", "沮丧时缓缓下降的低音", [0.9, 0, 330, 0.02, 0.12, 0.4, 0, 1, -12]),
  preset("surprise-stab", "惊讶短促", "actor.surprise", "头顶出现感叹号时的锯齿短音", [0.8, 0, 880, 0, 0.02, 0.1, 2, 1, 0, 0, 200, 0.04]),
  preset("coin-rain", "金币叮当", "metaphor.drain", "金币堆崩散时一连串细碎叮当", [0.8, 0, 1800, 0, 0.02, 0.12, 0, 1, 0, 0, 0, 0, 0.05, 0, 0, 0, 0, 0.7, 0, 0.2]),
];
