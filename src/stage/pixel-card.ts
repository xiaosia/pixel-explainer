import type { PixelCardData, PixelEpisodePalette } from "@foundation/contracts";
import { progressBetween, pixelTransitionMs } from "@foundation/pixel-explainer";
import { drawPanelFrame, panelInk, clipPanel } from "./pixel-panel";
import { drawPixelText } from "./pixel-text";

/** 每行要点相对上一行的出现间隔。 */
const lineDelayMs = 450;

/** 打字机效果每个字符的耗时。 */
const characterMs = 45;

/**
 * 绘制资料卡：面板滑入后逐行打字显示要点。
 *
 * @param context - 舞台上下文。
 * @param data - 资料卡标题与要点。
 * @param palette - 单期色调。
 * @param elapsedMs - 距组件出现的毫秒数。
 * @param presence - 0 到 1 的组件可见度。
 * @returns 不返回值。
 */
export function drawCard(context: CanvasRenderingContext2D, data: PixelCardData, palette: PixelEpisodePalette,
  elapsedMs: number, presence: number): void {
  clipPanel(context, presence);
  const origin = drawPanelFrame(context, palette, data.title);
  data.lines.forEach((line, index) => {
    const lineStart = pixelTransitionMs + index * lineDelayMs;
    const shown = Math.floor(progressBetween(elapsedMs, lineStart, line.length * characterMs) * line.length);
    if (shown <= 0) return;
    const y = origin.y + index * 34;
    context.fillStyle = palette.accent;
    context.fillRect(origin.x, y + 5, 5, 5);
    context.fillStyle = panelInk;
    context.fillRect(origin.x + 5, y + 10, 1, 1);
    drawPixelText(context, [...line].slice(0, shown).join(""), origin.x + 12, y,
      { size: 14, color: "#f4f1e8", outline: panelInk });
  });
  context.restore();
}
