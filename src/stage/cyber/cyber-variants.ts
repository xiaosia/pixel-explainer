import type { CyberBeat, CyberEpisode, PixelEffect, PixelEffectTarget } from "@foundation/contracts";
import { beatStart } from "@foundation/pixel-explainer";

/** 每种卡片的版式数量；同一期里同类卡片轮流换版式，避免连续两次长得一样。 */
export const layoutCounts: Partial<Record<CyberBeat["kind"], number>> = {
  compare: 4,
  quote: 4,
  checklist: 3,
  "big-number": 2,
};

/** 内置版式的名字与说明，顺序与各卡片绘制函数的版式序号一致；特效库页面使用。 */
export const builtInLayouts: Record<PixelEffectTarget, readonly { name: string; description: string }[]> = {
  compare: [
    { name: "路线抉择", description: "两个选项窗口左右滑入，光标在两项间犹豫，判定后胜方金边、败方打红叉。" },
    { name: "格斗对决", description: "双方血条轮流掉血，VS 砸下闪白，判定后败方血条清空、K.O. 砸下。" },
    { name: "天平称重", description: "天平从上方落下，横梁左右摇摆犹豫，判定后沉向胜方。" },
    { name: "能量拔河", description: "两块名牌下方一根能量条，交锋点来回推挤，判定后冲到败方尽头。" },
  ],
  quote: [
    { name: "对话框", description: "RPG 对话框自上而下展开，名牌写出处，逐字打出，▼ 闪烁。" },
    { name: "电影大字", description: "上下黑边推入，大字逐个落下，末行转金，下划线扫过。" },
    { name: "卷轴", description: "卷轴从中间展开，墨字逐字写出，最后盖一枚红印。" },
    { name: "霓虹招牌", description: "灯管边框顺时针点亮，字逐个闪烁亮起，偶尔接触不良。" },
  ],
  checklist: [
    { name: "主线任务", description: "右侧任务面板，讲到时打勾飘 +EXP，经验条增长，完成后弹横幅。" },
    { name: "收集栏", description: "一排空格子，宝石逐个落进格子并写出名字，集齐后横幅弹出。" },
    { name: "技能解锁", description: "左侧技能列表，锁头抖动崩开，行条点亮，全部解锁后横幅弹出。" },
  ],
  "big-number": [
    { name: "获得弹窗", description: "弹窗里金币旁数字滚动，落定时回弹并爆出火花。" },
    { name: "老虎机", description: "拉杆落下，每位数字是一个转轮，从左到右依次停在最终值。" },
  ],
  moment: [],
};

/** 揭示动画（蓄势、展开、高潮）的版式数量。 */
export const revealStyleCount = 3;

interface Ordinals { byKind: Map<string, number>; reveal: Map<string, number>; seed: number }

const cache = new WeakMap<CyberEpisode, Ordinals>();
const pins = new WeakMap<CyberEpisode, CardChoice>();
const revealKinds = new Set<CyberBeat["kind"]>(["quote", "checklist", "compare", "big-number", "achievement", "terminal", "growth-chart"]);

/** 一张卡片选中的版式：内置版式序号，或库特效。 */
export interface CardChoice {
  layout: number;
  custom: PixelEffect | null;
}

/**
 * 卡片在一期中的版式：卡片指定了 AI 定制版式时直接用它；否则内置版式与已启用的同类库特效排在一起，
 * 按同类卡片的出场顺序轮换，起点由片名决定，让不同期的同类卡片也不总从同一版开始。
 *
 * @param episode - 赛博规格。
 * @param beat - 卡片节拍。
 * @returns 选中的内置版式或库特效。
 */
export function cardChoice(episode: CyberEpisode, beat: CyberBeat): CardChoice {
  const pinned = pins.get(episode);
  if (pinned) return pinned;
  const effectId = "effectId" in beat ? beat.effectId : undefined;
  const designed = effectId ? episode.customEffects?.find((effect) => effect.id === effectId) : undefined;
  if (designed) return { layout: -1, custom: designed };
  const builtIn = layoutCounts[beat.kind] ?? 1;
  const customs = (episode.effects ?? []).filter((effect) => effect.enabled && effect.target === beat.kind);
  const ordinals = ordinalsOf(episode);
  const index = ((ordinals.byKind.get(beat.id) ?? 0) + ordinals.seed) % (builtIn + customs.length);
  return index < builtIn ? { layout: index, custom: null } : { layout: index, custom: customs[index - builtIn]! };
}

/**
 * 固定一期规格中所有卡片的版式（只用于特效库预览单张卡片）。
 *
 * @param episode - 预览用规格。
 * @param choice - 要固定的版式。
 * @returns 不返回值。
 */
export function pinCardChoice(episode: CyberEpisode, choice: CardChoice): void {
  pins.set(episode, choice);
}

/**
 * 揭示动画的版式：按所有揭示卡片的出场顺序轮换。
 *
 * @param episode - 赛博规格。
 * @param beat - 卡片节拍。
 * @returns 版式序号，0 到 revealStyleCount 减一。
 */
export function revealVariant(episode: CyberEpisode, beat: CyberBeat): number {
  const ordinals = ordinalsOf(episode);
  return ((ordinals.reveal.get(beat.id) ?? 0) + ordinals.seed) % revealStyleCount;
}

/**
 * 计算并缓存一期中每张卡片在同类与全部揭示卡片中的出场序号。
 *
 * @param episode - 赛博规格。
 * @returns 序号表与起点种子。
 */
function ordinalsOf(episode: CyberEpisode): Ordinals {
  const cached = cache.get(episode);
  if (cached) return cached;
  const byKind = new Map<string, number>();
  const reveal = new Map<string, number>();
  const counters = new Map<string, number>();
  const ordered = [...episode.beats].sort((left, right) => beatStart(left) - beatStart(right));
  for (const beat of ordered) {
    const next = counters.get(beat.kind) ?? 0;
    byKind.set(beat.id, next);
    counters.set(beat.kind, next + 1);
    if (revealKinds.has(beat.kind)) reveal.set(beat.id, reveal.size);
  }
  const seed = [...episode.title].reduce((sum, character) => sum + character.codePointAt(0)!, 0);
  const result = { byKind, reveal, seed };
  cache.set(episode, result);
  return result;
}

