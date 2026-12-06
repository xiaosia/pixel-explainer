import { drawScaled, progress } from "./cyber-motion";
import { withAlpha } from "./cyber-opening-minimal";
import { drawChapterChips, drawTagline, type OpeningScene } from "./cyber-opening-shared";
import { cyberColors, hash } from "./cyber-palette";
import { cyberText, drawCyberText } from "./cyber-text";

/** 终端每个字符的打字间隔。 */
const charMs = 28;

/**
 * 终端黑客风格片头：黑底扫描线，左上角逐行打出启动命令；标题从左到右“解码”，未解开的部分是闪烁的色块；
 * 一句话承诺与本期关卡随后出现，光标一直闪烁。
 *
 * @param context - 屏幕坐标上下文。
 * @param scene - 片头绘制参数。
 * @returns 不返回值。
 */
export function drawTerminalOpening(context: CanvasRenderingContext2D, scene: OpeningScene): void {
  const { t, at, template, accent, beat } = scene;
  context.fillStyle = "#030503";
  context.fillRect(0, 0, 480, 270);
  context.fillStyle = withAlpha(accent, 0.05);
  for (let y = 0; y < 270; y += 3) context.fillRect(0, y, 480, 1);
  const commands = [`> boot ${scene.heading}`, `> load "${beat.title}"`, ...(template.showSummary ? [`> ${scene.summary}`] : [])];
  let clock = at.load;
  commands.forEach((command, index) => {
    const characters = [...command];
    const typed = Math.min(characters.length, Math.floor(Math.max(0, t - clock) / charMs));
    if (typed > 0) drawCyberText(context, characters.slice(0, typed).join(""), 32, 28 + index * 16, { font: "mono", size: 12, color: accent, outline: null });
    const typing = typed > 0 && typed < characters.length;
    const waiting = index === commands.length - 1 && typed === characters.length && Math.floor(t / 260) % 2 === 0;
    if (typing || waiting) {
      context.fillStyle = accent;
      context.fillRect(32 + Math.round(typed * 7.2), 30 + index * 16, 6, 11);
    }
    clock += characters.length * charMs + 120;
  });
  drawDecodedTitle(context, beat.title, t, at.slam, accent);
  if (template.showTagline) drawTagline(context, beat.tagline, t, at, 168, accent);
  if (template.showChapters) drawChapterChips(context, beat.chapters, t, at, accent, 194);
}

/**
 * 标题解码：已解开的部分按原文显示，其余位置是按时间闪烁的色块，600 毫秒内从左到右全部解开。
 *
 * @returns 不返回值。
 */
function drawDecodedTitle(context: CanvasRenderingContext2D, title: string, t: number, slam: number, accent: string): void {
  if (t < slam) return;
  const text = cyberText(title, { font: "sans", size: 18, weight: 900, color: cyberColors.white, outline: cyberColors.ink, outlineWidth: 2 });
  const fit = Math.min(2.4, 420 / text.width);
  const width = text.width * fit;
  const height = text.height * fit;
  const left = 240 - width / 2;
  const top = 128 - height / 2;
  const solved = progress(t, slam, 600);
  context.save();
  context.beginPath();
  context.rect(left, top, width * solved, height);
  context.clip();
  drawScaled(context, text, 240, 128, fit);
  context.restore();
  const count = [...title].length;
  const cell = width / Math.max(1, count);
  const frame = Math.floor(t / 50);
  for (let index = Math.floor(solved * count); index < count; index += 1) {
    if (hash(index + frame * 31, 5) < 0.35) continue;
    context.fillStyle = withAlpha(accent, 0.4 + 0.5 * hash(index, frame));
    context.fillRect(Math.round(left + index * cell + cell * 0.15), Math.round(top + height * 0.2), Math.max(2, Math.round(cell * 0.7)), Math.round(height * 0.6));
  }
}
