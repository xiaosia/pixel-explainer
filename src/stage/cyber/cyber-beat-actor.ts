import type { CyberActorBeat, CyberCharacter } from "@foundation/contracts";
import { actorFigure, drawFigure, figurePoint } from "./cyber-figure";
import type { SceneLight } from "./cyber-light-analysis";
import { giveMs, thrownProps, throwMs, type HeldProp } from "./cyber-actor-props";
import { actorState } from "./cyber-actor-state";
import { drawEmote, drawSpeech } from "./cyber-actor-bubbles";
import { easeInOut, easeOutBack, progress } from "./cyber-motion";
import { drawRipple, drawSparks } from "./cyber-props";
import type { PropSpriteOf } from "./cyber-beat-prop";

/** 角色绘制环境：角色表、全片角色节拍、道具贴图、场景主光，以及是否让位给卡片揭示。 */
export interface ActorEnvironment {
  cast: ReadonlyMap<string, CyberCharacter>;
  actors: readonly CyberActorBeat[];
  propSprite: PropSpriteOf;
  light: SceneLight;
  calm: boolean;
}

/** 手持道具的目标高度（美术像素）。 */
const heldArt = 12;

/**
 * 绘制角色节拍：脚下阴影、角色、手持道具、表情与台词气泡，以及正在递出的道具。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 角色节拍。
 * @param timeMs - 全片时间。
 * @param environment - 角色表、全部角色节拍与道具贴图。
 * @returns 不返回值。
 */
export function drawActorWorld(context: CanvasRenderingContext2D, beat: CyberActorBeat, timeMs: number, environment: ActorEnvironment): void {
  const character = environment.cast.get(beat.characterId);
  if (!character) return;
  const state = actorState(beat, timeMs, environment.actors, environment.calm);
  if (state.alpha <= 0) return;
  const rim = { color: environment.light.color, side: (environment.light.side * state.facing) as 1 | -1 };
  const figure = actorFigure(character, beat, state, timeMs, rim);
  const origin = { x: snap(state.x), y: snap(beat.ground - state.lift) };
  context.save();
  context.globalAlpha = state.alpha;
  drawShadow(context, origin.x - environment.light.side * beat.size * 2, beat.ground, beat.size, state.lift);
  drawFigure(context, figure, origin, state.facing);
  context.restore();
  const hand = figurePoint(figure, origin, state.facing, figure.hand);
  if (state.held) drawHeldWithEffect(context, environment.propSprite(state.held.propId), hand, beat.size, state.frame.arms === "holdUp", state.held, timeMs);
  const head = figurePoint(figure, origin, state.facing, figure.head);
  const top = figurePoint(figure, origin, state.facing, [figure.foot[0], figure.crown]).y;
  if (state.emote) drawEmote(context, state.emote.emote, head.x + state.facing * 4 * beat.size, head.y - 6, state.emote.ageMs);
  if (state.say) drawSpeech(context, state.say.text, origin.x, top - 4, state.say.ageMs);
  for (const action of beat.actions) {
    if (action.kind === "give" && timeMs >= action.atMs && timeMs < action.atMs + giveMs) drawFlight(context, beat, action, timeMs, environment);
  }
  for (const thrown of thrownProps(beat, environment.actors)) {
    if (timeMs >= thrown.atMs && timeMs < thrown.atMs + throwMs) drawThrow(context, beat, thrown, timeMs, environment);
  }
}

/**
 * 绘制手里的道具：举过头顶时放在手上方，否则握在手中。
 *
 * @returns 不返回值。
 */
function drawHeld(context: CanvasRenderingContext2D, sprite: HTMLCanvasElement, hand: { x: number; y: number }, size: number, raised: boolean): void {
  const scale = size * heldArt / Math.max(sprite.width, sprite.height);
  const width = sprite.width * scale;
  const height = sprite.height * scale;
  context.drawImage(sprite, snap(hand.x - width / 2), snap(raised ? hand.y - height : hand.y - height * 0.6), width, height);
}

/**
 * 绘制手里的道具及拿到时的效果：pop 从零弹大并迸出火花，morph 放大回落并伴随光环与火花。
 *
 * @returns 不返回值。
 */
function drawHeldWithEffect(context: CanvasRenderingContext2D, sprite: HTMLCanvasElement, hand: { x: number; y: number }, size: number,
  raised: boolean, held: HeldProp, timeMs: number): void {
  const age = timeMs - held.sinceMs;
  const grow = held.effect === "pop" ? easeOutBack(progress(age, 0, 300)) : held.effect === "morph" ? 1.5 - 0.5 * easeOutBack(progress(age, 0, 260)) : 1;
  if (grow <= 0) return;
  drawHeld(context, sprite, hand, size * grow, raised);
  if (held.effect === "none") return;
  const center = { x: hand.x, y: raised ? hand.y - size * 6 : hand.y - size * 3 };
  drawSparks(context, timeMs, held.sinceMs, center.x, center.y, held.propId.length);
  if (held.effect === "morph") drawRipple(context, timeMs, held.sinceMs, center.x, center.y);
}

/**
 * 绘制被抛出的道具：从手中旋转着沿抛物线飞向画面外。
 *
 * @returns 不返回值。
 */
function drawThrow(context: CanvasRenderingContext2D, beat: CyberActorBeat, thrown: { propId: string; atMs: number; direction: 1 | -1 },
  timeMs: number, environment: ActorEnvironment): void {
  const character = environment.cast.get(beat.characterId);
  if (!character) return;
  const from = locate(beat, character, thrown.atMs, environment);
  const p = progress(timeMs, thrown.atMs, throwMs);
  const sprite = environment.propSprite(thrown.propId);
  const scale = beat.size * heldArt / Math.max(sprite.width, sprite.height);
  context.save();
  context.translate(snap(from.x + thrown.direction * 300 * p), snap(from.y - Math.sin(Math.PI * Math.min(1, p * 1.4)) * 50 + p * 40));
  context.rotate(thrown.direction * p * Math.PI * 3);
  context.drawImage(sprite, -sprite.width * scale / 2, -sprite.height * scale / 2, sprite.width * scale, sprite.height * scale);
  context.restore();
}

/**
 * 绘制递出中的道具：从递出者的手沿抛物线飞向接收者的手。
 *
 * @returns 不返回值。
 */
function drawFlight(context: CanvasRenderingContext2D, beat: CyberActorBeat, action: Extract<CyberActorBeat["actions"][number], { kind: "give" }>,
  timeMs: number, environment: ActorEnvironment): void {
  const giver = environment.cast.get(beat.characterId);
  const receiverBeat = environment.actors.find((other) => other.characterId === action.to
    && action.atMs + giveMs >= other.startMs && action.atMs < other.endMs);
  const receiver = receiverBeat && environment.cast.get(receiverBeat.characterId);
  if (!giver || !receiverBeat || !receiver) return;
  const from = locate(beat, giver, action.atMs, environment);
  const to = locate(receiverBeat, receiver, action.atMs + giveMs, environment);
  const p = easeInOut(progress(timeMs, action.atMs, giveMs));
  const x = from.x + (to.x - from.x) * p;
  const y = from.y + (to.y - from.y) * p - Math.sin(Math.PI * p) * 26;
  drawHeld(context, environment.propSprite(action.propId), { x, y }, beat.size, false);
}

/**
 * 某角色在某时刻的手部位置。
 *
 * @returns 世界坐标。
 */
function locate(beat: CyberActorBeat, character: CyberCharacter, timeMs: number, environment: ActorEnvironment) {
  const state = actorState(beat, timeMs, environment.actors, environment.calm);
  const rim = { color: environment.light.color, side: (environment.light.side * state.facing) as 1 | -1 };
  const figure = actorFigure(character, beat, state, timeMs, rim);
  return figurePoint(figure, { x: snap(state.x), y: snap(beat.ground - state.lift) }, state.facing, figure.hand);
}

/**
 * 脚下的扁平阴影，跳起时变小。
 *
 * @returns 不返回值。
 */
function drawShadow(context: CanvasRenderingContext2D, x: number, ground: number, size: number, lift: number): void {
  const half = Math.round((7 - lift / 4) * size);
  context.fillStyle = "#03040a";
  context.fillRect(snap(x - half), snap(ground - size), half * 2, size);
  context.fillRect(snap(x - half + size * 2), snap(ground), half * 2 - size * 4, size / 2);
}

/** 把坐标对齐到半个逻辑像素（即一个舞台像素）。 */
function snap(value: number): number {
  return Math.round(value * 2) / 2;
}
