import type { CyberTransition } from "./cyber-episode.js";
import { defaultOpeningOptions, defaultOpeningTemplate, type PixelOpeningLibrary } from "./pixel-opening.js";

/** 渲染风格：预览与导出时应用，修改后无需重新编排。 */
export interface CyberRenderStyle {
  /** 高光泛光强度 0–1。 */
  bloom: number;
  /** 离光源越远越暗的程度 0–1。 */
  shade: number;
  /** 是否绘制前景虚化光斑。 */
  lens: boolean;
  /** 卡片揭示时背景压暗程度 0–1。 */
  focusDim: number;
  /** 章节标签条：每章开头出现、一直显示或隐藏。 */
  hud: "auto" | "always" | "hidden";
  /** 字幕字号。 */
  subtitleSize: 18 | 20 | 22;
  /** 音效音量 0–1，0 为关闭音效（不影响配音）。 */
  sfxVolume: number;
  /** 本项目选用的界面库编号，界面库不存在时用内置的霓虹赛博。 */
  uiKit: string;
}

/** 默认转场规则：编剧没给新镜头写转场时使用。不再提供界面修改，旧设置里的值被忽略。 */
export interface PixelExplainerTransitionRules {
  newLocation: CyberTransition;
  returnLocation: CyberTransition;
  chapter: CyberTransition;
  /** 为 true 时优先使用编剧为镜头指定的转场。 */
  useDirector: boolean;
}

/** 像素讲解的全局设置：开头模板库；transitions 与 style 是旧版全局设置，style 只作为没设置过画面风格的项目的缺省值。 */
export interface PixelExplainerEffectSettings {
  transitions: PixelExplainerTransitionRules;
  style: CyberRenderStyle;
  openings: PixelOpeningLibrary;
}

/** 默认渲染风格。 */
export const defaultCyberRenderStyle: CyberRenderStyle = { bloom: 0.35, shade: 1, lens: true, focusDim: 0.45, hud: "hidden", subtitleSize: 20, sfxVolume: 0.6, uiKit: "neon-cyber" };

/** 默认全局设置。 */
export const defaultPixelExplainerEffects: PixelExplainerEffectSettings = {
  transitions: { newLocation: "dissolve", returnLocation: "cut", chapter: "dissolve", useDirector: true },
  style: defaultCyberRenderStyle,
  openings: { defaultId: defaultOpeningTemplate.id, defaults: defaultOpeningOptions },
};
