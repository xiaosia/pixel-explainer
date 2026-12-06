import type { CyberCharacterLook } from "@foundation/contracts";
import { readChoice, readRecord } from "./validation-primitives.js";

const color = /^#[0-9a-f]{6}$/iu;

/**
 * 校验骨架角色的外观参数：年龄段、发型、发色、肤色、服装、服装颜色、点缀色、眼镜与胡子。
 *
 * @param value - 未信任的外观。
 * @param label - 出错时的名称。
 * @returns 外观。
 * @throws {Error} 字段缺失或取值不合法时抛出。
 */
export function readCharacterLook(value: unknown, label: string): CyberCharacterLook {
  const look = readRecord(value, label);
  return {
    age: readChoice(look.age, ["kid", "adult", "old"] as const, `${label}年龄段`),
    hair: readChoice(look.hair, ["short", "spiky", "long", "bun", "bald", "cap"] as const, `${label}发型`),
    hairColor: readColor(look.hairColor, `${label}发色`), skin: readColor(look.skin, `${label}肤色`),
    outfit: readChoice(look.outfit, ["suit", "hoodie", "shirt", "dress"] as const, `${label}服装`),
    outfitColor: readColor(look.outfitColor, `${label}服装颜色`), accent: readColor(look.accent, `${label}点缀色`),
    glasses: look.glasses === true, beard: look.beard === true,
  };
}

/** 校验 #rrggbb 颜色并转为小写。 */
function readColor(value: unknown, label: string): string {
  if (typeof value !== "string" || !color.test(value)) throw new Error(`${label}必须是 #rrggbb 颜色。`);
  return value.toLowerCase();
}
