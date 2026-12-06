import { easeOutCubic, openingChapterStepMs } from "@foundation/pixel-explainer";
import { drawScaled, progress } from "./cyber-motion";
import { drawTagline, type OpeningScene } from "./cyber-opening-shared";
import { cyberColors } from "./cyber-palette";
import { cyberText, drawCyberText } from "./cyber-text";

/**
 * 简洁标题风格片头：深色底与淡淡的主色光晕；中线一道细光展开；频道名淡入；标题柔和浮现、下划线从中间拉开；
 * 一句话承诺与关卡名依次淡入，没有震动和闪光。
 *
 * @param context - 屏幕坐标上下文。
 * @param scene - 片头绘制参数。
 * @returns 不返回值。
 */
export function drawMinimalOpening(context: CanvasRenderingContext2D, scene: OpeningScene): void {
  const { t, at, template, accent, beat } = scene;
  context.fillStyle = "#07080e";
  context.fillRect(0, 0, 480, 270);
  const glow = context.createRadialGradient(240, 130, 10, 240, 130, 220);
  glow.addColorStop(0, withAlpha(accent, 0.16));
  glow.addColorStop(1, withAlpha(accent, 0));
  context.fillStyle = glow;
  context.fillRect(0, 0, 480, 270);
  const line = easeOutCubic(progress(t, at.load, at.slam - at.load));
  context.fillStyle = withAlpha(accent, 0.5 * (1 - progress(t, at.slam, 300)));
  context.fillRect(Math.round(240 - 200 * line), 135, Math.round(400 * line), 1);
  const alpha = context.globalAlpha;
  fade(context, alpha, progress(t, at.load, 400), () =>
    drawCyberText(context, scene.heading, 240, 64, { font: "mono", size: 12, color: accent, outline: null }, "center"));
  if (template.showSummary) fade(context, alpha, progress(t, at.load + 500, 400), () =>
    drawCyberText(context, scene.summary, 240, 82, { font: "sans", size: 12, color: "rgba(233, 236, 245, 0.55)", outline: null }, "center"));
  const title = cyberText(beat.title, { font: "sans", size: 18, weight: 900, color: cyberColors.white, outline: null });
  const fit = Math.min(2.2, 400 / title.width);
  const show = easeOutCubic(progress(t, at.slam, 520));
  if (show > 0) {
    fade(context, alpha, show, () => drawScaled(context, title, 240, 128 + Math.round(6 * (1 - show)), fit * (1.04 - 0.04 * show)));
    const under = easeOutCubic(progress(t, at.slam + 260, 500));
    context.fillStyle = accent;
    context.fillRect(Math.round(240 - title.width * fit * 0.3 * under), 128 + Math.round(title.height * fit / 2) + 4,
      Math.round(title.width * fit * 0.6 * under), 2);
  }
  if (template.showTagline) drawTagline(context, beat.tagline, t, at, 170, cyberColors.white);
  if (!template.showChapters) return;
  const names = beat.chapters.map((name, index) => `${String(index + 1).padStart(2, "0")} ${name}`);
  const half = Math.ceil(names.length / 2);
  const rows = names.length > 4 ? [names.slice(0, half), names.slice(half)] : [names];
  rows.forEach((row, rowIndex) => row.forEach((name, column) => {
    const index = rowIndex * rows[0]!.length + column;
    const x = 240 + (column - (row.length - 1) / 2) * 100;
    fade(context, alpha, progress(t, at.chapters + index * openingChapterStepMs, 300), () =>
      drawCyberText(context, name, Math.round(x), 204 + rowIndex * 18,
        { font: "sans", size: 12, color: index === 0 ? accent : "rgba(233, 236, 245, 0.75)", outline: null }, "center"));
  }));
}

/** 以 amount 的透明度执行绘制。 */
function fade(context: CanvasRenderingContext2D, alpha: number, amount: number, paint: () => void): void {
  if (amount <= 0) return;
  context.globalAlpha = alpha * amount;
  paint();
  context.globalAlpha = alpha;
}

/**
 * 给 #rrggbb 颜色加透明度。
 *
 * @param color - 颜色。
 * @param alpha - 透明度。
 * @returns rgba 字符串。
 */
export function withAlpha(color: string, alpha: number): string {
  const value = Number.parseInt(color.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}
