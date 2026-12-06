import { defaultUiKit } from "@foundation/pixel-explainer";
import { cyberUiAnchors, type CyberEpisode, type CyberUiAnchor, type CyberUiBeat, type CyberUiComponent, type PixelUiKit } from "@foundation/contracts";
import { uiVariant } from "./cyber-ui-kit";

/** 界面组件在舞台上的矩形（480×270 逻辑坐标）。 */
export interface UiRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 字幕占用的区域上沿：组件不能压到字幕。 */
const subtitleTop = 226;
const margin = 8;
const top = 30;
/** 桌面窗口皮肤把标题栏画在内容区上方，布局时要预留的高度。 */
const desktopBar = 15;

/**
 * 组件的尺寸：选择框随选项数增高；对话框、计数器、技能卡按界面库选的版式取尺寸，其余固定。
 *
 * @param beat - 界面组件节拍。
 * @param kit - 界面库。
 * @returns 宽高。
 */
export function uiSize(beat: CyberUiBeat, kit: PixelUiKit): { width: number; height: number } {
  const variant = variantSize(beat, kit);
  if (variant) return variant;
  const sizes: Record<CyberUiComponent, { width: number; height: number }> = {
    "chapter-bar": { width: 480, height: 16 }, counter: { width: 104, height: 24 }, "float-text": { width: 90, height: 16 },
    dialog: { width: 300, height: 58 }, choice: { width: 200, height: 30 + beat.items.length * 18 },
    "skill-card": { width: 132, height: 120 }, "item-get": { width: 150, height: 28 }, unlock: { width: 170, height: 28 },
    gauge: { width: 130, height: 26 }, exp: { width: 140, height: 26 }, quest: { width: 140, height: 28 + beat.items.length * 15 },
    buff: { width: 132, height: 38 }, "item-card": { width: 160, height: 76 }, inventory: { width: 156, height: 20 + Math.ceil(Math.max(5, beat.items.length) / 5) * 28 },
    "level-card": { width: 200, height: 48 }, timer: { width: 100, height: 26 }, combo: { width: 90, height: 34 }, "level-up": { width: 170, height: 64 },
    confirm: { width: 210, height: 30 + beat.items.length * 18 }, result: { width: 220, height: 84 }, "game-over": { width: 230, height: 58 },
    versus: { width: 240, height: 46 }, scale: { width: 190, height: 108 }, craft: { width: 246, height: 70 }, gacha: { width: 120, height: 136 },
    "stat-panel": { width: 156, height: 20 + Math.min(6, beat.items.length) * 17 }, "skill-tree": { width: 200, height: 126 }, "level-map": { width: 240, height: 78 },
    leaderboard: { width: 156, height: 20 + Math.min(6, beat.items.length) * 17 }, equip: { width: 170, height: 130 }, save: { width: 128, height: 28 },
    letterbox: { width: 480, height: 270 }, loading: { width: 170, height: 40 }, pause: { width: 480, height: 270 }, warning: { width: 200, height: 58 },
  };
  return sizes[beat.component];
}

/**
 * 版式变体的尺寸：只有改变了外轮廓的版式才在这里列出。
 *
 * @returns 宽高；默认版式返回 null。
 */
function variantSize(beat: CyberUiBeat, kit: PixelUiKit): { width: number; height: number } | null {
  if (beat.component === "dialog") return { window: null, speech: { width: 300, height: 52 }, cinema: { width: 300, height: 54 } }[uiVariant(kit, "dialog")];
  if (beat.component === "counter") return uiVariant(kit, "counter") === "stack" ? { width: 104, height: 36 } : null;
  if (beat.component !== "skill-card") return null;
  const rows = Math.max(1, Math.min(3, beat.items.length));
  return { card: null, banner: { width: 160, height: 86 }, list: { width: 150, height: 28 + rows * 14 } }[uiVariant(kit, "skill-card")];
}

/** 整屏组件：不占布局位置，也不与其他组件避让，只做透明度过渡。 */
export const fullScreenComponents: ReadonlySet<CyberUiComponent> = new Set<CyberUiComponent>(["chapter-bar", "letterbox", "pause"]);

/**
 * 各锚点没有空位时依次尝试的备选锚点。画面中央留给道具与角色：写了 center 的组件改放右上角，
 * 备选里也不再出现 center，只有飘字这种一闪而过的小提示仍可居中。
 */
const fallbacks: Record<CyberUiAnchor, CyberUiAnchor[]> = {
  "top-left": ["top-left", "top-right", "side-left"], "top-right": ["top-right", "top-left", "side-right"],
  center: ["top-right", "top-left", "side-right", "side-left"], "side-left": ["side-left", "top-left", "top-right"],
  "side-right": ["side-right", "top-right", "top-left"], bottom: ["bottom", "side-left", "side-right"],
};

/** 允许留在画面中央的组件。 */
const centerAllowed: ReadonlySet<CyberUiComponent> = new Set<CyberUiComponent>(["float-text"]);

/**
 * 锚点对应的矩形位置。
 *
 * @param anchor - 锚点。
 * @param size - 组件宽高。
 * @returns 组件矩形。
 */
function place(anchor: CyberUiAnchor, size: { width: number; height: number }): UiRect {
  const { width, height } = size;
  const middle = Math.round((subtitleTop + top - height) / 2);
  const spots: Record<CyberUiAnchor, [number, number]> = {
    "top-left": [margin, top], "top-right": [480 - margin - width, top], center: [Math.round((480 - width) / 2), middle - 20],
    "side-left": [margin, middle], "side-right": [480 - margin - width, middle], bottom: [Math.round((480 - width) / 2), subtitleTop - height - 6],
  };
  const [x, y] = spots[anchor];
  return { x, y, width, height };
}

/**
 * 两个矩形是否相交（含 4 像素间隙）。
 *
 * @returns 相交时为 true。
 */
function overlaps(left: UiRect, right: UiRect): boolean {
  return left.x < right.x + right.width + 4 && right.x < left.x + left.width + 4 && left.y < right.y + right.height + 4 && right.y < left.y + left.height + 4;
}

const placements = new WeakMap<CyberEpisode, Map<string, UiRect>>();

/**
 * 为全片的界面组件分配位置：按开始时间依次处理，只与时间上重叠的已摆放组件避让；首选锚点被占用时顺延到备选锚点。
 * 整片只算一次并缓存，组件位置在显示期间不会因为别的组件进出而跳动。桌面窗口皮肤在内容区上方多留标题栏的高度。
 *
 * @param episode - 赛博规格。
 * @returns 组件编号到矩形的映射；顶部章节条不参与布局。
 */
export function uiPlacements(episode: CyberEpisode): Map<string, UiRect> {
  const cached = placements.get(episode);
  if (cached) return cached;
  const result = new Map<string, UiRect>();
  const kit = episode.uiKit ?? defaultUiKit;
  const chrome = kit.skin === "desktop" ? desktopBar : 0;
  const beats = episode.beats.filter((beat): beat is CyberUiBeat => beat.kind === "ui" && !fullScreenComponents.has(beat.component))
    .sort((left, right) => left.startMs - right.startMs);
  const placed: { beat: CyberUiBeat; rect: UiRect }[] = [];
  for (const beat of beats) {
    const content = uiSize(beat, kit);
    const size = { width: content.width, height: content.height + chrome };
    const rivals = placed.filter((item) => item.beat.startMs < beat.endMs && beat.startMs < item.beat.endMs);
    const preferred = centerAllowed.has(beat.component) ? [beat.anchor] : fallbacks[beat.anchor];
    const options = [...new Set([...preferred, ...cyberUiAnchors])].filter((anchor) => anchor !== "center" || centerAllowed.has(beat.component));
    const rect = options.map((anchor) => place(anchor, size)).find((candidate) => !rivals.some((item) => overlaps(candidate, item.rect)))
      ?? place(options[0]!, size);
    placed.push({ beat, rect });
    result.set(beat.id, { ...rect, y: rect.y + chrome, height: content.height });
  }
  placements.set(episode, result);
  return result;
}
