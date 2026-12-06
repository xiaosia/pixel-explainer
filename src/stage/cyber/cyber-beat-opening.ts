import type { PixelOpening } from "@foundation/contracts";
import { easeOutCubic, openingMoments } from "@foundation/pixel-explainer";
import { progress } from "./cyber-motion";
import { drawArcadeOpening } from "./cyber-opening-arcade";
import { drawMinimalOpening } from "./cyber-opening-minimal";
import { openingAccents, type OpeningBeat, type OpeningScene } from "./cyber-opening-shared";
import { drawTerminalOpening } from "./cyber-opening-terminal";
import { drawTvOpening } from "./cyber-opening-tv";
import { cyberColors } from "./cyber-palette";

const looks = { arcade: drawArcadeOpening, minimal: drawMinimalOpening, terminal: drawTerminalOpening, tv: drawTvOpening } as const;

/**
 * 片头：按开头模板的风格绘制，开头从黑场渐亮，最后 350 毫秒整体淡出露出第一个场景。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 片头节拍。
 * @param timeMs - 全片时间。
 * @param episodeMs - 全片时长，用于显示“约几分钟”。
 * @param template - 模板外观与项目片头设置。
 * @returns 不返回值。
 */
export function drawOpening(context: CanvasRenderingContext2D, beat: OpeningBeat, timeMs: number, episodeMs: number,
  template: PixelOpening): void {
  const t = timeMs - beat.startMs;
  const at = openingMoments(beat.endMs - beat.startMs);
  const minutes = Math.max(1, Math.round(episodeMs / 60_000));
  const scene: OpeningScene = { beat, t, at, template, accent: openingAccents[template.accent], heading: template.showChannel && template.channel ? template.channel : template.loading,
    summary: beat.chapters.length ? `本期 ${beat.chapters.length} 关 · 约 ${minutes} 分钟` : `约 ${minutes} 分钟` };
  context.save();
  context.globalAlpha = 1 - easeOutCubic(progress(t, at.exit, beat.endMs - beat.startMs - at.exit));
  looks[template.look](context, scene);
  context.restore();
  const enter = 1 - progress(t, 0, 260);
  if (enter > 0) {
    context.fillStyle = cyberColors.ink;
    context.globalAlpha = enter;
    context.fillRect(0, 0, 480, 270);
    context.globalAlpha = 1;
  }
}
