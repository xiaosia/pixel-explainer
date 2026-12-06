import type { PixelLibraryIssue } from "./pixel-effect.js";

/** 资源来源：内置随程序发布、本地为用户自己保存或导入、共享为将来的公共素材库（只读，复制到本地后可编辑）。 */
export type LibrarySource = "builtin" | "local" | "shared";

/** 各类资源库共用的来源信息块，写在资源描述文件里；来源（source）不写进文件，由读取位置决定。 */
export interface LibraryMeta {
  author: string;
  license: string;
  version: number;
  tags: string[];
  createdAt: string;
}

/** 音效触发事件：由规格里的角色动作与隐喻道具推导出发生时刻。 */
export const pixelSoundTriggers = ["actor.get", "actor.upgrade", "actor.give", "actor.jump", "actor.throw", "actor.cheer", "actor.slump",
  "actor.surprise", "metaphor.item", "metaphor.verdict", "metaphor.drain"] as const;

/** 音效触发事件类型。 */
export type PixelSoundTrigger = typeof pixelSoundTriggers[number];

/** 触发事件的中文名，供音效库界面展示。 */
export const pixelSoundTriggerLabels: Record<PixelSoundTrigger, string> = {
  "actor.get": "角色拿到道具", "actor.upgrade": "道具变身升级", "actor.give": "角色递出道具", "actor.jump": "角色跳起",
  "actor.throw": "角色抛出道具", "actor.cheer": "角色欢呼", "actor.slump": "角色垂头", "actor.surprise": "角色惊讶",
  "metaphor.item": "隐喻道具逐项出现", "metaphor.verdict": "隐喻道具判定", "metaphor.drain": "金币堆崩散",
};

/** 音效引擎：zzfx 为 ZzFX 参数数组（最多 21 个数），sample 为同文件夹下的音频文件（预留，暂未播放）。 */
export type PixelSoundEngine = { kind: "zzfx"; params: number[] } | { kind: "sample"; file: string };

/** 一个音效：触发事件、引擎与音量；启用的音效会在对应事件发生时播放。 */
export interface PixelSound {
  format: "pixel-sound/v1";
  id: string;
  name: string;
  description: string;
  trigger: PixelSoundTrigger;
  enabled: boolean;
  /** 音量系数 0–1。 */
  volume: number;
  engine: PixelSoundEngine;
  meta: LibraryMeta;
  /** 读取时标注的来源，不写进描述文件。 */
  source?: LibrarySource;
}

/** 音效库列表：内置音效与本地音效合并后的结果。 */
export interface PixelSoundLibrary {
  sounds: PixelSound[];
  issues: PixelLibraryIssue[];
  folder: string;
}
