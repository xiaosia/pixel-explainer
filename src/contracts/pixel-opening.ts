/** 片头风格：游戏开机（霓虹网格、读取条）、简洁标题、终端黑客、复古电视（像素地球与频道标志）。 */
export type PixelOpeningLook = "arcade" | "minimal" | "terminal" | "tv";

/** 片头主色。 */
export type PixelOpeningAccent = "cyan" | "magenta" | "gold" | "green";

/** 右上角署名：频道与标题、仅频道、仅标题、自定义文字或不显示。 */
export type PixelCreditMode = "both" | "channel" | "title" | "custom" | "none";

/** 开头模板：决定片头外观（风格与主色），可保存自定义组合。 */
export interface PixelOpeningTemplate {
  id: string;
  name: string;
  look: PixelOpeningLook;
  accent: PixelOpeningAccent;
}

/** 项目的片头设置：片头里的文字、时长、显示内容与正片右上角署名；频道名取项目设置里的频道名。 */
export interface PixelOpeningOptions {
  /** 为 false 时片头不打出频道名，改打读取文字。 */
  showChannel: boolean;
  /** 读取文字：不打出频道名时片头打出的文字，如 NOW LOADING、PRESS START。 */
  loading: string;
  /** 片头时长，2–6 秒；修改后重新编排生效。 */
  durationMs: number;
  showTagline: boolean;
  showChapters: boolean;
  /** 是否显示“本期 N 关 · 约 M 分钟”。 */
  showSummary: boolean;
  credit: PixelCreditMode;
  /** 自定义署名文字，最多 24 字；可用 {频道} 与 {标题} 代入。 */
  creditText: string;
}

/** 舞台绘制片头与署名时使用的完整设置：模板外观、项目片头设置与频道名。 */
export type PixelOpening = PixelOpeningTemplate & PixelOpeningOptions & { channel: string };

/** 全局开头模板设置：默认模板，以及项目还没有自己的片头设置时沿用的默认值。 */
export interface PixelOpeningLibrary {
  defaultId: string;
  defaults: PixelOpeningOptions;
  customTemplates?: PixelOpeningTemplate[];
}

/** 项目选择“不使用片头”时的模板编号。 */
export const noOpeningTemplateId = "none";

/** 片头风格名称。 */
export const pixelOpeningLookLabels: Record<PixelOpeningLook, string> = { arcade: "游戏开机", minimal: "简洁标题", terminal: "终端黑客", tv: "复古电视" };

/** 主色名称。 */
export const pixelOpeningAccentLabels: Record<PixelOpeningAccent, string> = { cyan: "青色", magenta: "洋红", gold: "金色", green: "绿色" };

/** 内置开头模板：每种风格配每种主色，编号为“风格-主色”。 */
export const pixelOpeningTemplates: readonly PixelOpeningTemplate[] = (["arcade", "tv", "terminal", "minimal"] as const).flatMap((look) =>
  (["cyan", "magenta", "gold", "green"] as const).map((accent) => ({
    id: `${look}-${accent}`, name: `${pixelOpeningLookLabels[look]} · ${pixelOpeningAccentLabels[accent]}`, look, accent })));

/** 内置的默认开头模板。 */
export const defaultOpeningTemplate: PixelOpeningTemplate = pixelOpeningTemplates[0]!;

/** 默认片头设置。 */
export const defaultOpeningOptions: PixelOpeningOptions = {
  showChannel: true, loading: "NOW LOADING", durationMs: 3_200, showTagline: true, showChapters: true, showSummary: true, credit: "both", creditText: "",
};
