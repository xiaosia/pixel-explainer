import type { GenerationTask } from "./generation-task.js";
import type { LibraryCharacter, LibraryCharacterSaveInput } from "./character-library.js";
import type { CyberRenderStyle, PixelExplainerEffectSettings } from "./pixel-explainer-effects.js";
import type { PixelOpeningOptions } from "./pixel-opening.js";
import type { PixelEffect, PixelEffectLibrary, PixelLibraryKind } from "./pixel-effect.js";
import type { PixelAtmosphere, PixelAtmosphereLibrary } from "./pixel-atmosphere.js";
import type { PixelUiKit, PixelUiKitEntry, PixelUiKitLibrary } from "./pixel-ui-kit.js";
import type { PixelSound, PixelSoundLibrary } from "./pixel-sound.js";

/** 像素讲解业务标识，与项目 business_type 一致。 */
export const pixelExplainerBusinessId = "pixel-explainer";

/** 像素讲解视频任务的目标类型。 */
export const pixelExplainerVideoTargetType = "pixel-explainer.video";

/** 单个像素讲解项目的可编辑规格与已导出视频。 */
export interface PixelExplainerProject {
  projectId: string;
  name: string;
  episodeJson: string;
  videoAssetId: string | null;
  videoCurrent: boolean;
  videoTask: GenerationTask | null;
  updatedAt: string | null;
}

/** 保存单期规格文本；文本可以暂时不合法，导出前再完整校验。 */
export interface SavePixelExplainerInput {
  projectId: string;
  episodeJson: string;
}

/** 文案到视频流水线的任务目标类型。 */
export const pixelExplainerPlanTargetType = "pixel-explainer.plan";
export const pixelExplainerVoiceTargetType = "pixel-explainer.voice";
export const pixelExplainerImageTargetType = "pixel-explainer.image";
export const pixelExplainerEffectTargetType = "pixel-explainer.effect";

/** 流水线使用的模型、频道名与片头设置。 */
export interface PixelExplainerPipelineSettings {
  textModelId: string;
  voiceModelId: string;
  imageModelId: string;
  /** 图生图模型：道具多状态图以基础图为参考重绘；缺省或为空时不生成状态图。 */
  imageEditModelId?: string;
  channel: string;
  /** 开头模板编号：空字符串用默认模板，"none" 不使用片头。 */
  openingTemplateId: string;
  /** 本项目的片头设置；为 null 时沿用全局默认值。 */
  opening: PixelOpeningOptions | null;
  /** 角色替换：本期角色编号 → 角色库角色编号；编排时用库里的外观代替编剧原定外观。 */
  castOverrides: Record<string, string>;
  /** 本项目的画面风格（光影、音效、焦点、界面与字幕），预览与导出立即生效；为 null 时沿用旧版全局设置。 */
  style: CyberRenderStyle | null;
  /** 生成时是否让特效设计专家为编剧点名的关键时刻与重点卡片现场设计特效；缺省开启。 */
  customEffects?: boolean;
  /** 重新生成时，台词原文与配音模型都没变的句子沿用上次的配音，不重新合成；缺省开启。 */
  reuseVoices?: boolean;
  /** 补充资料：自由文本（数据、表格、要点），不配音，只供编剧与特效设计取数做画面；缺省为空。 */
  notes?: string;
}

/** 启动一次文案到视频的生成。 */
export interface StartPixelExplainerPipelineInput extends PixelExplainerPipelineSettings {
  projectId: string;
  script: string;
}

/** 流水线阶段：未开始、编剧中、配音与素材生成中、已暂停（取消或部分失败，可继续）、时间轴已生成、失败。 */
export type PixelExplainerPipelineStage = "idle" | "planning" | "producing" | "paused" | "ready" | "failed";

/** 流水线状态：供工作台展示进度与警告。 */
export interface PixelExplainerPipelineStatus {
  projectId: string;
  script: string;
  settings: PixelExplainerPipelineSettings | null;
  stage: PixelExplainerPipelineStage;
  lineCount: number;
  voiceDone: number;
  voiceFailed: number;
  imageDone: number;
  imageFailed: number;
  imageTotal: number;
  /** AI 现场设计特效：已完成、失败与总数（未开启或编剧没点名时总数为 0）。 */
  effectDone: number;
  effectFailed: number;
  effectTotal: number;
  /** 回复多次未通过校验、改用内置版式的特效数；它们没有失败任务，不会出现在任务列表。 */
  effectFallback?: number;
  warnings: string[];
  error: string | null;
  compiledAt: string | null;
}

/** 渲染层可调用的像素讲解操作。 */
export interface PixelExplainerApi {
  get(projectId: string): Promise<PixelExplainerProject>;
  save(input: SavePixelExplainerInput): Promise<PixelExplainerProject>;
  startVideo(projectId: string): Promise<GenerationTask>;
  cancelVideo(projectId: string): Promise<void>;
  exportVideo(projectId: string): Promise<string | null>;
  importImage(projectId: string): Promise<string | null>;
  getPipeline(projectId: string): Promise<PixelExplainerPipelineStatus>;
  startPipeline(input: StartPixelExplainerPipelineInput): Promise<PixelExplainerPipelineStatus>;
  cancelPipeline(projectId: string): Promise<PixelExplainerPipelineStatus>;
  compilePipeline(projectId: string): Promise<PixelExplainerPipelineStatus>;
  /** 分镜标记预览：不配音、不生图，按字数估算每句时长编译出草稿时间轴。 */
  previewPipeline(input: StartPixelExplainerPipelineInput): Promise<PixelExplainerPipelineStatus>;
  savePipelineSettings(projectId: string, settings: PixelExplainerPipelineSettings): Promise<PixelExplainerPipelineStatus>;
  getEffects(): Promise<PixelExplainerEffectSettings>;
  saveEffects(settings: PixelExplainerEffectSettings): Promise<PixelExplainerEffectSettings>;
  listCharacters(): Promise<LibraryCharacter[]>;
  saveCharacter(input: LibraryCharacterSaveInput): Promise<LibraryCharacter>;
  deleteCharacter(characterId: string): Promise<void>;
  listEffectLibrary(): Promise<PixelEffectLibrary>;
  saveEffect(effect: PixelEffect): Promise<PixelEffect>;
  deleteEffect(effectId: string): Promise<void>;
  listSoundLibrary(): Promise<PixelSoundLibrary>;
  saveSound(sound: PixelSound): Promise<PixelSound>;
  deleteSound(soundId: string): Promise<void>;
  listAtmosphereLibrary(): Promise<PixelAtmosphereLibrary>;
  saveAtmosphere(atmosphere: PixelAtmosphere): Promise<PixelAtmosphere>;
  deleteAtmosphere(atmosphereId: string): Promise<void>;
  listUiKitLibrary(): Promise<PixelUiKitLibrary>;
  saveUiKit(kit: PixelUiKit): Promise<PixelUiKitEntry>;
  deleteUiKit(kitId: string): Promise<void>;
  /** 打开库目录（特效或角色）。 */
  openLibraryFolder(kind: PixelLibraryKind): Promise<void>;
  /** 选择一个或多个资源文件夹复制进库，返回导入的编号；取消时返回空数组。 */
  importLibraryFolders(kind: PixelLibraryKind): Promise<string[]>;
}
