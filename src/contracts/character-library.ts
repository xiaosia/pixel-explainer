import type { CyberCharacterLook } from "./cyber-cast.js";

/** 角色库的标准动作：编剧按动作名指挥，缺少的动作由舞台退回到最接近的动作。 */
export type LibraryAction =
  | "idle" | "walk" | "run" | "talk" | "wave" | "point" | "cheer" | "jump" | "think" | "surprised"
  | "sad" | "cry" | "collapse" | "angry" | "shrug" | "sleep" | "smug" | "hold-up";

/** 全部标准动作，按"必需、推荐、可选"排列。 */
export const libraryActions: readonly LibraryAction[] = [
  "idle", "walk", "talk", "wave", "point", "cheer", "jump", "think", "surprised", "sad", "hold-up",
  "run", "cry", "collapse", "angry", "shrug", "sleep", "smug",
];

/** 动作中文名，用于界面与编剧目录。 */
export const libraryActionLabels: Record<LibraryAction, string> = {
  idle: "待机", walk: "走路", run: "跑", talk: "说话", wave: "挥手", point: "指向", cheer: "欢呼", jump: "跳",
  think: "思考", surprised: "惊讶", sad: "沮丧", cry: "哭", collapse: "瘫倒", angry: "生气", shrug: "摊手",
  sleep: "打瞌睡", smug: "得意", "hold-up": "举起",
};

/** 精灵动作的播放方式：循环，或播一次后停在最后一帧。 */
export type LibrarySpriteMode = "loop" | "once";

/** 规整图集中的一个动作：占一行，帧从左到右排列；facing 为原图朝向。 */
export interface LibrarySpriteAction {
  action: LibraryAction;
  row: number;
  frames: number;
  frameMs: number;
  mode: LibrarySpriteMode;
  facing: "right" | "left";
}

/**
 * 图片角色：上传后自动裁切成规整图集（每格同尺寸、角色水平居中、脚底对齐到 footY）。
 * bodyHeight 为待机帧角色的实际像素高度，用于统一换算到舞台尺寸。
 */
export interface LibrarySpriteBody {
  kind: "sprite";
  atlasAssetId: string;
  cellWidth: number;
  cellHeight: number;
  footY: number;
  bodyHeight: number;
  actions: LibrarySpriteAction[];
}

/** 字符画像素网格：每行等宽，字符对应色板中的颜色，"." 为透明。 */
export type LibraryPixels = string[];

/** 二维坐标 [x, y]，单位为所属零件网格的像素。 */
export type LibraryPoint = [number, number];

/** 手臂造型：自然下垂必填，举起与前伸可选。 */
export interface LibraryArmShape {
  pixels: LibraryPixels;
  shoulder: LibraryPoint;
  hand: LibraryPoint;
}

/** 配饰：挂在头或身体上，front 为 true 时画在前臂之前。 */
export interface LibraryAccessory {
  on: "head" | "body";
  at: LibraryPoint;
  front: boolean;
  pixels: LibraryPixels;
}

/** 代码角色（pixel-character/v1）：AI 只写外观零件，动作由舞台骨架统一驱动。角色朝右绘制，不画外描边。 */
export interface LibraryCodeSource {
  format: "pixel-character/v1";
  palette: Record<string, string>;
  body: { pixels: LibraryPixels; neck: LibraryPoint; shoulder: LibraryPoint; hip: LibraryPoint; depth: number };
  head: { pixels: LibraryPixels; neck: LibraryPoint; eyes: LibraryPoint; mouth: LibraryPoint };
  arm: { down: LibraryArmShape; up?: LibraryArmShape; forward?: LibraryArmShape };
  leg: { pixels: LibraryPixels; hip: LibraryPoint };
  eyes: Partial<Record<"open" | "closed" | "happy" | "sad" | "angry" | "shock", LibraryPixels>> & { open: LibraryPixels; closed: LibraryPixels };
  mouth: Partial<Record<"closed" | "open" | "smile" | "frown", LibraryPixels>> & { closed: LibraryPixels; open: LibraryPixels };
  accessories: LibraryAccessory[];
}

/** 代码角色。 */
export interface LibraryCodeBody {
  kind: "code";
  source: LibraryCodeSource;
}

/** 骨架角色：编剧在项目里用外观参数捏出的角色，由代码骨架绘制，动作齐全、能拿道具。 */
export interface LibraryRigBody {
  kind: "rig";
  look: CyberCharacterLook;
}

/** 角色外观数据：图片、代码或骨架。 */
export type LibraryCharacterBody = LibrarySpriteBody | LibraryCodeBody | LibraryRigBody;

/** 舞台上使用的角色外观：外观数据与相对身高（1 为标准身高）。 */
export interface LibraryFigure {
  body: LibraryCharacterBody;
  height: number;
}

/** 角色库中的角色。 */
export interface LibraryCharacter {
  id: string;
  name: string;
  /** 身份、性格与口头禅，写进编剧目录。 */
  description: string;
  figure: LibraryFigure;
  createdAt: string;
  updatedAt: string;
}

/** 保存角色的请求；图片角色首次保存时附带规整图集 PNG，atlasAssetId 由主进程填写。 */
export interface LibraryCharacterSaveInput {
  id: string | null;
  name: string;
  description: string;
  figure: LibraryFigure;
  atlasPng: Uint8Array | null;
}
