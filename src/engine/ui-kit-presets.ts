import type { PixelUiKit } from "@foundation/contracts";

/** 内置界面库“霓虹赛博”：由现有赛博卡片的深蓝底、钢蓝凸起边框、金色铆钉与青色高光整理而来。 */
export const neonCyberUiKit: PixelUiKit = {
  id: "neon-cyber",
  name: "霓虹赛博",
  description: "深蓝底、钢蓝凸起边框、金色铆钉与青色高光，延续现有赛博卡片的样子。",
  tags: ["赛博", "霓虹", "内置"],
  palette: { fill: "#0d1428", inner: "#18233f", border: "#3d5a8a", light: "#9ff6f2", shadow: "#05070f", accent: "#ffc94d",
    good: "#4dffb0", bad: "#ff4d6d", text: "#ffffff", dim: "#5d6f93" },
  frame: { border: 2, bevel: true, corner: "rivet", glow: 0.25, shape: "block", surface: "solid", title: "tab" },
  font: "sans",
  motion: "snappy",
  variants: {},
  icons: {},
};

/** 内置界面库“复古 RPG”：深蓝渐变底、白色双线框、标题嵌在边框上，像早年的角色扮演游戏菜单。 */
const retroRpgUiKit: PixelUiKit = {
  id: "retro-rpg", name: "复古 RPG", description: "深蓝渐变底配白色双线框，标题嵌在边框上，适合历史、成长与冒险叙事。",
  tags: ["复古", "RPG", "内置"],
  palette: { fill: "#1a2266", inner: "#2b3a99", border: "#e8e8f0", light: "#ffffff", shadow: "#06081e", accent: "#ffd34d",
    good: "#6cf08a", bad: "#ff5a5a", text: "#ffffff", dim: "#8a93c8" },
  frame: { border: 2, bevel: false, corner: "none", glow: 0, shape: "double", surface: "gradient", title: "legend" },
  font: "sans", motion: "snappy", variants: { counter: "stack", "skill-card": "list" }, icons: {},
};

/** 内置界面库“糖果软萌”：粗圆角粉边、网点底、胶囊标题与弹跳动效。 */
const candyPopUiKit: PixelUiKit = {
  id: "candy-pop", name: "糖果软萌", description: "粗圆角粉色边框、网点底和胶囊标题，弹跳登场，适合生活、情感与轻松科普。",
  tags: ["可爱", "糖果", "内置"],
  palette: { fill: "#3b1e4a", inner: "#5a3270", border: "#ff8fc7", light: "#ffd6ec", shadow: "#1a0a22", accent: "#ffe066",
    good: "#7cf2c0", bad: "#ff6b8b", text: "#fff7fb", dim: "#b08ac2" },
  frame: { border: 3, bevel: true, corner: "none", glow: 0.1, shape: "round", surface: "dither", title: "chip" },
  font: "sans", motion: "bouncy", variants: { dialog: "speech", counter: "pill" }, icons: {},
};

/** 内置界面库“终端 HUD”：半透明扫描线底、只画四角的绿色准星框、等宽字。 */
const terminalHudUiKit: PixelUiKit = {
  id: "terminal-hud", name: "终端 HUD", description: "半透明扫描线底、四角准星框与绿色等宽字，像抬头显示器，适合技术、数据与黑客题材。",
  tags: ["终端", "HUD", "内置"],
  palette: { fill: "#03140c", inner: "#0b2e1b", border: "#3dff9a", light: "#b6ffd6", shadow: "#000805", accent: "#ffd84d",
    good: "#3dff9a", bad: "#ff5050", text: "#d6ffe6", dim: "#4f8a68" },
  frame: { border: 1, bevel: false, corner: "none", glow: 0.3, shape: "bracket", surface: "scanline", title: "legend" },
  font: "mono", motion: "snappy", variants: { dialog: "cinema", counter: "stack", "skill-card": "list" }, icons: {},
};

/** 内置界面库“机甲战术”：切角深灰装甲板、橙色边框与燕尾彩带标题。 */
const mechaTacticalUiKit: PixelUiKit = {
  id: "mecha-tactical", name: "机甲战术", description: "切角深灰装甲板、橙色边框和燕尾彩带标题，适合商业竞争、战略与工业题材。",
  tags: ["机甲", "战术", "内置"],
  palette: { fill: "#1a1d22", inner: "#2c3139", border: "#ff7a1a", light: "#ffc08a", shadow: "#08090b", accent: "#ffd23f",
    good: "#5be37d", bad: "#ff3b3b", text: "#f2f2f2", dim: "#7d8591" },
  frame: { border: 2, bevel: true, corner: "none", glow: 0, shape: "cut", surface: "solid", title: "ribbon" },
  font: "mono", motion: "snappy", variants: { counter: "pill", "skill-card": "banner" }, icons: {},
};

/** 非像素皮肤用不到的边框参数，统一填一份。 */
const plainFrame: PixelUiKit["frame"] = { border: 1, bevel: false, corner: "none", glow: 0 };

/** 内置界面库“手账纸片”：米色横格纸片歪贴在画面上，和纸胶带标题，墨色字，柔和落下。 */
const paperNoteUiKit: PixelUiKit = {
  id: "paper-note", name: "手账纸片", skin: "paper", description: "米色横格纸片歪贴在画面上，和纸胶带当标题，墨色手账感，适合生活、读书与个人成长。",
  tags: ["手账", "纸张", "浅色", "内置"],
  palette: { fill: "#f6eedb", inner: "#e9dcbf", border: "#b49a74", light: "#fffaf0", shadow: "#2a211a", accent: "#d9573b",
    good: "#3d8b4f", bad: "#c73a32", text: "#2a211a", dim: "#8f7d63" },
  frame: plainFrame, font: "sans", motion: "soft", variants: { counter: "stack" }, icons: {},
};

/** 内置界面库“美漫分镜”：粗黑描边白格子、错位投影、网点与斜体说明框，转着弹出。 */
const comicPanelUiKit: PixelUiKit = {
  id: "comic-panel", name: "美漫分镜", skin: "comic", description: "粗黑描边的白色漫画格、实心投影和网点，标题是倾斜的彩色说明框，适合热点、反转与故事讲解。",
  tags: ["漫画", "波普", "浅色", "内置"],
  palette: { fill: "#ffffff", inner: "#ececec", border: "#111111", light: "#35c4f0", shadow: "#111111", accent: "#e8262b",
    good: "#1fb35a", bad: "#ff3b30", text: "#111111", dim: "#7a7a7a" },
  frame: plainFrame, font: "sans", motion: "bouncy", variants: { dialog: "speech", counter: "pill" }, icons: {},
};

/** 内置界面库“复古桌面”：灰色立体窗口、深蓝标题栏与关闭按钮，像老电脑里的弹窗。 */
const retroDesktopUiKit: PixelUiKit = {
  id: "retro-desktop", name: "复古桌面", skin: "desktop", description: "灰色立体边框、深蓝渐变标题栏和关闭按钮，像老电脑弹窗，适合互联网、软件与怀旧题材。",
  tags: ["桌面", "怀旧", "浅色", "内置"],
  palette: { fill: "#c0c0c0", inner: "#ffffff", border: "#000080", light: "#ffffff", shadow: "#000000", accent: "#000080",
    good: "#008000", bad: "#c00000", text: "#000000", dim: "#808080" },
  frame: plainFrame, font: "sans", motion: "snappy", variants: { "skill-card": "list" }, icons: {},
};

/** 内置界面库列表；项目没有选用界面库时用第一项。 */
export const builtinUiKits: readonly PixelUiKit[] = [neonCyberUiKit, paperNoteUiKit, comicPanelUiKit, retroDesktopUiKit, retroRpgUiKit, candyPopUiKit,
  terminalHudUiKit, mechaTacticalUiKit];

/** 项目没有选用界面库时使用的默认界面库。 */
export const defaultUiKit: PixelUiKit = neonCyberUiKit;
