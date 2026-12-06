import type { LibraryFigure } from "./character-library.js";
import type { CyberTone } from "./cyber-episode.js";

/** 角色年龄段：决定身高比例与发色默认值。 */
export type CyberAge = "kid" | "adult" | "old";

/** 发型；cap 为戴帽子。 */
export type CyberHair = "short" | "spiky" | "long" | "bun" | "bald" | "cap";

/** 服装轮廓。 */
export type CyberOutfit = "suit" | "hoodie" | "shirt" | "dress";

/** 角色外观：整期固定，跨镜头保持一致。颜色均为 #rrggbb。 */
export interface CyberCharacterLook {
  age: CyberAge;
  hair: CyberHair;
  hairColor: string;
  skin: string;
  outfit: CyberOutfit;
  outfitColor: string;
  accent: string;
  glasses: boolean;
  beard: boolean;
}

/** 一期中的角色：编号、名字与外观；来自角色库时带外观快照 figure，舞台优先使用它。 */
export interface CyberCharacter {
  id: string;
  name: string;
  look: CyberCharacterLook;
  figure?: LibraryFigure;
}

/** 角色姿势。 */
export type CyberActorPose = "idle" | "point" | "cheer" | "slump" | "think" | "shrug" | "hold-up" | "reach" | "wave";

/** 头顶表情气泡。 */
export type CyberEmote = "!" | "?" | "..." | "heart" | "sweat" | "anger" | "idea" | "money";

/** 角色进场方式。 */
export type CyberActorEnter = "none" | "pop" | "walk-left" | "walk-right";

/** 角色退场方式。 */
export type CyberActorExit = "none" | "fade" | "walk-left" | "walk-right";

/** 拿起道具时的效果：直接出现、弹出获得、变身升级（闪光）。 */
export type CyberHoldEffect = "none" | "pop" | "morph";

/** 角色在节拍内的一个动作；时间均为绝对毫秒。throw 把手里的道具抛出画面。 */
export type CyberActorAction =
  | { kind: "walk"; atMs: number; toX: number }
  | { kind: "pose"; atMs: number; pose: CyberActorPose }
  | { kind: "face"; atMs: number; facing: "left" | "right" }
  | { kind: "emote"; atMs: number; emote: CyberEmote }
  | { kind: "say"; atMs: number; endMs: number; text: string }
  | { kind: "hold"; atMs: number; propId: string | null; effect: CyberHoldEffect }
  | { kind: "throw"; atMs: number; direction: "left" | "right" }
  | { kind: "give"; atMs: number; propId: string; to: string }
  | { kind: "jump"; atMs: number };

/** 角色表演节拍：站位、尺寸、进退场与动作序列。x 为脚底中心，ground 为地面高度（480×270 坐标）。 */
export interface CyberActorBeat {
  id: string;
  kind: "actor";
  startMs: number;
  endMs: number;
  characterId: string;
  x: number;
  ground: number;
  size: number;
  facing: "left" | "right";
  enter: CyberActorEnter;
  exit: CyberActorExit;
  actions: CyberActorAction[];
}

/** 人群情绪。 */
export type CyberCrowdMood = "idle" | "cheer" | "panic" | "sad" | "run-left" | "run-right";

/** 人群节拍：一排排剪影小人，情绪随时间切换。 */
export interface CyberCrowdBeat {
  id: string;
  kind: "crowd";
  startMs: number;
  endMs: number;
  x0: number;
  x1: number;
  ground: number;
  rows: number;
  count: number;
  tone: CyberTone;
  moods: { atMs: number; mood: CyberCrowdMood }[];
}
