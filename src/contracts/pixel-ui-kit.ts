import type { CyberTone } from "./cyber-episode.js";

/** 界面组件名：导演按名字选用，外观由界面库决定，行为与过渡由代码决定。 */
export const cyberUiComponents = ["chapter-bar", "counter", "float-text", "dialog", "choice", "skill-card", "item-get", "unlock",
  "gauge", "exp", "quest", "buff", "item-card", "inventory", "level-card", "timer", "combo", "level-up", "confirm", "result", "game-over",
  "versus", "scale", "craft", "gacha", "stat-panel", "skill-tree", "level-map", "leaderboard", "equip", "save", "letterbox", "loading", "pause", "warning"] as const;

/** 界面组件名类型。 */
export type CyberUiComponent = typeof cyberUiComponents[number];

/** 界面组件的锚点：画面上的固定区域，布局器按锚点摆放并避让。 */
export const cyberUiAnchors = ["top-left", "top-right", "center", "side-left", "side-right", "bottom"] as const;

/** 已实现版式变体的组件及其可选版式；第一项是默认版式，没列出的组件只有一种版式。 */
export const cyberUiVariants = {
  dialog: ["window", "speech", "cinema"],
  counter: ["window", "pill", "stack"],
  "skill-card": ["card", "banner", "list"],
} as const satisfies Partial<Record<CyberUiComponent, readonly string[]>>;

/** 界面组件锚点类型。 */
export type CyberUiAnchor = typeof cyberUiAnchors[number];

/** 界面库的配色。 */
export interface PixelUiPalette {
  fill: string;
  inner: string;
  border: string;
  light: string;
  shadow: string;
  accent: string;
  good: string;
  bad: string;
  text: string;
  dim: string;
}

/** 界面库的边框参数：边框完全由代码按这些参数绘制。 */
export interface PixelUiFrame {
  /** 描边粗细，1 到 3 像素。 */
  border: 1 | 2 | 3;
  /** 是否有凸起的高光与阴影。 */
  bevel: boolean;
  /** 四角装饰：铆钉、切角或无。 */
  corner: "rivet" | "notch" | "none";
  /** 外发光强度 0–0.6。 */
  glow: number;
  /** 窗口外形：方块、圆角、切角、双线框、只画四角的准星框；缺省为方块。 */
  shape?: PixelUiShape;
  /** 窗口底面质感：纯色、半透明玻璃、分级渐变、扫描线、网点；缺省为纯色。 */
  surface?: PixelUiSurface;
  /** 标题样式：顶边标签页、燕尾彩带、嵌在边框上的标题字、胶囊；缺省为标签页。 */
  title?: PixelUiTitle;
}

/** 皮肤可选值。 */
export const pixelUiSkins = ["pixel", "paper", "comic", "desktop"] as const;
/** 皮肤。 */
export type PixelUiSkin = typeof pixelUiSkins[number];
/** 窗口外形可选值。 */
export const pixelUiShapes = ["block", "round", "cut", "double", "bracket"] as const;
/** 窗口外形。 */
export type PixelUiShape = typeof pixelUiShapes[number];
/** 窗口底面质感可选值。 */
export const pixelUiSurfaces = ["solid", "glass", "gradient", "scanline", "dither"] as const;
/** 窗口底面质感。 */
export type PixelUiSurface = typeof pixelUiSurfaces[number];
/** 标题样式可选值。 */
export const pixelUiTitles = ["tab", "ribbon", "legend", "chip"] as const;
/** 标题样式。 */
export type PixelUiTitle = typeof pixelUiTitles[number];

/** 动效风格档位：利落、弹跳、柔和；只在固定范围内调整时长与回弹。 */
export type PixelUiMotion = "snappy" | "bouncy" | "soft";

/** 界面库：一套界面的外观描述，保存为 kit.json；组件行为不在其中。 */
export interface PixelUiKit {
  id: string;
  name: string;
  description: string;
  tags: string[];
  palette: PixelUiPalette;
  frame: PixelUiFrame;
  /** 皮肤：整套画法家族——像素游戏窗口、手账纸片、美漫分镜、复古桌面窗口；缺省为像素。皮肤不同，窗口、标题、文字描边与进退场动效都不同。 */
  skin?: PixelUiSkin;
  /** 标题字体：sans 黑体或 mono 等宽像素风。 */
  font: "sans" | "mono";
  motion: PixelUiMotion;
  /** 组件的版式变体，键为组件名，值为变体名；没写的组件用默认版式。 */
  variants: Partial<Record<CyberUiComponent, string>>;
  /** 图标名到内置图标名的对应；缺失的图标直接用同名内置图标。 */
  icons: Record<string, string>;
}

/** 库里的界面库：来源为内置或本地文件夹。 */
export type PixelUiKitEntry = PixelUiKit & { source: "builtin" | "local" };

/** 界面库列表：库内容、读取失败的文件夹与库目录。 */
export interface PixelUiKitLibrary {
  kits: PixelUiKitEntry[];
  issues: { folder: string; message: string }[];
  folder: string;
}

/** 计数器的一次数值变化：从 from 滚动到 to。 */
export interface CyberUiValue {
  atMs: number;
  from: number | null;
  to: number;
  decimals: number;
  prefix: string;
  suffix: string;
}

/** 界面组件里随台词出现的一项文字。 */
export interface CyberUiItem {
  text: string;
  atMs: number;
}

/** 选择框的选择：光标在 atMs 点击第 pick 项（从 0 开始）。 */
export interface CyberUiChoice {
  pick: number;
  atMs: number;
}

/** 界面组件节拍：由分镜决定何时显示哪个组件，显示在哪个锚点，写什么内容。 */
export interface CyberUiBeat {
  id: string;
  kind: "ui";
  startMs: number;
  endMs: number;
  component: CyberUiComponent;
  anchor: CyberUiAnchor;
  title: string;
  text: string;
  icon: string;
  tone: CyberTone;
  /** 技能卡与结算的星级 0–3；物品详情卡的稀有度 0–4。 */
  level: number;
  items: CyberUiItem[];
  values: CyberUiValue[];
  choice: CyberUiChoice | null;
}
