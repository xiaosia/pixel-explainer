import { defaultCyberRenderStyle, defaultPixelExplainerEffects, type CyberRenderStyle, type CyberTransition,
  type PixelExplainerEffectSettings } from "@foundation/contracts";
import { readOpeningLibrary } from "./opening-input.js";
import { readChoice, readNumber, readRecord } from "./validation-primitives.js";

const transitions: readonly CyberTransition[] = ["cut", "dissolve", "slide", "zoom", "iris", "glitch"];

/**
 * 校验全局转场与特效设置；缺少的字段用默认值补齐。
 *
 * @param value - 未信任的设置。
 * @returns 设置。
 * @throws {Error} 字段类型或取值不合法时抛出。
 */
export function readEffectSettings(value: unknown): PixelExplainerEffectSettings {
  const record = readRecord(value ?? {}, "转场与特效设置");
  const rules = readRecord(record.transitions ?? {}, "转场规则");
  const defaults = defaultPixelExplainerEffects.transitions;
  return {
    transitions: {
      newLocation: readChoice(rules.newLocation ?? defaults.newLocation, transitions, "新地点转场"),
      returnLocation: readChoice(rules.returnLocation ?? defaults.returnLocation, transitions, "回到旧地点转场"),
      chapter: readChoice(rules.chapter ?? defaults.chapter, transitions, "换章转场"),
      useDirector: rules.useDirector === undefined ? defaults.useDirector : rules.useDirector === true,
    },
    style: readRenderStyle(record.style ?? {}),
    openings: readOpeningLibrary(record.openings, (record.style ?? {}) as Record<string, unknown>),
  };
}

/**
 * 校验渲染风格；缺少的字段用默认值补齐。
 *
 * @param value - 未信任的风格。
 * @returns 渲染风格。
 * @throws {Error} 取值越界时抛出。
 */
export function readRenderStyle(value: unknown): CyberRenderStyle {
  const record = readRecord(value ?? {}, "渲染风格");
  const base = defaultCyberRenderStyle;
  const size = Number(record.subtitleSize ?? base.subtitleSize);
  if (size !== 18 && size !== 20 && size !== 22) throw new Error("字幕字号只能是 18、20 或 22。");
  return {
    bloom: readNumber(record.bloom ?? base.bloom, 0, 1, "泛光强度"),
    shade: readNumber(record.shade ?? base.shade, 0, 1, "明暗强度"),
    lens: record.lens === undefined ? base.lens : record.lens === true,
    focusDim: readNumber(record.focusDim ?? base.focusDim, 0, 1, "揭示压暗"),
    hud: readChoice(record.hud ?? base.hud, ["auto", "always", "hidden"] as const, "界面显示"),
    subtitleSize: size,
    sfxVolume: readNumber(record.sfxVolume ?? base.sfxVolume, 0, 1, "音效音量"),
    uiKit: typeof record.uiKit === "string" && /^[a-z0-9-]{1,64}$/u.test(record.uiKit) ? record.uiKit : base.uiKit,
  };
}

