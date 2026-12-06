import { defaultUiKit } from "@foundation/pixel-explainer";
import type { CyberBeat, CyberEpisode, CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { creditText, drawProcessTabs } from "./cyber-hud";
import { drawBuff, drawInventory, drawItemCard, drawQuest } from "./cyber-ui-cards";
import { drawCombo, drawExp, drawGauge, drawTimer } from "./cyber-ui-meters";
import { drawGameOver, drawLevelCard, drawLevelUp, drawResult } from "./cyber-ui-stages";
import { drawDialog, drawChoice } from "./cyber-ui-talk";
import { uiPhase, withPhase, type UiPhase } from "./cyber-ui-kit";
import { fullScreenComponents, uiPlacements, type UiRect } from "./cyber-ui-layout";
import { drawCounter, drawFloatText, drawItemGet, drawUnlock } from "./cyber-ui-parts";
import { drawCraft, drawEquip, drawGacha } from "./cyber-ui-craft";
import { drawLevelMap, drawSkillTree, drawStatPanel } from "./cyber-ui-panels";
import { drawSkillCard } from "./cyber-ui-skill";
import { drawLetterbox, drawLoading, drawPause, drawSave, drawWarning } from "./cyber-ui-system";
import { drawLeaderboard, drawScale, drawVersus } from "./cyber-ui-versus";

type Painter = (context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number) => void;

/** 组件名到绘制函数的映射；顶部章节条单独处理。 */
const painters: Record<Exclude<CyberUiBeat["component"], "chapter-bar">, Painter> = {
  counter: drawCounter,
  "float-text": drawFloatText,
  dialog: drawDialog,
  choice: drawChoice,
  "skill-card": drawSkillCard,
  "item-get": (context, kit, beat, rect) => drawItemGet(context, kit, beat, rect),
  unlock: drawUnlock,
  gauge: drawGauge,
  exp: drawExp,
  quest: drawQuest,
  buff: drawBuff,
  "item-card": (context, kit, beat, rect) => drawItemCard(context, kit, beat, rect),
  inventory: drawInventory,
  "level-card": drawLevelCard,
  timer: drawTimer,
  combo: drawCombo,
  "level-up": drawLevelUp,
  confirm: (context, kit, beat, rect, time) => drawChoice(context, kit, beat, rect, time, "确认", kit.palette.bad),
  result: drawResult,
  "game-over": drawGameOver,
  versus: drawVersus,
  scale: drawScale,
  craft: drawCraft,
  gacha: drawGacha,
  "stat-panel": drawStatPanel,
  "skill-tree": drawSkillTree,
  "level-map": drawLevelMap,
  leaderboard: drawLeaderboard,
  equip: drawEquip,
  save: drawSave,
  letterbox: drawLetterbox,
  loading: drawLoading,
  pause: drawPause,
  warning: drawWarning,
};

/** 整屏画布矩形：遮幅与暂停按它绘制。 */
const screenRect: UiRect = { x: 0, y: 0, width: 480, height: 270 };

/**
 * 绘制界面层：当前生效的界面组件按全片预先算好的位置摆放，每个组件走统一的进退场过渡。
 * 顶部章节条从屏幕上沿滑入，显示当前章节与署名；其余组件按锚点摆放并互相避让。
 *
 * @param context - 屏幕坐标上下文。
 * @param episode - 赛博规格；界面库取规格里的快照，没有时用内置的霓虹赛博。
 * @param active - 当前生效的全部节拍。
 * @param chapter - 当前章节序号。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawUiLayer(context: CanvasRenderingContext2D, episode: CyberEpisode, active: readonly CyberBeat[], chapter: number, timeMs: number): void {
  const beats = active.filter((beat): beat is CyberUiBeat => beat.kind === "ui");
  if (!beats.length) return;
  const kit = episode.uiKit ?? defaultUiKit;
  const places = uiPlacements(episode);
  for (const beat of [...beats].sort((left, right) => Number(fullScreenComponents.has(right.component)) - Number(fullScreenComponents.has(left.component)))) {
    const phase = uiPhase(kit, beat, timeMs);
    const component = beat.component;
    if (component === "chapter-bar") { drawChapterBar(context, episode, phase, chapter, timeMs); continue; }
    if (fullScreenComponents.has(component)) {
      context.save();
      context.globalAlpha *= phase.alpha;
      painters[component](context, kit, beat, screenRect, timeMs);
      context.restore();
      continue;
    }
    const rect = places.get(beat.id);
    if (rect) withPhase(context, phase, rect, () => painters[component](context, kit, beat, rect, timeMs));
  }
}

/**
 * 顶部章节条：随进退场从上沿滑入滑出，当前章节高亮。
 *
 * @returns 不返回值。
 */
function drawChapterBar(context: CanvasRenderingContext2D, episode: CyberEpisode, phase: UiPhase, chapter: number, timeMs: number): void {
  context.save();
  context.globalAlpha *= phase.alpha;
  context.translate(0, -Math.round(phase.slide * 2));
  drawProcessTabs(context, episode.chapters, chapter, creditText(episode), timeMs);
  context.restore();
}
