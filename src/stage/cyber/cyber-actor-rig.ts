import type { CyberCharacterLook } from "@foundation/contracts";
import { shade } from "../pixel-colors";

/** 腿部帧：站立、迈步两相与交错过渡。 */
export type RigLegs = "stand" | "stepA" | "pass" | "stepB";

/** 手臂姿态。 */
export type RigArms = "down" | "swingA" | "swingB" | "point" | "up" | "holdUp" | "carry" | "reach" | "chin" | "shrug" | "waveA" | "waveB";

/** 一帧角色造型：腿、手臂、眼睛、嘴、上下起伏与是否垂头丧气。 */
export interface RigFrame {
  legs: RigLegs;
  arms: RigArms;
  eyes: "open" | "blink" | "happy" | "sad" | "shock" | "angry";
  mouth: "closed" | "open" | "smile" | "frown";
  bob: number;
  slump: boolean;
}

/** 角色网格尺寸（面朝右绘制，朝左时整体翻转）。 */
export const rigWidth = 22;
export const rigHeight = 33;

type Paint = (x: number, y: number, width: number, height: number, color: string) => void;
type Point = readonly [number, number];

const ink = "#0e0e18";
const shoe = "#16161f";

/** 由年龄决定的身体比例：头顶、躯干顶部与腿长。 */
function layout(look: CyberCharacterLook, frame: RigFrame) {
  const legHeight = look.age === "kid" ? 4 : 6;
  const bodyHeight = look.age === "kid" ? 6 : 8;
  const legTop = 31 - legHeight;
  const bodyTop = legTop - bodyHeight + frame.bob + (frame.slump ? 1 : 0);
  return { legTop, legHeight, bodyTop, bodyHeight, headTop: bodyTop - 11 + (frame.slump ? 1 : 0), lean: frame.slump ? 1 : 0 };
}

/**
 * 按外观与帧绘制角色；绘制顺序即遮挡顺序：后臂、腿、躯干、头、头发、前臂。
 *
 * @param paint - 以网格单位填充矩形的函数。
 * @param look - 角色外观。
 * @param frame - 当前帧造型。
 * @returns 前手的网格坐标（用于挂道具）与睁眼时眼睛的格子坐标（用于点高光）。
 */
export function paintActor(paint: Paint, look: CyberCharacterLook, frame: RigFrame): { hand: Point; eyes: Point[] } {
  const box = layout(look, frame);
  const sleeve = look.outfit === "shirt" ? look.skin : look.outfitColor;
  paintArm(paint, backArm(frame.arms), box.bodyTop + 1, shade(sleeve, 0.7), shade(look.skin, 0.8), true);
  paintLegs(paint, look, frame.legs, box.legTop, box.legHeight);
  paintBody(paint, look, box.bodyTop, box.bodyHeight);
  const eyes = paintHead(paint, look, frame, box.headTop, box.lean);
  return { hand: paintArm(paint, frame.arms, box.bodyTop + 1, sleeve, look.skin, false), eyes };
}

/** 后臂在多数姿态下自然下垂，只有举双手与耸肩时跟随。 */
function backArm(arms: RigArms): RigArms {
  if (arms === "up" || arms === "shrug") return arms;
  if (arms === "swingA") return "swingB";
  if (arms === "swingB") return "swingA";
  return "down";
}

/**
 * 绘制一条手臂。前臂在身体右侧（x≈14），后臂在左侧（x≈6）。
 *
 * @returns 手的位置。
 */
function paintArm(paint: Paint, arms: RigArms, shoulder: number, sleeve: string, skin: string, back: boolean): Point {
  const side = back ? 6 : 14;
  const out = back ? -1 : 1;
  const hand = (x: number, y: number): Point => { paint(x, y, 2, 2, skin); return [x + 1, y + 1]; };
  switch (arms) {
    case "up": paint(back ? 3 : 17, shoulder - 7, 2, 8, sleeve); return hand(back ? 3 : 17, shoulder - 9);
    case "holdUp": paint(16, shoulder - 8, 2, 9, sleeve); return hand(16, shoulder - 10);
    case "waveA": case "waveB": paint(16, shoulder - 6, 2, 7, sleeve); return hand(arms === "waveA" ? 16 : 18, shoulder - 8);
    case "point": paint(side, shoulder, 6, 2, sleeve); return hand(side + 6, shoulder);
    case "carry": paint(side, shoulder, 2, 3, sleeve); paint(side + 1, shoulder + 3, 4, 2, sleeve); return hand(side + 5, shoulder + 3);
    case "reach": paint(side, shoulder, 2, 2, sleeve); paint(side + 2, shoulder + 2, 2, 2, sleeve); return hand(side + 4, shoulder + 4);
    case "chin": paint(side, shoulder, 2, 3, sleeve); paint(side + 1, shoulder - 2, 2, 2, sleeve); return hand(side, shoulder - 4);
    case "shrug": paint(side, shoulder, 2, 2, sleeve); paint(side + out * 2, shoulder - 1, 2, 2, sleeve); return hand(side + out * 3, shoulder - 3);
    case "swingA": paint(side, shoulder, 2, 3, sleeve); paint(side + 1, shoulder + 3, 2, 3, sleeve); return hand(side + 1, shoulder + 6);
    case "swingB": paint(side, shoulder, 2, 3, sleeve); paint(side - 1, shoulder + 3, 2, 3, sleeve); return hand(side - 1, shoulder + 6);
    default: paint(side, shoulder, 2, 6, sleeve); return hand(side, shoulder + 6);
  }
}

/** 绘制双腿与鞋子；迈步时腿的下半段前后错开。 */
function paintLegs(paint: Paint, look: CyberCharacterLook, legs: RigLegs, top: number, height: number): void {
  const pants = look.outfit === "suit" ? shade(look.outfitColor, 0.7) : look.outfit === "dress" ? look.skin : "#2b3550";
  const spread = legs === "stepA" ? 2 : legs === "stepB" ? -2 : 0;
  const upper = Math.ceil(height / 2);
  for (const [x, direction] of [[8, -1], [12, 1]] as const) {
    const offset = legs === "pass" ? -direction : spread * direction;
    paint(x, top, 2, upper, x === 8 ? shade(pants, 0.8) : pants);
    paint(x + Math.sign(offset), top + upper, 2, height - upper, x === 8 ? shade(pants, 0.8) : pants);
    paint(x + offset, 31, 3, 2, shoe);
  }
}

/** 绘制躯干与服装细节。 */
function paintBody(paint: Paint, look: CyberCharacterLook, top: number, height: number): void {
  const cloth = look.outfitColor;
  paint(7, top, 8, height, cloth);
  paint(7, top, 1, height, shade(cloth, 0.75));
  if (look.outfit === "suit") {
    paint(10, top, 2, 2, "#eef0f4");
    paint(10, top + 1, 2, height - 3, look.accent);
    paint(9, top, 1, 1, "#eef0f4");
    paint(12, top, 1, 1, "#eef0f4");
  } else if (look.outfit === "hoodie") {
    paint(7, top, 8, 1, shade(cloth, 0.8));
    paint(9, top + height - 3, 4, 2, shade(cloth, 0.85));
    paint(10, top + 1, 1, 2, look.accent);
    paint(12, top + 1, 1, 2, look.accent);
  } else if (look.outfit === "shirt") {
    paint(9, top, 4, 1, look.accent);
  } else {
    paint(6, top + height - 3, 10, 3, cloth);
    paint(6, top + height - 1, 10, 1, look.accent);
  }
}

/** 绘制头、五官、配件与头发；返回眼睛格子。 */
function paintHead(paint: Paint, look: CyberCharacterLook, frame: RigFrame, top: number, lean: number): Point[] {
  const left = 4 + lean;
  paint(left + 2, top, 10, 1, look.skin);
  paint(left + 1, top + 1, 12, 1, look.skin);
  paint(left, top + 2, 14, 7, look.skin);
  paint(left + 1, top + 9, 12, 1, look.skin);
  paint(left + 2, top + 10, 10, 1, look.skin);
  paint(left, top + 2, 2, 7, shade(look.skin, 0.85));
  if (look.beard) paint(left + 5, top + 7, 9, 3, look.hairColor);
  paintHair(paint, look, left, top);
  const eyes = paintEyes(paint, frame, left, top, look.glasses);
  const mouthX = left + 9;
  const mouthY = top + 8;
  if (frame.mouth === "open") paint(mouthX, mouthY, 2, 2, "#5a1a24");
  else if (frame.mouth === "smile") { paint(mouthX, mouthY + 1, 2, 1, "#5a1a24"); paint(mouthX - 1, mouthY, 1, 1, "#5a1a24"); paint(mouthX + 2, mouthY, 1, 1, "#5a1a24"); }
  else if (frame.mouth === "frown") { paint(mouthX, mouthY, 2, 1, "#5a1a24"); paint(mouthX - 1, mouthY + 1, 1, 1, "#5a1a24"); paint(mouthX + 2, mouthY + 1, 1, 1, "#5a1a24"); }
  else paint(mouthX, mouthY, 2, 1, "#8a3038");
  return eyes;
}

/** 绘制眼睛与眼镜；表情决定眼型与眉毛；返回可点高光的眼睛格子。 */
function paintEyes(paint: Paint, frame: RigFrame, left: number, top: number, glasses: boolean): Point[] {
  const eyes = [left + 7, left + 11];
  if (glasses) {
    for (const x of eyes) { paint(x - 1, top + 3, 3, 4, ink); paint(x, top + 4, 1, 2, "#bfe4ef"); }
    paint(left + 9, top + 4, 1, 1, ink);
  }
  for (const x of eyes) {
    if (frame.eyes === "blink") paint(x, top + 5, 1, 1, ink);
    else if (frame.eyes === "happy") { paint(x - 1, top + 5, 1, 1, ink); paint(x, top + 4, 1, 1, ink); paint(x + 1, top + 5, 1, 1, ink); }
    else if (frame.eyes === "shock") { paint(x, top + 3, 1, 3, ink); paint(x, top + 2, 1, 1, "#ffffff"); }
    else paint(x, top + 4, 1, 2, ink);
  }
  if (frame.eyes === "sad") { paint(eyes[0]! - 1, top + 2, 1, 1, ink); paint(eyes[1]! + 1, top + 2, 1, 1, ink); }
  if (frame.eyes === "angry") { paint(eyes[0]! + 1, top + 2, 1, 1, ink); paint(eyes[1]! - 1, top + 2, 1, 1, ink); }
  const open = frame.eyes === "open" || frame.eyes === "sad" || frame.eyes === "angry" ? 4 : frame.eyes === "shock" ? 3 : -1;
  return open < 0 ? [] : eyes.map((x) => [x, top + open] as const);
}

/** 绘制发型；后脑在左侧，刘海在右上。 */
function paintHair(paint: Paint, look: CyberCharacterLook, left: number, top: number): void {
  const hair = look.hairColor;
  if (look.hair === "bald") { paint(left, top + 3, 2, 3, hair); paint(left + 12, top + 3, 2, 2, hair); return; }
  if (look.hair === "cap") {
    paint(left, top - 1, 14, 3, look.accent);
    paint(left + 10, top + 1, 6, 1, shade(look.accent, 0.7));
    paint(left, top + 2, 2, 3, hair);
    return;
  }
  paint(left + 1, top - 1, 12, 2, hair);
  paint(left, top, 14, 2, hair);
  paint(left, top + 2, 3, 4, hair);
  paint(left + 10, top + 2, 3, 1, hair);
  paint(left + 4, top - 1, 3, 1, shade(hair, 1.3));
  if (look.hair === "spiky") { paint(left + 2, top - 2, 2, 1, hair); paint(left + 6, top - 3, 2, 2, hair); paint(left + 10, top - 2, 2, 1, hair); }
  if (look.hair === "long") paint(left - 1, top + 2, 3, 12, hair);
  if (look.hair === "bun") paint(left + 3, top - 4, 5, 3, hair);
}
