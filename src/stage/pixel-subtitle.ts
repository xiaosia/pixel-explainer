import type { PixelEpisodePalette, PixelSubtitle } from "@foundation/contracts";
import { ditherRect } from "./pixel-dither";
import { pixelTextSprite, type PixelTextStyle } from "./pixel-text";

const bandTop = 232;
const bandHeight = 30;
const ink = "#0b0d18";

/**
 * 绘制当前时间的单行字幕：深色底带、白字暗描边、关键词强调色。
 *
 * @param context - 舞台上下文。
 * @param subtitles - 已排序且不重叠的字幕。
 * @param palette - 单期色调，提供关键词颜色。
 * @param timeMs - 当前时间。
 * @param stageWidth - 舞台宽度，用于居中。
 * @returns 不返回值。
 */
export function drawSubtitle(context: CanvasRenderingContext2D, subtitles: readonly PixelSubtitle[],
  palette: PixelEpisodePalette, timeMs: number, stageWidth: number): void {
  const current = subtitles.find((item) => timeMs >= item.startMs && timeMs < item.endMs);
  if (!current) return;
  const sprites = splitKeywords(current.text, current.keywords).map((run) =>
    pixelTextSprite(run.text, textStyle(run.keyword ? palette.keyword : "#ffffff")));
  const width = sprites.reduce((sum, sprite) => sum + sprite.width - 2, 0) + 2;
  const left = Math.round((stageWidth - width) / 2);
  ditherRect(context, left - 12, bandTop, width + 24, bandHeight, ink);
  context.fillStyle = ink;
  context.fillRect(left - 12, bandTop - 1, width + 24, 1);
  context.fillRect(left - 12, bandTop + bandHeight, width + 24, 1);
  let x = left;
  for (const sprite of sprites) {
    context.drawImage(sprite, x, bandTop + 6);
    x += sprite.width - 2;
  }
}

/**
 * 字幕文字样式。
 *
 * @param color - 文字颜色。
 * @returns 16 号带暗描边的像素文字样式。
 */
function textStyle(color: string): PixelTextStyle {
  return { size: 16, color, outline: ink };
}

/**
 * 按关键词把字幕切成普通段与强调段。
 *
 * @param text - 字幕全文。
 * @param keywords - 需要强调的词。
 * @returns 按原顺序排列的文本段。
 */
function splitKeywords(text: string, keywords: readonly string[]): { text: string; keyword: boolean }[] {
  const words = keywords.filter(Boolean).sort((left, right) => right.length - left.length);
  if (!words.length) return [{ text, keyword: false }];
  const pattern = new RegExp(`(${words.map(escapeRegExp).join("|")})`, "u");
  return text.split(pattern).filter(Boolean).map((part) => ({ text: part, keyword: words.includes(part) }));
}

/**
 * 转义正则特殊字符。
 *
 * @param value - 原始文本。
 * @returns 可安全放入正则的文本。
 */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}
