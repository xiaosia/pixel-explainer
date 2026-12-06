import { cyberStageScale, defaultCyberRenderStyle, type CyberActorBeat, type CyberBeat, type CyberEpisode } from "@foundation/contracts";
import { beatStart, episodeOpening } from "@foundation/pixel-explainer";
import { drawChartScreen } from "./cyber-beat-chart";
import { drawCoinDropScreen, drawCoinSplitScreen } from "./cyber-beat-coins";
import { drawBigNumber, drawTitleCard } from "./cyber-beat-cards";
import { drawChecklist } from "./cyber-beat-checklist";
import { drawCompare } from "./cyber-beat-compare";
import { drawQuote } from "./cyber-beat-quote";
import { drawOpening } from "./cyber-beat-opening";
import { drawAchievementScreen, drawAlertScreen, drawTerminalScreen } from "./cyber-beat-screen";
import { drawGlitch } from "./cyber-effects";
import { drawCyberSubtitle, drawHud } from "./cyber-hud";
import { drawUiLayer } from "./cyber-ui-layer";
import { drawLensLayer } from "./cyber-lighting";
import { easeOutBack, progress, worldToScreen, type Camera } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { drawTransition, transitionAt } from "./cyber-transitions";
import { drawWorld, type CyberSceneAssets } from "./cyber-world";
import { cardRect, rectCenter } from "./cyber-card-layout";
import { drawWithReveal, focusDim, isRevealCard } from "./cyber-reveal";
import { cardChoice, revealVariant } from "./cyber-variants";
import { drawCustomEffect } from "./cyber-custom-effect";
import { drawSpotlight } from "./cyber-spotlight";

export type { CyberSceneAssets } from "./cyber-world";

/** 库特效指定的揭示方式对应的揭示风格序号。 */
const revealStyles = { fly: 0, scan: 1, drop: 2 } as const;

type ScreenPainter = (context: CanvasRenderingContext2D, beat: CyberBeat, timeMs: number, slot: number, layout: number) => void;

/** 屏幕层节拍：固定在画面上的标签、终端与横幅。 */
const screenPainters: Partial<Record<CyberBeat["kind"], ScreenPainter>> = {
  "coin-drop": (context, beat, time) => drawCoinDropScreen(context, beat as never, time),
  "coin-split": (context, beat, time) => drawCoinSplitScreen(context, beat as never, time),
  "growth-chart": (context, beat, time) => drawChartScreen(context, beat as never, time),
  alert: (context, beat, time) => drawAlertScreen(context, beat as never, time),
  terminal: (context, beat, time) => drawTerminalScreen(context, beat as never, time),
  achievement: (context, beat, time, slot) => drawAchievementScreen(context, beat as never, time, slot),
  quote: (context, beat, time, _slot, layout) => drawQuote(context, beat as never, time, layout),
  checklist: (context, beat, time, _slot, layout) => drawChecklist(context, beat as never, time, layout),
  compare: (context, beat, time, _slot, layout) => drawCompare(context, beat as never, time, layout),
  "big-number": (context, beat, time, _slot, layout) => drawBigNumber(context, beat as never, time, layout),
  "title-card": (context, beat, time) => drawTitleCard(context, beat as never, time),
  fx: () => undefined,
};

/**
 * 绘制赛博主题的某一帧：世界层（或转场中的两个场景）随镜头运动，关键时刻叠加聚焦圈，屏幕层固定；换章处叠加故障转场。片头期间盖住一切，不画界面与字幕。
 *
 * @param context - 960×540 舞台上下文。
 * @param episode - 已校验的赛博规格。
 * @param assets - 按场景取背景、按编号取道具贴图。
 * @param timeMs - 当前时间。
 * @returns 不返回值。
 */
export function renderCyberScene(context: CanvasRenderingContext2D, episode: CyberEpisode,
  assets: CyberSceneAssets, timeMs: number): void {
  context.setTransform(cyberStageScale, 0, 0, cyberStageScale, 0, 0);
  context.imageSmoothingEnabled = false;
  context.globalAlpha = 1;
  context.fillStyle = cyberColors.ink;
  context.fillRect(0, 0, 480, 270);
  let index = 0;
  episode.scenes.forEach((item, position) => { if (timeMs >= item.startMs) index = position; });
  const scene = episode.scenes[index]!;
  const active = episode.beats.filter((beat) => timeMs >= beatStart(beat) && timeMs < beat.endMs);
  const transition = transitionAt(episode, timeMs);
  const world = transition ? drawTransition(context, episode, transition, timeMs, assets, active) : drawWorld(context, episode, index, timeMs, assets, active);
  const style = episode.style ?? defaultCyberRenderStyle;
  drawLensLayer(context, world.light, index * 7 + 3, world.camera.x, style.lens);
  const dim = focusDim(active, timeMs) * style.focusDim;
  if (dim > 0) {
    context.globalAlpha = dim;
    context.fillStyle = cyberColors.ink;
    context.fillRect(0, 0, 480, 270);
    context.globalAlpha = 1;
  }
  drawSpotlight(context, episode, world.camera, timeMs);
  const collectable = episode.beats.filter((beat) => beat.kind === "achievement" && beat.collect);
  for (const beat of active) {
    const painter = screenPainters[beat.kind];
    if (!painter) continue;
    if (beat.kind === "fx") {
      const effect = episode.customEffects?.find((item) => item.id === beat.effectId);
      if (effect) drawCustomEffect(context, effect, beat, timeMs);
      continue;
    }
    const choice = cardChoice(episode, beat);
    const custom = choice.custom;
    const paint = custom ? () => drawCustomEffect(context, custom, beat as never, timeMs)
      : () => painter(context, beat, timeMs, collectable.indexOf(beat), choice.layout);
    if (isRevealCard(beat) && custom?.reveal !== "none") {
      const rect = cardRect(beat, choice);
      const reveal = custom && custom.reveal !== "auto" ? revealStyles[custom.reveal] : revealVariant(episode, beat);
      drawWithReveal(context, beat, timeMs, revealSource(episode, beat, world.camera, rectCenter(rect).x), rect, reveal, paint);
    } else paint();
  }
  const opening = active.find((beat) => beat.kind === "opening");
  if (opening?.kind === "opening") { drawOpening(context, opening, timeMs, episode.durationMs, episodeOpening(episode)); return; }
  drawUiLayer(context, episode, active, scene.chapter, timeMs);
  drawHud(context, episode, scene.chapter, timeMs, style.hud);
  drawSubtitle(context, episode, timeMs);
  for (const next of episode.scenes.slice(1)) if (next.transition === "glitch") drawGlitch(context, timeMs, next.startMs, 220);
}

/**
 * 卡片的来源点：卡片出现时最近有动作的在场角色头顶；没有角色时从画面底部中央升起。
 *
 * @param episode - 赛博规格。
 * @param beat - 卡片节拍。
 * @param camera - 当前镜头。
 * @param fallbackX - 没有角色时的横坐标（卡片中心）。
 * @returns 屏幕坐标。
 */
function revealSource(episode: CyberEpisode, beat: CyberBeat, camera: Camera, fallbackX: number): { x: number; y: number } {
  const start = beatStart(beat);
  const lastAction = (actor: CyberActorBeat) => actor.actions.filter((action) => action.atMs <= start).at(-1)?.atMs ?? actor.startMs;
  const speaker = episode.beats.filter((item): item is CyberActorBeat => item.kind === "actor" && item.startMs <= start && item.endMs > start)
    .sort((left, right) => lastAction(right) - lastAction(left))[0];
  if (!speaker) return { x: fallbackX, y: 236 };
  return worldToScreen(camera, { x: speaker.x, y: speaker.ground - 30 * speaker.size });
}

/**
 * 当前字幕：每句出现时从 1.15 倍弹回原尺寸。
 *
 * @param context - 屏幕坐标上下文。
 * @param episode - 赛博规格。
 * @param timeMs - 当前时间。
 * @returns 不返回值。
 */
function drawSubtitle(context: CanvasRenderingContext2D, episode: CyberEpisode, timeMs: number): void {
  const current = episode.subtitles.find((item) => timeMs >= item.startMs && timeMs < item.endMs);
  if (!current) return;
  const scale = 1.15 - 0.15 * easeOutBack(progress(timeMs, current.startMs, 160));
  context.save();
  context.translate(240, 247);
  context.scale(scale, scale);
  context.translate(-240, -247);
  drawCyberSubtitle(context, current.text, current.keywords, (episode.style ?? defaultCyberRenderStyle).subtitleSize);
  context.restore();
}
