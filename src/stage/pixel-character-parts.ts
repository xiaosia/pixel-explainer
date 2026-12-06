import type { PixelCharacterLook } from "@foundation/contracts";
import { shade } from "./pixel-colors";

/** 人物在单帧中的姿态；外观之外的一切动画都由这些开关决定。 */
export interface PixelPose {
  blink: boolean;
  mouthOpen: boolean;
  pointing: boolean;
}

/** 人物精灵网格尺寸（每格一个美术像素）。 */
export const characterGridWidth = 24;
export const characterGridHeight = 36;

type Paint = (x: number, y: number, width: number, height: number, color: string) => void;
type PartPainter = (paint: Paint, look: PixelCharacterLook) => void;

const ink = "#141420";

/** 发型绘制表；新增发型只需登记一项。 */
const hairPainters: Record<PixelCharacterLook["hairStyle"], { back: PartPainter; front: PartPainter }> = {
  short: { back: () => undefined, front: drawShortHair },
  long: { back: (paint, look) => paint(4, 3, 14, 16, shade(look.hairColor, 0.8)), front: drawShortHair },
  topknot: {
    back: () => undefined,
    front: (paint, look) => {
      drawShortHair(paint, look);
      paint(9, 0, 4, 3, look.hairColor);
      paint(8, 1, 6, 1, look.trimColor);
    },
  },
};

/** 服装绘制表；骨架相同，只换轮廓与配色。 */
const outfitPainters: Record<PixelCharacterLook["outfit"], PartPainter> = {
  suit: (paint, look) => {
    paint(5, 16, 12, 12, look.outfitColor);
    paint(15, 16, 2, 12, shade(look.outfitColor, 0.75));
    paint(9, 16, 4, 4, "#f4f1e8");
    paint(10, 17, 2, 6, look.trimColor);
    paint(6, 28, 4, 5, "#2a2a3a");
    paint(12, 28, 4, 5, "#2a2a3a");
    paint(5, 33, 5, 2, ink);
    paint(12, 33, 5, 2, ink);
  },
  robe: (paint, look) => {
    paint(4, 16, 14, 16, look.outfitColor);
    paint(16, 16, 2, 16, shade(look.outfitColor, 0.75));
    for (let step = 0; step < 5; step += 1) paint(8 + step, 16 + step, 1, 1, look.trimColor);
    for (let step = 0; step < 3; step += 1) paint(13 - step, 16 + step, 1, 1, look.trimColor);
    paint(4, 23, 14, 2, look.trimColor);
    paint(6, 32, 4, 2, ink);
    paint(12, 32, 4, 2, ink);
  },
};

/**
 * 按外观与姿态绘制人物各部件；绘制顺序即遮挡顺序。
 *
 * @param paint - 以网格单位填充矩形的函数。
 * @param look - 人物外观。
 * @param pose - 当前姿态。
 * @returns 不返回值。
 */
export function paintCharacter(paint: Paint, look: PixelCharacterLook, pose: PixelPose): void {
  hairPainters[look.hairStyle].back(paint, look);
  outfitPainters[look.outfit](paint, look);
  paint(3, 17, 2, 9, look.outfitColor);
  paint(3, 26, 2, 2, look.skinColor);
  paintRightArm(paint, look, pose.pointing);
  paint(9, 14, 4, 2, shade(look.skinColor, 0.85));
  paintHead(paint, look, pose);
  hairPainters[look.hairStyle].front(paint, look);
}

/**
 * 绘制头部、五官与配件。
 *
 * @param paint - 网格填充函数。
 * @param look - 人物外观。
 * @param pose - 当前姿态，决定眨眼和口型。
 * @returns 不返回值。
 */
function paintHead(paint: Paint, look: PixelCharacterLook, pose: PixelPose): void {
  paint(6, 4, 10, 10, look.skinColor);
  paint(5, 6, 1, 6, look.skinColor);
  paint(16, 6, 1, 6, look.skinColor);
  paint(14, 5, 2, 9, shade(look.skinColor, 0.88));
  if (look.accessory === "glasses") paintGlasses(paint);
  paint(8, pose.blink ? 9 : 8, 1, pose.blink ? 1 : 2, ink);
  paint(13, pose.blink ? 9 : 8, 1, pose.blink ? 1 : 2, ink);
  paint(10, 12, 2, pose.mouthOpen ? 2 : 1, pose.mouthOpen ? "#5a1a24" : "#9a3a3a");
}

/**
 * 绘制浅色镜片的眼镜，眼睛随后画在镜片上。
 *
 * @param paint - 网格填充函数。
 * @returns 不返回值。
 */
function paintGlasses(paint: Paint): void {
  for (const left of [6, 11]) {
    paint(left, 7, 4, 4, ink);
    paint(left + 1, 8, 2, 2, "#c3dbe8");
  }
  paint(10, 8, 1, 1, ink);
}

/**
 * 绘制右臂；讲解组件在场时手臂指向右侧组件区域。
 *
 * @param paint - 网格填充函数。
 * @param look - 人物外观。
 * @param pointing - 是否指向组件。
 * @returns 不返回值。
 */
function paintRightArm(paint: Paint, look: PixelCharacterLook, pointing: boolean): void {
  if (!pointing) {
    paint(17, 17, 2, 9, look.outfitColor);
    paint(17, 26, 2, 2, look.skinColor);
    return;
  }
  paint(17, 17, 5, 2, look.outfitColor);
  paint(22, 16, 2, 3, look.skinColor);
}

/**
 * 绘制短发主体与刘海，作为多数发型的前层。
 *
 * @param paint - 网格填充函数。
 * @param look - 人物外观。
 * @returns 不返回值。
 */
function drawShortHair(paint: Paint, look: PixelCharacterLook): void {
  paint(6, 2, 10, 3, look.hairColor);
  paint(5, 3, 12, 2, look.hairColor);
  paint(5, 5, 1, 4, look.hairColor);
  paint(16, 5, 1, 4, look.hairColor);
  paint(6, 5, 5, 1, look.hairColor);
  paint(13, 2, 3, 1, shade(look.hairColor, 1.3));
}
