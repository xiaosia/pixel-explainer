import type { CyberCharacter } from "./cyber-cast.js";
import type { PixelEffect } from "./pixel-effect.js";
import type { CyberAmbience, CyberBeatKind, CyberShot, CyberTransition } from "./cyber-episode.js";
import type { CyberPropKind, CyberPropSlot } from "./cyber-prop-kit.js";

/** 地点里的一件陈设：引用道具表中的图片，摆在固定站位与远近，作为角色身后的场景布置。 */
export interface CyberPlanDecor {
  propId: string;
  position: string;
  distance: string;
  size: string;
}

/** 导演方案中的背景地点：多个场景可复用同一地点的背景图与陈设。 */
export interface CyberPlanLocation {
  id: string;
  prompt: string;
  ambience: CyberAmbience;
  decor: CyberPlanDecor[];
}

/** 导演方案中道具的一种状态：第一个状态是道具本来的样子，后面的状态以它为参考图生成。 */
export interface CyberPlanPropState {
  id: string;
  name: string;
  prompt: string;
}

/** 导演方案中的道具：生成一次，在多个场景中复用；可以有多个状态，承载文字或数字的道具有槽位。 */
export interface CyberPlanProp {
  id: string;
  name: string;
  prompt: string;
  kind?: CyberPropKind;
  states?: CyberPlanPropState[];
  slots?: CyberPropSlot[];
}

/** 一句口播：文字即配音与字幕，挂在章节与地点上；可指定景别、焦点（特写的道具或中景的角色）、进入这一镜的转场，
 * 以及按这句台词专门画的整幅插画提示词（任意景别都可写；生成后代替地点背景、陈设与程序角色）。 */
export interface CyberPlanLine {
  text: string;
  keywords: string[];
  chapter: number;
  location: string;
  shot: CyberShot;
  focus: string | null;
  transition: CyberTransition | null;
  illustration: string | null;
}

/**
 * 以“第几句”为锚点的节拍。line 为开始句，untilLine 为结束句（含）；
 * 其余字段与对应节拍组件相同，但时间都改为句子序号，由编译器按真实配音时长换算成毫秒。
 */
export type CyberPlanBeat = { kind: CyberBeatKind; line: number; untilLine: number } & Record<string, unknown>;

/** 方案中的角色：library 为角色库编号时，编排时换成库里的外观快照。 */
export type CyberPlanCharacter = CyberCharacter & { library?: string };

/** 文本模型输出的导演方案：不含任何毫秒时间。 */
export interface CyberDirectorPlan {
  title: string;
  channel: string;
  chapters: string[];
  locations: CyberPlanLocation[];
  props: CyberPlanProp[];
  cast: CyberPlanCharacter[];
  /** 开场：hookLines 句钩子之后插入片头；tagline 为片头标题下的一句话承诺。 */
  opening?: { hookLines: number; tagline: string };
  lines: CyberPlanLine[];
  beats: CyberPlanBeat[];
}

/** 一句口播的配音结果。 */
export interface CyberLineVoice {
  assetId: string;
  durationMs: number;
}

/** 分步编剧的中间稿：整体设定产出的方案底稿，随各章导演结果逐章合并；全部章节完成后才成为正式方案。 */
export interface CyberDirectorDrafts {
  plan: CyberDirectorPlan;
  /** 各章的画面思路，与 plan.chapters 对齐。 */
  ideas: string[];
  /** 已完成导演的章节序号。 */
  done: number[];
  /** 各章已提交的任务次数（含失败重试与补空档重写），键为章节序号。 */
  attempts: Record<string, number>;
  /** 各章待修正的反馈，键为章节序号。 */
  feedback: Record<string, string>;
}

/** 配音库的一条：某个配音模型对某句台词合成的结果，供重新生成时按原文复用。 */
export interface CyberVoiceBankEntry {
  text: string;
  modelId: string;
  assetId: string;
  durationMs: number;
}

/** 编译时可用的已生成素材：地点背景与道具图片。 */
export interface CyberPlanAssets {
  locations: Record<string, string>;
  props: Record<string, string>;
  shots?: Record<string, string>;
  /** AI 现场设计的特效，键为节拍序号（导演方案 beats 的下标）。 */
  effects?: Record<string, PixelEffect>;
  /** 未通过校验的特效回复，键同上；用于把错误发回模型修正。 */
  effectDrafts?: Record<string, { raw: string; error: string; attempt: number }>;
  /** 配音库：历次运行已合成的配音，按（配音模型，台词原文）复用。 */
  voiceBank?: CyberVoiceBankEntry[];
  /** 分步编剧第一步的大纲（标题、章节、钩子、整理后的口播句），第二步生成素材后合并为方案底稿。 */
  directorOutline?: Record<string, unknown>;
  /** 分步编剧的中间稿；方案定稿后保留，仅用于排查。 */
  directorDrafts?: CyberDirectorDrafts;
}
