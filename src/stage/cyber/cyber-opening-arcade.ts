import { easeOutCubic, type OpeningMoments } from "@foundation/pixel-explainer";
import { drawScaled, easeOutBack, progress, shake } from "./cyber-motion";
import { drawChapterChips, drawTagline, type OpeningScene } from "./cyber-opening-shared";
import { cyberColors, hash } from "./cyber-palette";
import { drawSparks } from "./cyber-props";
import { cyberText, drawCyberText } from "./cyber-text";

const horizon = 150;

/**
 * 游戏开机风格片头：霓虹网格地面向前滚动、星点闪烁；频道名（或读取文字）逐字打出并跑完读取条，读完显示本期概要；
 * 标题带色差与闪光砸入，高光扫过；一句话承诺浮现；本期关卡像选关界面逐个弹出。
 *
 * @param context - 屏幕坐标上下文。
 * @param scene - 片头绘制参数。
 * @returns 不返回值。
 */
export function drawArcadeOpening(context: CanvasRenderingContext2D, scene: OpeningScene): void {
  const { t, at, template, accent } = scene;
  drawBackdrop(context, t, accent);
  drawLoader(context, scene.heading, template.showSummary ? scene.summary : "READY", t, at, accent);
  const offset = shake(t, [at.slam], 3);
  context.translate(offset.x, offset.y);
  drawTitle(context, scene.beat.title, t, at);
  context.translate(-offset.x, -offset.y);
  if (template.showTagline) drawTagline(context, scene.beat.tagline, t, at, 172);
  if (template.showChapters) drawChapterChips(context, scene.beat.chapters, t, at, accent, 194);
}

/** 背景：深色渐变、标题后的光晕、闪烁星点与向前滚动的透视网格地面，开场时一道扫描线自上而下。 */
function drawBackdrop(context: CanvasRenderingContext2D, t: number, accent: string): void {
  const sky = context.createLinearGradient(0, 0, 0, 270);
  sky.addColorStop(0, "#04050d");
  sky.addColorStop(0.55, "#0d1030");
  sky.addColorStop(1, "#1a0b2a");
  context.fillStyle = sky;
  context.fillRect(0, 0, 480, 270);
  const glow = context.createRadialGradient(240, 128, 10, 240, 128, 190);
  glow.addColorStop(0, "rgba(255, 63, 180, 0.32)");
  glow.addColorStop(0.5, "rgba(54, 209, 209, 0.12)");
  glow.addColorStop(1, "rgba(54, 209, 209, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, 480, 270);
  for (let index = 0; index < 48; index += 1) {
    const twinkle = 0.3 + 0.7 * Math.abs(Math.sin(t / 400 + index));
    context.fillStyle = `rgba(233, 236, 245, ${(0.25 + 0.5 * hash(index, 3)) * twinkle})`;
    context.fillRect(Math.round(hash(index, 1) * 480), Math.round(hash(index, 2) * (horizon - 10)), 1, 1);
  }
  context.strokeStyle = "rgba(255, 63, 180, 0.55)";
  context.lineWidth = 1;
  context.beginPath();
  for (let column = -10; column <= 10; column += 1) {
    context.moveTo(240 + column * 6, horizon);
    context.lineTo(240 + column * 70, 270);
  }
  const scroll = (t / 700) % 1;
  for (let row = 0; row < 9; row += 1) {
    const y = horizon + 120 * ((row + scroll) / 9) ** 2;
    context.moveTo(0, Math.round(y) + 0.5);
    context.lineTo(480, Math.round(y) + 0.5);
  }
  context.stroke();
  context.fillStyle = accent;
  context.fillRect(0, horizon, 480, 1);
  const beam = progress(t, 0, 600);
  if (beam > 0 && beam < 1) {
    context.fillStyle = "rgba(159, 246, 242, 0.5)";
    context.fillRect(0, Math.round(270 * beam), 480, 2);
  }
}

/** 频道名（未设置时为 NOW LOADING）逐字打出，读取条从 0 跑到 100%，读完后显示本期概要。 */
function drawLoader(context: CanvasRenderingContext2D, heading: string, summary: string, t: number, at: OpeningMoments, accent: string): void {
  if (t < at.load) return;
  const word = [...heading];
  const typed = Math.min(word.length, Math.floor((t - at.load) / 45));
  const cursor = typed < word.length || Math.floor(t / 260) % 2 === 0 ? "_" : " ";
  drawCyberText(context, `${word.slice(0, typed).join("")}${cursor}`, 240, 52, { font: "mono", size: 12, color: accent, outline: null }, "center");
  const fill = easeOutCubic(progress(t, at.load + 100, 650));
  context.fillStyle = "rgba(54, 209, 209, 0.25)";
  context.fillRect(180, 70, 120, 3);
  context.fillStyle = accent;
  context.fillRect(180, 70, Math.round(120 * fill), 3);
  drawCyberText(context, fill < 1 ? `${Math.round(fill * 100)}%` : summary, 240, 76,
    { font: fill < 1 ? "mono" : "sans", size: 12, color: "rgba(159, 246, 242, 0.75)", outline: null }, "center");
}

/** 标题：从放大状态砸入，砸入瞬间闪白、光环与火花，并带短暂的红青色差；之后一道高光扫过。 */
function drawTitle(context: CanvasRenderingContext2D, title: string, t: number, at: OpeningMoments): void {
  if (t < at.slam) return;
  const style = { font: "sans" as const, size: 18, weight: 900, outline: cyberColors.ink, outlineWidth: 2 };
  const main = cyberText(title, { ...style, color: cyberColors.white });
  const fit = Math.min(2.4, 420 / main.width);
  const pop = easeOutBack(progress(t, at.slam, 280));
  const scale = fit * (1.9 - 0.9 * pop);
  const split = Math.round(6 * (1 - progress(t, at.slam, 320)));
  if (split > 0) {
    const alpha = context.globalAlpha;
    context.globalAlpha = alpha * 0.7;
    drawScaled(context, cyberText(title, { ...style, color: cyberColors.magenta }), 240 - split, 128, scale);
    drawScaled(context, cyberText(title, { ...style, color: cyberColors.cyan }), 240 + split, 128, scale);
    context.globalAlpha = alpha;
  }
  drawScaled(context, main, 240, 128, scale);
  const sweep = progress(t, at.sweep, 700);
  if (sweep > 0 && sweep < 1) {
    const half = main.width * fit / 2;
    context.save();
    context.beginPath();
    context.rect(240 - half, 128 - main.height * fit / 2, half * 2, main.height * fit);
    context.clip();
    context.globalCompositeOperation = "lighter";
    context.fillStyle = "rgba(255, 255, 255, 0.35)";
    const x = 240 - half - 30 + (half * 2 + 60) * sweep;
    context.beginPath();
    context.moveTo(x, 90); context.lineTo(x + 14, 90); context.lineTo(x - 6, 170); context.lineTo(x - 20, 170);
    context.fill();
    context.restore();
  }
  const flash = 1 - progress(t, at.slam, 220);
  if (flash > 0) {
    const alpha = context.globalAlpha;
    context.globalAlpha = alpha * flash * 0.6;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 480, 270);
    context.globalAlpha = alpha;
    const ring = progress(t, at.slam, 420);
    context.strokeStyle = `rgba(255, 210, 138, ${1 - ring})`;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(240, 128, 20 + ring * 160, 0, Math.PI * 2);
    context.stroke();
  }
  drawSparks(context, t, at.slam, 240, 128, 11);
}
