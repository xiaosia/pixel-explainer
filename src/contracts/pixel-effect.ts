/** 特效库规范（pixel-effect/v1），完整说明见 docs/pixel-library-spec.md。 */

/** 特效的用途：替代某种卡片，或 moment（编剧点名的关键时刻，生成时由 AI 现场设计的全屏特效）。 */
export type PixelEffectTarget = "compare" | "quote" | "checklist" | "big-number" | "moment";

/** 可以进入特效库、参与卡片版式轮换的卡片类型。 */
export const pixelEffectTargets: readonly Exclude<PixelEffectTarget, "moment">[] = ["compare", "quote", "checklist", "big-number"];

/** 全部用途，供校验。 */
export const allPixelEffectTargets: readonly PixelEffectTarget[] = [...pixelEffectTargets, "moment"];

/** 用途中文名。 */
export const pixelEffectTargetLabels: Record<PixelEffectTarget, string> = {
  compare: "VS 对比", quote: "金句", checklist: "清单", "big-number": "大数字", moment: "关键时刻",
};

/** 特效出场方式。 */
export type PixelEffectReveal = "auto" | "fly" | "scan" | "drop" | "none";

/** 图层类型。 */
export type PixelEffectLayerType = "panel" | "text" | "rect" | "bar" | "icon" | "sparks" | "flash";

/** 图层绘制条件。 */
export type PixelEffectWhen = "always" | "pending" | "judged" | "winner" | "loser";

/** 进场动画。 */
export type PixelEffectEnter = "none" | "fade" | "pop" | "slam" | "slide-left" | "slide-right" | "slide-up" | "slide-down" | "drop" | "grow-x" | "grow-y" | "type";

/** 退场动画。 */
export type PixelEffectExit = "none" | "fade" | "shrink" | "slide-left" | "slide-right" | "slide-up" | "slide-down";

/** 持续动画。 */
export type PixelEffectLoop = "bob" | "pulse" | "blink" | "shake" | "sway";

/** 像素图标。 */
export type PixelEffectIcon = "coin" | "gem" | "star" | "check" | "cross" | "heart" | "lock" | "arrow";

/** 进度条数值来源。 */
export type PixelEffectBarValue = "progress" | "items" | "count" | number;

/** 一个声明式图层；各类型的专用字段见规范 2.5。 */
export interface PixelEffectLayer {
  type: PixelEffectLayerType;
  x: number;
  y: number;
  width?: number;
  height?: number;
  from?: string;
  to?: string;
  when?: PixelEffectWhen;
  side?: "left" | "right";
  repeat?: "items";
  step?: { x: number; y: number };
  enter?: { type: PixelEffectEnter; ms?: number };
  exit?: { type: PixelEffectExit; ms?: number };
  loop?: { type: PixelEffectLoop; amount?: number; periodMs?: number };
  text?: string;
  size?: number;
  font?: "sans" | "mono";
  bold?: boolean;
  color?: string;
  outline?: string | null;
  align?: "left" | "center" | "right";
  wrap?: number;
  lineHeight?: number;
  accent?: string;
  tab?: string;
  tabColor?: string;
  alpha?: number;
  background?: string;
  value?: PixelEffectBarValue;
  shape?: PixelEffectIcon;
  scale?: number;
  count?: number;
}

/** 特效占据的画面矩形（480×270 逻辑坐标）。 */
export interface PixelEffectBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 一个库特效：effect.json 的内容。 */
export interface PixelEffect {
  format: "pixel-effect/v1";
  id: string;
  name: string;
  description: string;
  target: PixelEffectTarget;
  enabled: boolean;
  bounds: PixelEffectBounds;
  reveal: PixelEffectReveal;
  layers: PixelEffectLayer[];
  script: string | null;
  sample?: Record<string, unknown>;
}

/** 库目录中读取失败的资源：文件夹名与原因。 */
export interface PixelLibraryIssue {
  folder: string;
  message: string;
}

/** 特效库列表。 */
export interface PixelEffectLibrary {
  effects: PixelEffect[];
  issues: PixelLibraryIssue[];
  folder: string;
}

/** 资源库种类。 */
export type PixelLibraryKind = "effects" | "characters" | "sounds" | "atmospheres" | "ui-kits";
