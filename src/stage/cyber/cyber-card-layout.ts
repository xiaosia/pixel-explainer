import type { CyberBeat, CyberEpisode } from "@foundation/contracts";
import { beatStart } from "@foundation/pixel-explainer";
import { bigNumberRect } from "./cyber-beat-cards";
import { checklistRect } from "./cyber-beat-checklist";
import { compareRect } from "./cyber-beat-compare";
import { quoteRect } from "./cyber-beat-quote";
import { easeInOut, progress, worldToScreen, type Camera } from "./cyber-motion";
import { anticipateMs, isRevealCard } from "./cyber-reveal";
import { cardChoice, type CardChoice } from "./cyber-variants";

/** 屏幕上的矩形（480×270 逻辑坐标）。 */
export interface CardRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 物体为卡片让位后的位置、缩放与透明度。 */
export interface Placement {
  x: number;
  y: number;
  scale: number;
  alpha: number;
}

/** 物体可以退让到的安全区：顶部章节条以下、字幕以上。 */
const safe = { left: 6, top: 24, right: 474, bottom: 232 } as const;
const margin = 6;

/**
 * 卡片在屏幕上占据的矩形，与各卡片版式的绘制布局一致。
 *
 * @param beat - 卡片节拍。
 * @param choice - 选中的内置版式或库特效；库特效用它声明的 bounds。
 * @returns 矩形。
 */
export function cardRect(beat: CyberBeat, choice: CardChoice): CardRect {
  if (choice.custom) return choice.custom.bounds;
  const layout = choice.layout;
  switch (beat.kind) {
    case "compare": return compareRect(beat, layout);
    case "quote": return quoteRect(beat, layout);
    case "checklist": return checklistRect(beat, layout);
    case "big-number": return bigNumberRect(layout);
    case "achievement": return { x: 88, y: 82, width: 304, height: 80 };
    case "terminal": return { x: 146, y: 102 - beat.lines.length * 9, width: 238, height: 86 + beat.lines.length * 18 };
    case "growth-chart": return { x: 32, y: 26, width: 420, height: 196 };
    default: return { x: 140, y: 80, width: 200, height: 100 };
  }
}

/**
 * 矩形中心。
 *
 * @param rect - 矩形。
 * @returns 中心点。
 */
export function rectCenter(rect: CardRect): { x: number; y: number } {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

/**
 * 当前最需要让位的卡片：取在场揭示卡片中出现程度最高的一张。出现程度在蓄势阶段从 0 升到 1，消失前 250ms 回落。
 *
 * @param episode - 赛博规格。
 * @param beats - 当前生效的节拍。
 * @param timeMs - 当前时间。
 * @returns 卡片矩形与出现程度；没有卡片时返回 null。
 */
export function activeCard(episode: CyberEpisode, beats: readonly CyberBeat[], timeMs: number): { rect: CardRect; weight: number } | null {
  let best: { rect: CardRect; weight: number } | null = null;
  for (const beat of beats) {
    if (!isRevealCard(beat)) continue;
    const weight = easeInOut(Math.min(progress(timeMs, beatStart(beat), anticipateMs), 1 - progress(timeMs, beat.endMs - 250, 250)));
    if (weight > 0 && (!best || weight > best.weight)) best = { rect: cardRect(beat, cardChoice(episode, beat)), weight };
  }
  return best;
}

/**
 * 让世界层物体给屏幕卡片让位：物体与卡片重叠时，在卡片左、右、上、下四块空地中挑能放得最大的一块，
 * 缩小并平移过去；哪里都放不下时就压暗留在原地。结果按卡片出现程度与原位混合，进出都是平滑过渡。
 *
 * @param card - 当前卡片与出现程度。
 * @param camera - 当前镜头（物体位于世界坐标）。
 * @param box - 物体中心与尺寸（世界坐标）。
 * @returns 物体的新中心、缩放与透明度（世界坐标）。
 */
export function dodgeCard(card: { rect: CardRect; weight: number } | null, camera: Camera, box: { x: number; y: number; width: number; height: number }): Placement {
  const stay = { x: box.x, y: box.y, scale: 1, alpha: 1 };
  if (!card) return stay;
  const center = worldToScreen(camera, box);
  const width = box.width * camera.zoom;
  const height = box.height * camera.zoom;
  const { rect } = card;
  const overlaps = center.x + width / 2 > rect.x && center.x - width / 2 < rect.x + rect.width
    && center.y + height / 2 > rect.y && center.y - height / 2 < rect.y + rect.height;
  if (!overlaps) return stay;
  const regions: CardRect[] = [
    { x: safe.left, y: safe.top, width: rect.x - margin - safe.left, height: safe.bottom - safe.top },
    { x: rect.x + rect.width + margin, y: safe.top, width: safe.right - rect.x - rect.width - margin, height: safe.bottom - safe.top },
    { x: safe.left, y: safe.top, width: safe.right - safe.left, height: rect.y - margin - safe.top },
    { x: safe.left, y: rect.y + rect.height + margin, width: safe.right - safe.left, height: safe.bottom - rect.y - rect.height - margin },
  ];
  let target: { x: number; y: number; scale: number } | null = null;
  for (const region of regions) {
    if (region.width < 24 || region.height < 24) continue;
    const scale = Math.min(1, region.width / width, region.height / height);
    const halfWidth = width * scale / 2;
    const halfHeight = height * scale / 2;
    const x = Math.min(region.x + region.width - halfWidth, Math.max(region.x + halfWidth, center.x));
    const y = Math.min(region.y + region.height - halfHeight, Math.max(region.y + halfHeight, center.y));
    const better = !target || scale > target.scale + 0.05
      || (Math.abs(scale - target.scale) <= 0.05 && Math.hypot(x - center.x, y - center.y) < Math.hypot(target.x - center.x, target.y - center.y));
    if (better) target = { x, y, scale };
  }
  const weight = card.weight;
  if (!target || target.scale < 0.4) return { ...stay, alpha: 1 - 0.7 * weight };
  const dx = (target.x - center.x) / camera.zoom;
  const dy = (target.y - center.y) / camera.zoom;
  return { x: box.x + dx * weight, y: box.y + dy * weight, scale: 1 + (target.scale - 1) * weight, alpha: 1 };
}
