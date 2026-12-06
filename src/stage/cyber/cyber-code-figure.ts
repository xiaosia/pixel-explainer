import type { LibraryArmShape, LibraryCodeSource, LibraryPixels } from "@foundation/contracts";
import { addOutline } from "../pixel-character";
import type { ActorRim } from "./cyber-actor-sprite";
import { lightSprite } from "./cyber-actor-sprite";
import { rigHeight, type RigFrame } from "./cyber-actor-rig";
import { codePose } from "./cyber-code-pose";
import type { ActorFigure } from "./cyber-figure";
import { canvas } from "./cyber-palette";

type Point = readonly [number, number];

/** 一个摆放好的零件：网格、左上角（脚底中心为原点的装配坐标）与明暗系数。 */
interface Placed { pixels: LibraryPixels; at: Point; shade: number }

/** 组装结果：零件按绘制顺序排列，以及前手与头顶的装配坐标。 */
interface Assembly { parts: Placed[]; hand: Point; head: Point }

const sourceIds = new WeakMap<LibraryCodeSource, number>();
const cache = new Map<string, Omit<ActorFigure, "scale">>();
const idleHeights = new WeakMap<LibraryCodeSource, number>();
let nextSource = 1;

/** 后侧手臂与腿的压暗系数，制造前后层次。 */
const backShade = 0.72;

/**
 * 代码角色在某一帧的贴图：按骨架帧组装零件，加场景光与外描边；同一角色同一帧只生成一次。
 *
 * @param source - 代码角色。
 * @param frame - 骨架帧。
 * @param rim - 轮廓光。
 * @param size - 尺寸（已乘相对身高与进场缩放）。
 * @returns 贴图与锚点。
 */
export function codeFigure(source: LibraryCodeSource, frame: RigFrame, rim: ActorRim, size: number): ActorFigure {
  if (!sourceIds.has(source)) sourceIds.set(source, nextSource++);
  const key = JSON.stringify([sourceIds.get(source), frame, rim]);
  let built = cache.get(key);
  if (!built) {
    built = render(source, assemble(source, frame), rim);
    cache.set(key, built);
  }
  const raw = rigHeight * size / idleHeight(source);
  return { ...built, scale: Math.max(0.5, Math.round(raw * 2) / 2) };
}

/**
 * 按骨架帧把零件装配到脚底中心为原点的坐标系：腿站在地面上，身体接在髋部，头接在脖子，手臂接在肩膀；
 * 后侧手臂和腿向后错开 depth 像素并压暗。
 *
 * @returns 装配结果。
 */
function assemble(source: LibraryCodeSource, frame: RigFrame): Assembly {
  const pose = codePose(frame);
  const legHeight = source.leg.pixels.length;
  const hip: Point = [Math.round(source.body.depth / 2), -legHeight + source.leg.hip[1]];
  const back = (point: Point): Point => [point[0] - source.body.depth, point[1]];
  const legAt = (anchor: Point, offset: Point): Point => [anchor[0] - source.leg.hip[0] + offset[0], anchor[1] - source.leg.hip[1] + offset[1]];
  const bodyAt: Point = [hip[0] - source.body.hip[0], hip[1] - source.body.hip[1] + pose.body];
  const headAt: Point = [bodyAt[0] + source.body.neck[0] - source.head.neck[0] + pose.head[0], bodyAt[1] + source.body.neck[1] - source.head.neck[1] + pose.head[1]];
  const shoulder: Point = [bodyAt[0] + source.body.shoulder[0], bodyAt[1] + source.body.shoulder[1]];
  const arm = (variant: keyof LibraryCodeSource["arm"], anchor: Point, offset: Point) => {
    const shape: LibraryArmShape = source.arm[variant] ?? source.arm.forward ?? source.arm.down;
    const raise = source.arm[variant] ? 0 : variant === "up" ? -3 : 0;
    const at: Point = [anchor[0] - shape.shoulder[0] + offset[0], anchor[1] - shape.shoulder[1] + offset[1] + raise];
    return { placed: { pixels: shape.pixels, at, shade: 1 }, hand: [at[0] + shape.hand[0], at[1] + shape.hand[1]] as Point };
  };
  const backArm = arm(pose.backArm.variant, back(shoulder), pose.backArm.offset);
  const frontArm = arm(pose.frontArm.variant, shoulder, pose.frontArm.offset);
  const eyes = source.eyes[pose.eyes] ?? source.eyes.open;
  const mouth = source.mouth[pose.mouth] ?? source.mouth.closed;
  const attach = (on: "head" | "body", at: Point): Point => {
    const base = on === "head" ? headAt : bodyAt;
    return [base[0] + at[0], base[1] + at[1]];
  };
  const accessories = (front: boolean) => source.accessories.filter((item) => item.front === front)
    .map((item) => ({ pixels: item.pixels, at: attach(item.on, item.at), shade: 1 }));
  return {
    parts: [
      { ...backArm.placed, shade: backShade },
      { pixels: source.leg.pixels, at: legAt(back(hip), pose.backLeg), shade: backShade },
      { pixels: source.leg.pixels, at: legAt(hip, pose.frontLeg), shade: 1 },
      { pixels: source.body.pixels, at: bodyAt, shade: 1 },
      { pixels: source.head.pixels, at: headAt, shade: 1 },
      { pixels: eyes, at: [headAt[0] + source.head.eyes[0], headAt[1] + source.head.eyes[1]], shade: 1 },
      { pixels: mouth, at: [headAt[0] + source.head.mouth[0], headAt[1] + source.head.mouth[1]], shade: 1 },
      ...accessories(false),
      frontArm.placed,
      ...accessories(true),
    ],
    hand: frontArm.hand,
    head: [headAt[0] + Math.round([...source.head.pixels[0]!].length * 0.6), headAt[1]],
  };
}

/**
 * 把装配结果画成贴图：外留 1 像素给描边，再加场景光与外描边。
 *
 * @returns 贴图与锚点（不含缩放）。
 */
function render(source: LibraryCodeSource, assembly: Assembly, rim: ActorRim): Omit<ActorFigure, "scale"> {
  const bounds = boundsOf(assembly.parts);
  const image = canvas(bounds.maxX - bounds.minX + 2, bounds.maxY - bounds.minY + 2);
  const context = image.getContext("2d", { willReadFrequently: true })!;
  const ox = 1 - bounds.minX;
  const oy = 1 - bounds.minY;
  for (const part of assembly.parts) paint(context, source.palette, part, ox, oy);
  lightSprite(context, image.width, image.height, rim);
  addOutline(context, image.width, image.height);
  return { image, foot: [ox, oy], hand: [assembly.hand[0] + ox, assembly.hand[1] + oy], head: [assembly.head[0] + ox, assembly.head[1] + oy + 3], crown: 0,
    smooth: false, mirrored: false };
}

/** 逐格填色；明暗系数小于 1 时整体压暗。 */
function paint(context: CanvasRenderingContext2D, palette: Record<string, string>, part: Placed, ox: number, oy: number): void {
  part.pixels.forEach((row, y) => [...row].forEach((char, x) => {
    if (char === ".") return;
    context.fillStyle = part.shade === 1 ? palette[char]! : darken(palette[char]!, part.shade);
    context.fillRect(part.at[0] + x + ox, part.at[1] + y + oy, 1, 1);
  }));
}

/** 零件覆盖的范围（含脚底原点）。 */
function boundsOf(parts: readonly Placed[]) {
  let minX = 0; let minY = 0; let maxX = 1; let maxY = 1;
  for (const part of parts) {
    minX = Math.min(minX, part.at[0]);
    minY = Math.min(minY, part.at[1]);
    maxX = Math.max(maxX, part.at[0] + [...part.pixels[0]!].length);
    maxY = Math.max(maxY, part.at[1] + part.pixels.length);
  }
  return { minX, minY, maxX, maxY };
}

/** 待机帧从头顶到脚底的高度，用于把角色换算到标准身高。 */
function idleHeight(source: LibraryCodeSource): number {
  const cached = idleHeights.get(source);
  if (cached) return cached;
  const idle: RigFrame = { legs: "stand", arms: "down", eyes: "open", mouth: "closed", bob: 0, slump: false };
  const height = Math.max(4, -boundsOf(assemble(source, idle).parts).minY);
  idleHeights.set(source, height);
  return height;
}

/** 按系数压暗 #rrggbb 颜色。 */
function darken(color: string, factor: number): string {
  const value = Number.parseInt(color.slice(1), 16);
  const channel = (shift: number) => Math.round(((value >> shift) & 255) * factor);
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}
