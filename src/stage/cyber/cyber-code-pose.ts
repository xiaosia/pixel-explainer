import type { LibraryCodeSource } from "@foundation/contracts";
import type { RigArms, RigFrame } from "./cyber-actor-rig";

type Point = readonly [number, number];
type ArmVariant = keyof LibraryCodeSource["arm"];

/** 一只手臂的造型与相对肩膀的偏移。 */
export interface CodeArm { variant: ArmVariant; offset: Point }

/** 代码角色一帧的零件摆法：身体与头的偏移、两只手臂、两条腿，以及眼睛与嘴的表情。 */
export interface CodePose {
  body: number;
  head: Point;
  frontArm: CodeArm;
  backArm: CodeArm;
  frontLeg: Point;
  backLeg: Point;
  eyes: keyof LibraryCodeSource["eyes"];
  mouth: keyof LibraryCodeSource["mouth"];
}

const arm = (variant: ArmVariant, x = 0, y = 0): CodeArm => ({ variant, offset: [x, y] });

/** 骨架手臂姿态到代码角色手臂（前、后）的映射：只有下垂、举起、前伸三种造型，其余用偏移表现。 */
const arms: Record<RigArms, readonly [CodeArm, CodeArm]> = {
  down: [arm("down"), arm("down")],
  swingA: [arm("down", 1), arm("down", -1)],
  swingB: [arm("down", -1), arm("down", 1)],
  point: [arm("forward"), arm("down")],
  up: [arm("up"), arm("up")],
  holdUp: [arm("up"), arm("down")],
  carry: [arm("forward", 0, 1), arm("down")],
  reach: [arm("forward", 1), arm("down")],
  chin: [arm("forward", -1, -3), arm("down")],
  shrug: [arm("up", 1, 3), arm("up", -1, 3)],
  waveA: [arm("up"), arm("down")],
  waveB: [arm("up", 1, 1), arm("down")],
};

/** 腿部帧：前腿与后腿的偏移，迈步时一前一后、抬起的腿上移 1 像素。 */
const legs: Record<RigFrame["legs"], readonly [Point, Point]> = {
  stand: [[0, 0], [0, 0]],
  stepA: [[1, 0], [-1, -1]],
  pass: [[0, -1], [0, 0]],
  stepB: [[-1, -1], [1, 0]],
};

/**
 * 把骨架帧翻译成代码角色的零件摆法，让代码角色与骨架角色共用同一套动作与表情时间轴。
 *
 * @param frame - 骨架帧。
 * @returns 零件摆法。
 */
export function codePose(frame: RigFrame): CodePose {
  const [frontArm, backArm] = arms[frame.arms];
  const [frontLeg, backLeg] = legs[frame.legs];
  const sink = frame.bob + (frame.slump ? 1 : 0);
  return {
    body: sink,
    head: [frame.slump ? 1 : 0, frame.slump ? 1 : 0],
    frontArm: { variant: frontArm.variant, offset: [frontArm.offset[0], frontArm.offset[1] + sink] },
    backArm: { variant: backArm.variant, offset: [backArm.offset[0], backArm.offset[1] + sink] },
    frontLeg, backLeg,
    eyes: frame.eyes === "blink" ? "closed" : frame.eyes,
    mouth: frame.mouth,
  };
}
