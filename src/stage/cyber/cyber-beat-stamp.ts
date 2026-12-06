import type { CyberBeat, CyberTone } from "@foundation/contracts";
import { easeOutBack, progress } from "./cyber-motion";
import { canvas, cyberColors, hash } from "./cyber-palette";
import { cyberText } from "./cyber-text";

type StampBeat = Extract<CyberBeat, { kind: "stamp" }>;

const toneColors: Record<CyberTone, string> = { cyan: cyberColors.cyan, orange: cyberColors.orange,
  green: cyberColors.green, red: cyberColors.red, white: cyberColors.white };
/** 印章倾斜角度（弧度）、落下时长与飞溅墨点时长。 */
const tilt = -0.12;
const slamMs = 200;
const splashMs = 260;
const cache = new Map<string, HTMLCanvasElement>();

/**
 * 世界坐标中的印章：双线边框的暗底印章，略微倾斜，从 2.4 倍砸到原尺寸，落下瞬间溅出墨点。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 印章节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawStampWorld(context: CanvasRenderingContext2D, beat: StampBeat, timeMs: number): void {
  const sprite = stampSprite(beat.text, toneColors[beat.tone]);
  const scale = 2.4 - 1.4 * easeOutBack(progress(timeMs, beat.atMs, slamMs));
  context.save();
  context.translate(Math.round(beat.x), Math.round(beat.y));
  context.rotate(tilt);
  context.scale(scale, scale);
  context.drawImage(sprite, -Math.round(sprite.width / 2), -Math.round(sprite.height / 2));
  context.restore();
  const splash = progress(timeMs, beat.atMs + slamMs * 0.6, splashMs);
  if (splash <= 0 || splash >= 1) return;
  context.fillStyle = toneColors[beat.tone];
  for (let index = 0; index < 8; index += 1) {
    const angle = index / 8 * Math.PI * 2 + hash(index, beat.atMs) * 0.6;
    const reach = sprite.width / 2 + 4 + splash * 18 * (0.6 + hash(index + 9, beat.atMs) * 0.6);
    const size = splash < 0.6 ? 2 : 1;
    context.fillRect(Math.round(beat.x + Math.cos(angle) * reach), Math.round(beat.y + Math.sin(angle) * reach * 0.5), size, size);
  }
}

/**
 * 生成印章贴图：外粗内细两道边框、暗色底、居中文字，边框按固定种子缺几个像素模拟油墨不匀。
 *
 * @param text - 印章文字。
 * @param color - 印章颜色。
 * @returns 贴图。
 */
function stampSprite(text: string, color: string): HTMLCanvasElement {
  const key = `${text}|${color}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const label = cyberText(text, { font: "sans", size: 20, color, outline: null });
  const width = label.width + 22;
  const height = label.height + 12;
  const sprite = canvas(width, height);
  const context = sprite.getContext("2d")!;
  context.fillStyle = color;
  context.fillRect(0, 0, width, height);
  context.fillStyle = cyberColors.ink;
  context.fillRect(3, 3, width - 6, height - 6);
  context.fillStyle = color;
  context.fillRect(5, 5, width - 10, 1); context.fillRect(5, height - 6, width - 10, 1);
  context.fillRect(5, 5, 1, height - 10); context.fillRect(width - 6, 5, 1, height - 10);
  context.drawImage(label, Math.round((width - label.width) / 2), Math.round((height - label.height) / 2) + 1);
  for (let index = 0; index < Math.round((width + height) / 6); index += 1) {
    const along = Math.floor(hash(index, text.length * 13) * (width + height) * 2);
    const [x, y] = along < width ? [along, 0] : along < width * 2 ? [along - width, height - 2]
      : along < width * 2 + height ? [0, along - width * 2] : [width - 2, along - width * 2 - height];
    context.clearRect(x, y, 2, 1);
  }
  cache.set(key, sprite);
  return sprite;
}
