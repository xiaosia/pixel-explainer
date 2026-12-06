import type { LibraryAction, LibraryFigure } from "@foundation/contracts";
import { libraryActionsOf, resolveLibraryAction } from "@foundation/pixel-explainer";
import type { RigFrame } from "./cyber-actor-rig";
import { actorSprite, defaultRim } from "./cyber-actor-sprite";
import { codeFigure } from "./cyber-code-figure";
import { atlasImage, type Atlas } from "./cyber-sprite-figure";

/** 播完一次的动作在最后一帧停留多久后重播。 */
const holdMs = 700;
/** 角色与画布边缘至少留出的比例。 */
const margin = 0.04;

interface Bounds { left: number; top: number; right: number; bottom: number }
const rowBounds = new WeakMap<object, Map<number, Bounds | null>>();
const scaledFrames = new WeakMap<object, Map<string, HTMLCanvasElement>>();

/**
 * 在预览画布上绘制角色做某个动作：图片角色直接播放对应动作行，代码与骨架角色按骨架帧绘制。
 * 角色脚底放在画布 88% 高度处，缩放到约 75% 画布高度；举手、宽体型等超出画布的姿势整体缩小，保证完整可见。
 *
 * @param context - 预览画布上下文。
 * @param figure - 角色外观。
 * @param wanted - 想看的动作（缺少时按退回规则显示替代动作）。
 * @param timeMs - 预览时间。
 * @returns 实际显示的动作。
 */
export function drawCharacterPreview(context: CanvasRenderingContext2D, figure: LibraryFigure, wanted: LibraryAction, timeMs: number): LibraryAction {
  const { width, height } = context.canvas;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "rgba(255, 255, 255, 0.06)";
  context.fillRect(width * 0.15, Math.round(height * 0.88), width * 0.7, 2);
  const action = resolveLibraryAction(libraryActionsOf(figure.body), wanted);
  const footY = Math.round(height * 0.88);
  if (figure.body.kind === "sprite") {
    const body = figure.body;
    const atlas = atlasImage(body.atlasAssetId);
    const row = body.actions.find((item) => item.action === action) ?? body.actions[0];
    if (!atlas || !row) return action;
    const cycle = row.frames * row.frameMs + (row.mode === "once" ? holdMs : 0);
    const index = Math.min(row.frames - 1, Math.floor((timeMs % cycle) / row.frameMs));
    const box = spriteRowBounds(atlas, row.row, row.frames, body.cellWidth, body.cellHeight);
    const scale = box ? fitScale(height * 0.75 / body.bodyHeight, width, height, footY,
      { left: box.left - body.cellWidth / 2, right: box.right - body.cellWidth / 2, top: box.top - body.footY, bottom: box.bottom - body.footY }, true)
      : height * 0.75 / body.bodyHeight;
    const frame = scaledFrame(atlas, body.cellWidth, body.cellHeight, row.row, index, scale);
    context.save();
    context.translate(width / 2, footY);
    if (row.facing === "left") context.scale(-1, 1);
    context.drawImage(frame, Math.round(-body.cellWidth / 2 * scale), Math.round(-body.footY * scale));
    context.restore();
    return action;
  }
  const frame = previewFrame(action, timeMs);
  const built = figure.body.kind === "code" ? codeFigure(figure.body.source, frame, defaultRim, 1)
    : { image: actorSprite(figure.body.look, frame).image, foot: [24, 70] as const };
  const fitted = fitScale(height * 0.75 / built.foot[1], width, height, footY, { left: -built.foot[0], right: built.image.width - built.foot[0],
    top: -built.foot[1], bottom: built.image.height - built.foot[1] }, false);
  const scale = Math.max(1, Math.floor(fitted));
  context.save();
  context.imageSmoothingEnabled = false;
  context.drawImage(built.image, Math.round(width / 2 - built.foot[0] * scale), footY - built.foot[1] * scale, built.image.width * scale, built.image.height * scale);
  context.restore();
  return action;
}

/**
 * 在理想缩放与“完整放进画布”之间取较小值。
 *
 * @param preferred - 按身高换算的理想缩放。
 * @param extent - 角色相对脚底中心点的范围（原始像素）。
 * @param symmetric - 左右是否可能镜像翻转（按两侧较宽的一边算）。
 * @returns 实际缩放。
 */
function fitScale(preferred: number, width: number, height: number, footY: number, extent: Bounds, symmetric: boolean): number {
  const pad = Math.round(width * margin);
  const left = symmetric ? Math.max(-extent.left, extent.right) : -extent.left;
  const right = symmetric ? left : extent.right;
  const limits = [preferred, (width / 2 - pad) / Math.max(1, left), (width / 2 - pad) / Math.max(1, right),
    (footY - pad) / Math.max(1, -extent.top), extent.bottom > 0 ? (height - footY) / extent.bottom : Infinity];
  return Math.min(...limits);
}

/**
 * 把图集里的一格高质量缩放到预览尺寸，按图集、格子与缩放缓存；之后每次绘制只是贴一张小图。
 *
 * @returns 缩放后的帧画布。
 */
function scaledFrame(atlas: Atlas, cellWidth: number, cellHeight: number, row: number, index: number, scale: number): HTMLCanvasElement {
  const cache = scaledFrames.get(atlas) ?? new Map<string, HTMLCanvasElement>();
  scaledFrames.set(atlas, cache);
  const key = `${row}:${index}:${scale.toFixed(4)}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const frame = document.createElement("canvas");
  frame.width = Math.max(1, Math.round(cellWidth * scale));
  frame.height = Math.max(1, Math.round(cellHeight * scale));
  const context = frame.getContext("2d")!;
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(atlas, index * cellWidth, row * cellHeight, cellWidth, cellHeight, 0, 0, frame.width, frame.height);
  cache.set(key, frame);
  return frame;
}

/**
 * 某个动作行所有帧里不透明像素的外接框（格内坐标），按图集对象与行缓存。
 *
 * @returns 外接框；整行透明或图集不可读时返回 null。
 */
function spriteRowBounds(atlas: Atlas, row: number, frames: number, cellWidth: number, cellHeight: number): Bounds | null {
  const cache = rowBounds.get(atlas) ?? new Map<number, Bounds | null>();
  rowBounds.set(atlas, cache);
  if (cache.has(row)) return cache.get(row)!;
  let left = cellWidth, top = cellHeight, right = 0, bottom = 0;
  try {
    const work = document.createElement("canvas");
    work.width = cellWidth * frames;
    work.height = cellHeight;
    const context = work.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(atlas, 0, row * cellHeight, work.width, cellHeight, 0, 0, work.width, cellHeight);
    const { data } = context.getImageData(0, 0, work.width, cellHeight);
    for (let y = 0; y < cellHeight; y += 1) {
      for (let x = 0; x < work.width; x += 1) {
        if (data[(y * work.width + x) * 4 + 3]! < 24) continue;
        const cx = x % cellWidth;
        if (cx < left) left = cx;
        if (cx >= right) right = cx + 1;
        if (y < top) top = y;
        bottom = y + 1;
      }
    }
  } catch { right = 0; }
  const result = right > left ? { left, top, right, bottom } : null;
  cache.set(row, result);
  return result;
}

/**
 * 代码角色预览用的骨架帧：走、跑循环迈步，说话开合嘴，挥手来回摆，其余为对应姿势加眨眼与呼吸。
 *
 * @returns 骨架帧。
 */
function previewFrame(action: LibraryAction, timeMs: number): RigFrame {
  const blink = timeMs % 3_200 < 110;
  const base: RigFrame = { legs: "stand", arms: "down", eyes: blink ? "blink" : "open", mouth: "closed", bob: Math.floor(timeMs / 900) % 2, slump: false };
  const cycle = Math.floor(timeMs / 220) % 2;
  if (action === "walk" || action === "run") {
    const step = Math.floor(timeMs / (action === "run" ? 80 : 110)) % 4;
    return { ...base, legs: (["stepA", "pass", "stepB", "pass"] as const)[step]!, arms: (["swingA", "down", "swingB", "down"] as const)[step]!, bob: step % 2 };
  }
  const poses: Partial<Record<LibraryAction, Partial<RigFrame>>> = {
    talk: { mouth: Math.floor(timeMs / 130) % 2 ? "open" : "closed" },
    wave: { arms: cycle ? "waveA" : "waveB" },
    point: { arms: "point" },
    cheer: { arms: "up", eyes: "happy", mouth: "open", bob: cycle },
    jump: { arms: "up", eyes: "happy", mouth: "open", bob: 0 },
    think: { arms: "chin" },
    surprised: { eyes: "shock", mouth: "open", arms: "shrug" },
    sad: { slump: true, eyes: "sad", mouth: "frown" },
    cry: { slump: true, eyes: "sad", mouth: "open" },
    collapse: { slump: true, eyes: "blink", mouth: "frown", bob: 1 },
    angry: { eyes: "angry", mouth: "frown" },
    shrug: { arms: "shrug" },
    sleep: { eyes: "blink", bob: Math.floor(timeMs / 1_400) % 2 },
    smug: { eyes: "happy", mouth: "smile" },
    "hold-up": { arms: "holdUp" },
  };
  return { ...base, ...poses[action] };
}
