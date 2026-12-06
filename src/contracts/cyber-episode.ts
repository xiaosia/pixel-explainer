import type { PixelEpisode, PixelSubtitle } from "./pixel-episode.js";
import type { CyberActorBeat, CyberCharacter, CyberCrowdBeat } from "./cyber-cast.js";
import type { CyberRenderStyle } from "./pixel-explainer-effects.js";
import type { PixelOpeningOptions } from "./pixel-opening.js";
import type { PixelEffect } from "./pixel-effect.js";
import type { PixelAtmosphere } from "./pixel-atmosphere.js";
import type { PixelSound } from "./pixel-sound.js";
import type { CyberPropKit, CyberPropTimeline } from "./cyber-prop-kit.js";
import type { CyberUiBeat, PixelUiKit } from "./pixel-ui-kit.js";

/** 赛博主题在 480×270 逻辑坐标中排版，按 2 倍合成以支持平滑镜头，导出时再放大 2 倍到 1080p。 */
export const cyberStageScale = 2;

/** 场景的氛围光效编号：内置光效或光效库里的光效，none 表示没有；旧项目的 rain、particles 仍是内置光效。 */
export type CyberAmbience = string;

/** 赛博主题强调色。 */
export type CyberTone = "cyan" | "orange" | "green" | "red" | "white";

/**
 * 镜头运动曲线（从上一个关键帧运动到这一帧的方式）：
 * smooth 缓入缓出、linear 匀速、punch 猛推（起步快、末端急停）、overshoot 冲过头再回弹、cut 到点硬切。
 */
export type CyberCameraEase = "smooth" | "linear" | "punch" | "overshoot" | "cut";
export const cyberCameraEases: readonly CyberCameraEase[] = ["smooth", "linear", "punch", "overshoot", "cut"];

/** 镜头震动强度上限（舞台像素）。 */
export const cyberCameraShakeMax = 8;

/**
 * 镜头关键帧：全片时间、缩放倍数与对准的世界坐标（480×270 逻辑坐标）。
 * ease 为到达这一帧的运动曲线（缺省 smooth）；shake 为到达这一刻的冲击震动强度（舞台像素，缺省不震）。
 */
export interface CyberCameraKey {
  atMs: number;
  zoom: number;
  x: number;
  y: number;
  ease?: CyberCameraEase;
  shake?: number;
}

/** 场景陈设：道具图片摆在地面上，脚底中心 x、地面高度 ground、高度 height（480×270 坐标）。 */
export interface CyberDecor {
  propId: string;
  x: number;
  ground: number;
  height: number;
}

/** 景别：远景交代环境，中景拍角色与道具，特写只拍一个道具（聚光、背景虚化）。 */
export type CyberShot = "wide" | "medium" | "close";

/** 进入场景的转场：硬切、叠化、横移、推进、圆形展开、故障。 */
export type CyberTransition = "cut" | "dissolve" | "slide" | "zoom" | "iris" | "glitch";

/** 一个场景：时间区间、所属章节、背景、陈设、进入转场与镜头。镜头为空时按场景内容自动运镜。 */
export interface CyberScene {
  id: string;
  startMs: number;
  endMs: number;
  chapter: number;
  backgroundAssetId: string | null;
  backgroundPrompt: string;
  ambience: CyberAmbience;
  decor: CyberDecor[];
  transition: CyberTransition;
  shot: CyberShot;
  focus: string | null;
  illustrated: boolean;
  camera: CyberCameraKey[];
}

/** 可在多个场景复用的道具：名称、生图提示词与图片资产（为空时显示占位框）。 */
export interface CyberProp extends CyberPropKit {
  id: string;
  name: string;
  prompt: string;
  assetId: string | null;
}

/** 道具进场方式。 */
export type CyberPropEnter = "pop" | "drop" | "slide" | "fade";

/** 道具持续动作。 */
export type CyberPropMotion = "float" | "spin" | "pulse" | "none";

/** 一段配音在时间轴上的位置。 */
export interface CyberNarrationClip {
  assetId: string;
  startMs: number;
  durationMs: number;
}

/** 清单中的一项，到 atMs 时打勾出现。 */
export interface CyberChecklistItem {
  text: string;
  atMs: number;
}

/** 对比面板的一侧。 */
export interface CyberCompareSide {
  title: string;
  text: string;
}

/** 终端中的一行输出。 */
export interface CyberTerminalLine {
  text: string;
  tone: CyberTone;
}

/** 增长图上的印章。 */
export interface CyberChartStamp {
  index: number;
  atMs: number;
  text: string;
}

/** 场景隐喻道具的画法：把抽象概念画成场景里的实物。 */
export const cyberMetaphorVariants = ["payslip", "pedestals", "tracks", "coin-pile", "wheel"] as const;

/** 场景隐喻道具的画法类型。 */
export type CyberMetaphorVariant = typeof cyberMetaphorVariants[number];

/** 隐喻道具上随台词出现的一项文字。slots 为图片位：每项是角色编号或道具编号，空串表示用代码画的默认形象。 */
export interface CyberMetaphorItem {
  text: string;
  atMs: number;
}

/** 与题材无关的赛博节拍组件。 */
export type CyberBeat =
  | { id: string; kind: "coin-drop"; atMs: number; endMs: number; label: string }
  | { id: string; kind: "coin-split"; startMs: number; endMs: number; generations: number; stepMs: number; label: string }
  | { id: string; kind: "growth-chart"; startMs: number; endMs: number; values: number[]; revealStepMs: number;
    surgeFrom: number; surgeStartMs: number; surgeStepMs: number; counterLabel: string; counterPrefix: string; highlight: CyberChartStamp | null;
    finalStamp: CyberChartStamp | null }
  | { id: string; kind: "stamp"; atMs: number; endMs: number; text: string; tone: CyberTone; x: number; y: number }
  | { id: string; kind: "terminal"; startMs: number; endMs: number; title: string; lines: CyberTerminalLine[];
    question: string; answer: "Y" | "N"; clickAtMs: number; result: CyberTerminalLine }
  | { id: string; kind: "alert"; startMs: number; endMs: number }
  | { id: string; kind: "achievement"; atMs: number; endMs: number; headline: string; text: string; collect: boolean }
  | ({ id: string; kind: "prop"; startMs: number; endMs: number; propId: string; x: number; y: number; size: number;
    enter: CyberPropEnter; motion: CyberPropMotion; label: string; morphTo: { propId: string; atMs: number } | null } & CyberPropTimeline)
  | { id: string; kind: "title-card"; atMs: number; endMs: number; kicker: string; title: string }
  | { id: string; kind: "opening"; startMs: number; endMs: number; template: string; title: string; tagline: string; chapters: string[] }
  | { id: string; kind: "quote"; startMs: number; endMs: number; text: string; source: string; effectId?: string }
  | { id: string; kind: "checklist"; startMs: number; endMs: number; title: string; items: CyberChecklistItem[]; effectId?: string }
  | { id: string; kind: "compare"; startMs: number; endMs: number; left: CyberCompareSide; right: CyberCompareSide;
    verdict: "left" | "right" | null; verdictAtMs: number | null; effectId?: string }
  | { id: string; kind: "big-number"; startMs: number; endMs: number; from: number; to: number; decimals: number;
    prefix: string; suffix: string; label: string; countMs: number; effectId?: string }
  | { id: string; kind: "metaphor"; startMs: number; endMs: number; variant: CyberMetaphorVariant; title: string;
    items: CyberMetaphorItem[]; verdict: number | null; verdictAtMs: number | null; slots: string[] }
  | { id: string; kind: "fx"; startMs: number; endMs: number; effectId: string; text: string; keywords: string[] }
  | CyberUiBeat
  | CyberActorBeat
  | CyberCrowdBeat;

/** 节拍组件类型。 */
export type CyberBeatKind = CyberBeat["kind"];

/** 赛博主题单期规格：画面只由该规格、背景素材和时间决定。 */
export interface CyberEpisode {
  version: 2;
  theme: "cyber";
  title: string;
  channel: string;
  durationMs: number;
  chapters: string[];
  props: CyberProp[];
  cast: CyberCharacter[];
  scenes: CyberScene[];
  beats: CyberBeat[];
  subtitles: PixelSubtitle[];
  narration: CyberNarrationClip[];
  /** 渲染风格；缺省用默认值，预览与导出时由全局特效设置覆盖。 */
  style?: CyberRenderStyle;
  /** 片头与署名设置：编排时写入项目设置的快照，预览与导出时由项目当前设置覆盖；缺省用默认值。 */
  opening?: PixelOpeningOptions;
  /** 已启用的库特效：预览与导出时由特效库覆盖，参与同类卡片的版式轮换；缺省只用内置版式。 */
  effects?: PixelEffect[];
  /** 音效库中已启用的音效（预览与导出时由库覆盖），按触发事件在对应动作发生时播放。 */
  sounds?: PixelSound[];
  /** 光效库中已启用的光效（预览与导出时由库覆盖）；场景按 ambience 编号取用，找不到时用同编号的内置光效。 */
  atmospheres?: PixelAtmosphere[];
  /** 本期生成时 AI 现场设计的特效：只被 fx 节拍与带 effectId 的卡片引用，不参与轮换，也不会被特效库覆盖。 */
  customEffects?: PixelEffect[];
  /** 界面库：预览与导出时由项目选用的界面库覆盖；缺省用内置的霓虹赛博。 */
  uiKit?: PixelUiKit;
}

/** 像素讲解支持的全部规格：v1 经典主题与 v2 赛博主题。 */
export type ExplainerEpisode = PixelEpisode | CyberEpisode;
