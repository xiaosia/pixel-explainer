import { pixelSoundTriggers, type PixelSound, type PixelSoundEngine } from "@foundation/contracts";
import { libraryIdPattern } from "./effect-input.js";
import { readLibraryMeta } from "./library-meta-input.js";
import { readChoice, readList, readNumber, readRecord, readText } from "./validation-primitives.js";

/** ZzFX 参数的取值范围，与参数顺序一一对应：音量、随机性、频率、起音、持续、释放、波形、曲线、滑音、滑音加速、跳音、跳音时间、重复、噪声、调制、位压缩、延迟、持续音量、衰减、颤音、滤波。 */
const zzfxRanges: readonly (readonly [number, number])[] = [[0, 5], [0, 1], [0, 20_000], [0, 2], [0, 4], [0, 4], [0, 5], [0, 10], [-100, 100],
  [-100, 100], [-5_000, 5_000], [0, 2], [0, 2], [0, 10], [-1_000, 1_000], [0, 1], [0, 2], [0, 1], [0, 2], [0, 1], [-20_000, 20_000]];

/** ZzFX 各参数的缺省值（null 表示用缺省）；随机性固定为 0，保证预览与导出一致。 */
const zzfxDefaults = [1, 0, 220, 0, 0, 0.1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] as const;

/**
 * 校验一份 sound.json。错误信息带字段路径，可以直接复制给大模型修正。
 *
 * @param value - 未信任的 JSON 值。
 * @returns 补全缺省值后的音效。
 * @throws {Error} 任何字段不符合 pixel-sound/v1 规范时抛出。
 */
export function readPixelSound(value: unknown): PixelSound {
  const record = readRecord(value, "音效");
  if (record.format !== "pixel-sound/v1") throw new Error("format 必须是 \"pixel-sound/v1\"。");
  const id = readText(record.id, "id", 64);
  if (!libraryIdPattern.test(id)) throw new Error("id 只能用小写字母、数字和 -，且以字母或数字开头。");
  return {
    format: "pixel-sound/v1", id,
    name: readText(record.name, "name", 20),
    description: typeof record.description === "string" ? record.description.trim().slice(0, 200) : "",
    trigger: readChoice(record.trigger, pixelSoundTriggers, "trigger"),
    enabled: record.enabled !== false,
    volume: record.volume === undefined ? 0.6 : readNumber(record.volume, 0, 1, "volume"),
    engine: readEngine(record.engine),
    meta: readLibraryMeta(record.meta, new Date(0).toISOString()),
  };
}

/**
 * 校验音效引擎：zzfx 的参数个数与每项取值范围，sample 的文件名只能是同文件夹下的 wav。
 *
 * @param value - 未信任的 engine 字段。
 * @returns 引擎。
 * @throws {Error} 类型未知、参数越界或文件名不合法时抛出。
 */
function readEngine(value: unknown): PixelSoundEngine {
  const record = readRecord(value, "engine");
  const kind = readChoice(record.kind, ["zzfx", "sample"] as const, "engine.kind");
  if (kind === "sample") {
    const file = readText(record.file, "engine.file", 80);
    if (!/^[A-Za-z0-9._-]+\.wav$/u.test(file)) throw new Error("engine.file 只能是同文件夹下的 .wav 文件名。");
    return { kind, file };
  }
  const params = readList(record.params, "engine.params", 1, zzfxRanges.length).map((item, index) => {
    if (item === null) return zzfxDefaults[index]!;
    const [min, max] = zzfxRanges[index]!;
    return readNumber(item, min, max, `engine.params[${index}]`);
  });
  return { kind, params };
}
