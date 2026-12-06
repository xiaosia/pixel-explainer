import type { PixelEpisodePalette } from "@foundation/contracts";
import { shade } from "./pixel-colors";
import { drawPixelText } from "./pixel-text";

/** 讲解组件共用的右侧面板区域。 */
export const panelBox = { x: 196, y: 22, width: 266, height: 196 } as const;

/** 面板标题栏高度。 */
export const panelHeaderHeight = 22;

/** 面板描边色。 */
export const panelInk = "#0b0d18";

/**
 * 按可见度裁出面板的可见区域：像 RPG 对话框一样从中线向上下展开、收起，不使用半透明。
 *
 * @param context - 舞台上下文；调用方须在绘制完后 restore。
 * @param presence - 0 到 1 的组件可见度。
 * @returns 不返回值。
 */
export function clipPanel(context: CanvasRenderingContext2D, presence: number): void {
  const fullHeight = panelBox.height + 4;
  const visible = Math.max(2, Math.round(fullHeight * presence / 2) * 2);
  const top = panelBox.y - 2 + Math.round((fullHeight - visible) / 2);
  context.save();
  context.beginPath();
  context.rect(panelBox.x - 2, top, panelBox.width + 4, visible);
  context.clip();
}

/**
 * 绘制 RPG 对话框式面板：外描边、双层边框、标题栏与标题文字。
 *
 * @param context - 舞台上下文。
 * @param palette - 单期色调。
 * @param title - 标题文本。
 * @returns 内容区左上角坐标。
 */
export function drawPanelFrame(context: CanvasRenderingContext2D, palette: PixelEpisodePalette,
  title: string): { x: number; y: number } {
  const { x, y, width, height } = panelBox;
  context.fillStyle = panelInk;
  context.fillRect(x - 2, y - 2, width + 4, height + 4);
  context.fillStyle = palette.accent;
  context.fillRect(x, y, width, height);
  context.fillStyle = palette.panel;
  context.fillRect(x + 3, y + 3, width - 6, height - 6);
  context.fillStyle = shade(palette.panel, 0.7);
  context.fillRect(x + 3, y + 3, width - 6, panelHeaderHeight);
  context.fillStyle = palette.accent;
  context.fillRect(x + 3, y + 3 + panelHeaderHeight, width - 6, 1);
  context.fillRect(x + 8, y + 10, 6, 6);
  drawPixelText(context, title, x + 20, y + 5, { size: 14, color: palette.keyword, outline: panelInk });
  return { x: x + 10, y: y + panelHeaderHeight + 12 };
}
