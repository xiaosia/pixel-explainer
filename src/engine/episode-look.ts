import type { PixelCharacterLook, PixelEpisodePalette } from "@foundation/contracts";
import { readRecord, readText } from "./validation-primitives.js";

const hairStyles = ["short", "long", "topknot"] as const;
const outfits = ["suit", "robe"] as const;
const accessories = ["none", "glasses"] as const;
const paletteKeys = ["sky", "floor", "panel", "accent", "keyword"] as const;
const lookColorKeys = ["hairColor", "skinColor", "outfitColor", "trimColor"] as const;

/**
 * 校验场景色调，所有颜色必须为 #rrggbb。
 *
 * @param value - 来自手写文件或文本模型输出的未信任色调对象。
 * @returns 只包含已知键的规范化色调。
 * @throws {Error} 缺少颜色或颜色格式不合法时抛出。
 */
export function readPixelPalette(value: unknown): PixelEpisodePalette {
  const record = readRecord(value, "场景色调");
  return Object.fromEntries(paletteKeys.map((key) =>
    [key, readColor(record[key], `场景色调 ${key}`)])) as unknown as PixelEpisodePalette;
}

/**
 * 校验可换装人物外观，限制在骨架支持的发型、服装和配件内。
 *
 * @param value - 未信任的人物外观对象。
 * @returns 规范化后的人物外观。
 * @throws {Error} 枚举值未知或颜色格式不合法时抛出。
 */
export function readPixelCharacterLook(value: unknown): PixelCharacterLook {
  const record = readRecord(value, "人物外观");
  const colors = Object.fromEntries(lookColorKeys.map((key) =>
    [key, readColor(record[key], `人物外观 ${key}`)]));
  return {
    hairStyle: readOption(record.hairStyle, hairStyles, "人物发型"),
    outfit: readOption(record.outfit, outfits, "人物服装"),
    accessory: readOption(record.accessory, accessories, "人物配件"),
    ...colors,
  } as PixelCharacterLook;
}

/**
 * 读取 #rrggbb 颜色并统一为小写。
 *
 * @param value - 未信任的颜色值。
 * @param label - 出错时展示给用户的字段名。
 * @returns 小写 #rrggbb 颜色。
 * @throws {Error} 值不是六位十六进制颜色时抛出。
 */
function readColor(value: unknown, label: string): string {
  const text = readText(value, label, 7);
  if (!/^#[0-9a-f]{6}$/iu.test(text)) throw new Error(`${label}必须是 #rrggbb 颜色。`);
  return text.toLowerCase();
}

/**
 * 读取有限枚举值。
 *
 * @param value - 未信任的枚举值。
 * @param options - 允许的取值列表。
 * @param label - 出错时展示给用户的字段名。
 * @returns 命中的枚举值。
 * @throws {Error} 值不在允许列表内时抛出。
 */
function readOption<T extends string>(value: unknown, options: readonly T[], label: string): T {
  if (typeof value === "string" && (options as readonly string[]).includes(value)) return value as T;
  throw new Error(`${label}只能是 ${options.join("、")}。`);
}
