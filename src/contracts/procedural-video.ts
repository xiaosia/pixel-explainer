/**
 * 可恢复的程序化视频任务输入：只保存舞台页面名、场景规格与图片资产 ID，执行时再解析资产。
 * scene 由舞台页面自行校验，主进程只负责逐帧取像素与编码；soundCues 存在时合成音效轨，audioClips 存在时混入人声。
 */
export interface ProceduralVideoInput {
  projectId: string;
  page: string;
  scene: unknown;
  imageAssetIds: Record<string, string>;
  durationMs: number;
  fps: number;
  scale: number;
  soundCues?: SoundCue[];
  paperSoundCues?: { atMs: number; kind: "swish" | "pin" | "tape" | "stamp" | "paper"; gain?: number }[];
  audioClips?: ProceduralAudioClip[];
}

/** 放在时间轴上的一段音频资产（例如逐句配音）。 */
export interface ProceduralAudioClip {
  assetId: string;
  startMs: number;
  role?: "narration" | "background";
  gain?: number;
  durationMs?: number;
}

/** 程序化音效类型：由主进程合成，可复现。 */
export type SoundCueKind = "impact" | "pop" | "tick" | "glitch" | "alert" | "click" | "chime" | "whoosh" | "zzfx";

/** 一个音效节拍。pitch 只对音调类音效生效，单位 Hz；gain 为音量系数（缺省为 1）。 */
export interface SoundCue {
  kind: SoundCueKind;
  atMs: number;
  pitch: number;
  gain?: number;
  /** zzfx 音效的参数数组；其他类型不用。 */
  params?: number[];
  /** 同组音效按最小间隔去重；缺省按类型分组。库音效用触发事件分组，不同音效互不吞掉。 */
  group?: string;
}
