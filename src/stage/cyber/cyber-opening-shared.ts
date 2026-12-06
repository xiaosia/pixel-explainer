import type { CyberBeat, PixelOpening, PixelOpeningAccent } from "@foundation/contracts";
import { easeOutCubic, openingChapterStepMs, type OpeningMoments } from "@foundation/pixel-explainer";
import { easeOutBack, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { cyberText, drawCyberText } from "./cyber-text";

/** 片头节拍。 */
export type OpeningBeat = Extract<CyberBeat, { kind: "opening" }>;

/** 各风格片头共用的绘制参数：节拍、片头内时间、时间点、模板、主色、打字标题与本期概要。 */
export interface OpeningScene {
  beat: OpeningBeat;
  t: number;
  at: OpeningMoments;
  template: PixelOpening;
  accent: string;
  heading: string;
  summary: string;
}

/** 模板主色到色值。 */
export const openingAccents: Record<PixelOpeningAccent, string> = {
  cyan: cyberColors.cyan, magenta: cyberColors.magenta, gold: cyberColors.gold, green: "#4dff88",
};

/**
 * 一句话承诺：在时间点浮现并轻微上移。
 *
 * @param context - 屏幕坐标上下文。
 * @param tagline - 承诺文字，为空时不画。
 * @param t - 片头内时间。
 * @param at - 时间点。
 * @param y - 文字顶部位置。
 * @param color - 文字颜色。
 * @returns 不返回值。
 */
export function drawTagline(context: CanvasRenderingContext2D, tagline: string, t: number, at: OpeningMoments, y: number,
  color: string = cyberColors.gold): void {
  const rise = easeOutCubic(progress(t, at.tagline, 320));
  if (!tagline || rise <= 0) return;
  const alpha = context.globalAlpha;
  context.globalAlpha = alpha * rise;
  drawCyberText(context, tagline, 240, y + Math.round(8 * (1 - rise)), { font: "sans", size: 14, weight: 800, color, outline: cyberColors.ink }, "center");
  context.globalAlpha = alpha;
}

/**
 * 本期关卡：像选关界面一样逐个弹出的小牌，放不下时排成两行；第一关用金色边框。
 *
 * @param context - 屏幕坐标上下文。
 * @param chapters - 章节名。
 * @param t - 片头内时间。
 * @param at - 时间点。
 * @param accent - 主色。
 * @param top - “本期关卡”小标题的位置，小牌在其下方。
 * @returns 不返回值。
 */
export function drawChapterChips(context: CanvasRenderingContext2D, chapters: readonly string[], t: number, at: OpeningMoments,
  accent: string, top: number): void {
  if (!chapters.length || t < at.chapters) return;
  drawCyberText(context, "▶ 本期关卡", 240, top, { font: "sans", size: 12, color: accent, outline: cyberColors.ink }, "center");
  const chips = chapters.map((name, index) => cyberText(`${index + 1} ${name}`, { font: "sans", size: 12, weight: 700, color: cyberColors.white, outline: null }));
  const rows = chips.reduce((sum, chip) => sum + chip.width + 18, 0) > 440 ? 2 : 1;
  const perRow = Math.ceil(chips.length / rows);
  for (let row = 0; row < rows; row += 1) {
    const items = chips.slice(row * perRow, (row + 1) * perRow);
    let x = 240 - items.reduce((sum, chip) => sum + chip.width + 18, -6) / 2;
    items.forEach((chip, column) => {
      const index = row * perRow + column;
      const pop = easeOutBack(progress(t, at.chapters + index * openingChapterStepMs, 220));
      const width = chip.width + 12;
      if (pop > 0) {
        context.save();
        context.translate(Math.round(x + width / 2), top + 26 + row * 22);
        context.scale(pop, pop);
        context.fillStyle = "rgba(11, 16, 32, 0.9)";
        context.fillRect(-width / 2, -9, width, 18);
        context.strokeStyle = index === 0 ? cyberColors.gold : accent;
        context.strokeRect(-width / 2 + 0.5, -8.5, width - 1, 17);
        context.drawImage(chip, Math.round(-chip.width / 2), Math.round(-chip.height / 2));
        context.restore();
      }
      x += width + 6;
    });
  }
}
