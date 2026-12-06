/** 像素讲解舞台的逻辑分辨率；导出时按整数倍最近邻放大。 */
export const pixelStageWidth = 480;
export const pixelStageHeight = 270;

/** 像素人物发型；只描述外观，动画骨架对所有题材共用。 */
export type PixelHairStyle = "short" | "long" | "topknot";

/** 像素人物服装轮廓。 */
export type PixelOutfit = "suit" | "robe";

/** 像素人物配件。 */
export type PixelAccessory = "none" | "glasses";

/** 可换装的讲解人物外观参数，颜色均为 #rrggbb。 */
export interface PixelCharacterLook {
  hairStyle: PixelHairStyle;
  outfit: PixelOutfit;
  accessory: PixelAccessory;
  hairColor: string;
  skinColor: string;
  outfitColor: string;
  trimColor: string;
}

/** 单期讲解的场景色调，颜色均为 #rrggbb。 */
export interface PixelEpisodePalette {
  sky: string;
  floor: string;
  panel: string;
  accent: string;
  keyword: string;
}

/** 背景来源：AI 生成图片资产（渲染时像素化）或代码绘制的兜底场景。 */
export interface PixelEpisodeBackground {
  assetId: string | null;
}

/** 单行字幕；keywords 中出现的词以强调色绘制。 */
export interface PixelSubtitle {
  startMs: number;
  endMs: number;
  text: string;
  keywords: string[];
}

/** 人物开口说话的时间区间。 */
export interface PixelSpeechSpan {
  startMs: number;
  endMs: number;
}

/** 资料卡组件数据：标题加最多四行要点。 */
export interface PixelCardData {
  title: string;
  lines: string[];
}

/** 柱状图单根柱子。 */
export interface PixelBarDatum {
  label: string;
  value: number;
}

/** 柱状图组件数据；source 为真实数据出处，示意数据须写明“示意”。 */
export interface PixelBarChartData {
  title: string;
  unit: string;
  bars: PixelBarDatum[];
  source: string;
}

/** 与题材无关的讲解组件事件。 */
export type PixelBeat =
  | { id: string; startMs: number; endMs: number; component: "card"; data: PixelCardData }
  | { id: string; startMs: number; endMs: number; component: "bar-chart"; data: PixelBarChartData };

/** 讲解组件类型。 */
export type PixelBeatComponent = PixelBeat["component"];

/** 一期像素讲解的完整时间轴规格，渲染结果只由该规格和时间决定。 */
export interface PixelEpisode {
  version: 1;
  title: string;
  durationMs: number;
  palette: PixelEpisodePalette;
  character: PixelCharacterLook;
  background: PixelEpisodeBackground;
  speech: PixelSpeechSpan[];
  subtitles: PixelSubtitle[];
  beats: PixelBeat[];
}
