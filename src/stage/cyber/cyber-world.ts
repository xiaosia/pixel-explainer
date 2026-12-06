import { defaultCyberRenderStyle, type CyberActorBeat, type CyberBeat, type CyberEpisode, type CyberScene } from "@foundation/contracts";
import { cyberImpacts } from "@foundation/pixel-explainer";
import { drawActorWorld, type ActorEnvironment } from "./cyber-beat-actor";
import { drawChartWorld } from "./cyber-beat-chart";
import { drawCoinDropWorld, drawCoinSplitWorld } from "./cyber-beat-coins";
import { drawCrowdWorld } from "./cyber-beat-crowd";
import { drawPropWorld, type PlaceObject, type PropSpriteOf, type SlotsOf } from "./cyber-beat-prop";
import { activeCard, dodgeCard } from "./cyber-card-layout";
import { activeUiBlock } from "./cyber-ui-dodge";
import { drawMetaphorWorld } from "./cyber-beat-metaphor";
import { createSlots, type MetaphorSlots } from "./cyber-metaphor-slots";
import { drawStampWorld } from "./cyber-beat-stamp";
import { drawPropSlots } from "./cyber-prop-slots";
import { stateFrame } from "./cyber-prop-state";
import { drawCloseUp } from "./cyber-closeup";
import { atmosphereOf, drawAtmosphereBack, drawAtmosphereFront } from "./cyber-atmosphere";
import type { SceneLight } from "./cyber-light-analysis";
import { drawBloom, drawSceneLight, smooth } from "./cyber-lighting";
import { cameraAt, cameraShake } from "./cyber-camera";
import { applyCamera, shake, type Camera } from "./cyber-motion";
import { backgroundOrigin, hash, type CyberBackground } from "./cyber-palette";
import { isRevealCard } from "./cyber-reveal";
import { drawSceneDecor } from "./cyber-scene-decor";

/** 场景绘制所需的已加工素材。 */
export interface CyberSceneAssets {
  backgroundOf(scene: CyberScene): CyberBackground;
  propSprite: PropSpriteOf;
}

/** 绘制一个场景世界层后的镜头与主光，供屏幕层的镜头光斑使用。 */
export interface WorldResult {
  camera: Camera;
  light: SceneLight;
}

type WorldPainter = (context: CanvasRenderingContext2D, beat: CyberBeat, timeMs: number, propSprite: PropSpriteOf, place: PlaceObject,
  slotsFor: (startMs: number) => MetaphorSlots, slotsOf: SlotsOf) => void;

/** 世界层节拍：随镜头推拉震动。 */
const worldPainters: Partial<Record<CyberBeat["kind"], WorldPainter>> = {
  "coin-drop": (context, beat, time) => drawCoinDropWorld(context, beat as never, time),
  "coin-split": (context, beat, time) => drawCoinSplitWorld(context, beat as never, time),
  "growth-chart": (context, beat, time) => drawChartWorld(context, beat as never, time),
  metaphor: (context, beat, time, _sprite, _place, slotsFor) => drawMetaphorWorld(context, beat as never, time, slotsFor((beat as { startMs: number }).startMs)),
  stamp: (context, beat, time) => drawStampWorld(context, beat as never, time),
  prop: (context, beat, time, propSprite, place, _slotsFor, slotsOf) => drawPropWorld(context, beat as never, time, propSprite, place, slotsOf),
};

const environments = new WeakMap<CyberEpisode, Omit<ActorEnvironment, "propSprite" | "light" | "calm">>();

/**
 * 绘制一个场景的世界层：镜头、背景与泛光、陈设、天气、世界节拍、人物，最后按主光明暗；特写场景只画虚化背景、聚光道具与世界节拍。
 * 焦点道具自己的道具节拍不再重复绘制，只把标签与变身交给特写；道具会给屏幕卡片让位。
 *
 * @param context - 舞台上下文（已设为 480×270 逻辑坐标）。
 * @param episode - 赛博规格。
 * @param index - 场景序号。
 * @param timeMs - 当前时间。
 * @param assets - 素材。
 * @param beats - 要画在这个场景里的生效节拍。
 * @returns 镜头与主光。
 */
export function drawWorld(context: CanvasRenderingContext2D, episode: CyberEpisode, index: number, timeMs: number,
  assets: CyberSceneAssets, beats: readonly CyberBeat[]): WorldResult {
  const scene = episode.scenes[index]!;
  const clicks = episode.beats.flatMap((beat) => beat.kind === "terminal" ? [beat.clickAtMs] : []);
  const camera = cameraAt(scene, timeMs);
  const background = assets.backgroundOf(scene);
  context.save();
  const impact = shake(timeMs, [...cyberImpacts(episode), ...clicks], 3);
  const punch = cameraShake(scene, timeMs);
  applyCamera(context, camera, { x: impact.x + punch.x, y: impact.y + punch.y });
  const revealCard = activeCard(episode, beats, timeMs);
  const uiBlock = activeUiBlock(episode, beats, timeMs);
  const card = uiBlock && (!revealCard || uiBlock.weight > revealCard.weight) ? uiBlock : revealCard;
  const place: PlaceObject = (box) => dodgeCard(card, camera, box);
  const slotsOf: SlotsOf = (propId) => episode.props.find((prop) => prop.id === propId)?.slots;
  const slotsFor = (startMs: number) => createSlots(context, actorEnvironment(episode, assets.propSprite, background.layers.light, beats), timeMs, startMs);
  if (scene.shot === "close" && !scene.illustrated && scene.focus) {
    const own = beats.find((beat): beat is Extract<CyberBeat, { kind: "prop" }> => beat.kind === "prop" && beat.propId === scene.focus);
    const morphAtMs = own?.morphTo && timeMs >= own.morphTo.atMs ? own.morphTo.atMs : null;
    drawCloseUp(context, scene, background, assets.propSprite(morphAtMs !== null ? own!.morphTo!.propId : scene.focus, own ? stateFrame(own, timeMs)?.current : undefined), timeMs,
      { label: own?.label ?? "", morphAtMs, place, overlay: own ? (box) => drawPropSlots(context, own, timeMs, slotsOf(own.propId), box, 1) : null });
    for (const beat of beats) if (beat !== own) worldPainters[beat.kind]?.(context, beat, timeMs, assets.propSprite, place, slotsFor, slotsOf);
    context.restore();
    return { camera, light: background.layers.light };
  }
  context.drawImage(hash(Math.floor(timeMs / 70), index + 11) > 0.9 ? background.dimmed : background.normal, backgroundOrigin.x, backgroundOrigin.y);
  drawDepthOfField(context, background, camera.zoom);
  const style = episode.style ?? defaultCyberRenderStyle;
  drawBloom(context, background.layers, backgroundOrigin, style.bloom);
  if (!scene.illustrated) drawSceneDecor(context, scene, assets.propSprite, background.layers.light);
  const atmosphere = atmosphereOf(episode, scene.ambience);
  if (atmosphere) drawAtmosphereBack(context, atmosphere, timeMs, index);
  drawSceneLight(context, background.layers, backgroundOrigin, style.shade, "cone");
  for (const beat of beats) worldPainters[beat.kind]?.(context, beat, timeMs, assets.propSprite, place, slotsFor, slotsOf);
  if (!scene.illustrated) drawPeople(context, episode, beats, timeMs, assets.propSprite, background.layers.light);
  if (atmosphere) drawAtmosphereFront(context, atmosphere, timeMs, index);
  drawSceneLight(context, background.layers, backgroundOrigin, style.shade, "shade");
  context.restore();
  return { camera, light: background.layers.light };
}

/**
 * 绘制人群与角色：按地面高度由远及近，近处的遮挡远处的。
 *
 * @returns 不返回值。
 */
function drawPeople(context: CanvasRenderingContext2D, episode: CyberEpisode, beats: readonly CyberBeat[], timeMs: number,
  propSprite: PropSpriteOf, light: SceneLight): void {
  const people = beats.filter((beat) => beat.kind === "actor" || beat.kind === "crowd");
  if (!people.length) return;
  const environment = actorEnvironment(episode, propSprite, light, beats);
  for (const beat of [...people].sort((left, right) => (left as CyberActorBeat).ground - (right as CyberActorBeat).ground)) {
    if (beat.kind === "crowd") drawCrowdWorld(context, beat, timeMs);
    else if (beat.kind === "actor") drawActorWorld(context, beat, timeMs, environment);
  }
}

/**
 * 组装角色绘制环境：角色表与全片角色节拍按规格缓存，道具贴图、场景主光与是否让位给卡片揭示随帧变化。
 * 人物绘制与隐喻道具的图片位共用。
 *
 * @param episode - 赛博规格。
 * @param propSprite - 按道具编号取贴图。
 * @param light - 场景主光。
 * @param beats - 当前生效的节拍，用于判断是否有卡片揭示。
 * @returns 角色绘制环境。
 */
function actorEnvironment(episode: CyberEpisode, propSprite: PropSpriteOf, light: SceneLight, beats: readonly CyberBeat[]): ActorEnvironment {
  let shared = environments.get(episode);
  if (!shared) {
    shared = { cast: new Map(episode.cast.map((item) => [item.id, item])),
      actors: episode.beats.filter((beat): beat is CyberActorBeat => beat.kind === "actor") };
    environments.set(episode, shared);
  }
  return { ...shared, propSprite, light, calm: beats.some(isRevealCard) };
}

/**
 * 浅景深：镜头推近（缩放超过 1.15）时把虚化背景逐渐叠上去，推到 1.3 倍时背景完全虚化，让近景角色与道具从背景里跳出来。
 *
 * @param context - 世界坐标上下文。
 * @param background - 场景背景。
 * @param zoom - 当前镜头缩放。
 * @returns 不返回值。
 */
function drawDepthOfField(context: CanvasRenderingContext2D, background: CyberBackground, zoom: number): void {
  const depth = Math.min(1, Math.max(0, (zoom - 1.15) / 0.15));
  if (depth <= 0 || background.soft === background.normal) return;
  context.save();
  smooth(context);
  context.globalAlpha = depth;
  context.drawImage(background.soft, backgroundOrigin.x, backgroundOrigin.y);
  context.restore();
}
