import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { drawUiWindow } from "./cyber-ui-frame";
import { drawUiIcon } from "./cyber-ui-icons";
import { formatUiNumber, uiStyle } from "./cyber-ui-kit";
import type { UiRect } from "./cyber-ui-layout";
import { counterValue } from "./cyber-ui-parts";
import { fillProfile } from "./cyber-ui-shape";
import { drawCyberText } from "./cyber-text";

/**
 * 计数器的另外两种版式：
 * 胶囊——不画窗口，深色圆头胶囊里写数字，放大的图标压在胶囊左端，标题用弱化色写在图标后；
 * 上下叠放——窗口上排写小号标题与小图标，下排写大号数字，适合需要突出数值的场景。
 * 两种版式的数字都按涨跌变色，落定后回到强调色。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 计数器节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @param variant - 版式：pill 胶囊或 stack 上下叠放。
 * @returns 不返回值。
 */
export function drawCounterStyle(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number, variant: "pill" | "stack"): void {
  const state = counterValue(beat, timeMs);
  const color = state.rolling ? (state.delta >= 0 ? kit.palette.good : kit.palette.bad) : kit.palette.accent;
  const number = `${state.prefix}${formatUiNumber(state.value, state.decimals)}${state.suffix}`;
  if (variant === "stack") {
    drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
    drawUiIcon(context, kit, beat.icon || "coin", rect.x + 7, rect.y + 6, 1);
    drawCyberText(context, beat.title, rect.x + 18, rect.y + 3, uiStyle(kit, 11, kit.palette.dim), "left");
    drawCyberText(context, number, rect.x + rect.width - 7, rect.y + 14, uiStyle(kit, 17, color, "mono"), "right");
    return;
  }
  context.fillStyle = kit.palette.shadow;
  fillProfile(context, rect.x + 10, rect.y + 2, rect.width - 10, 20, [3, 1, 1]);
  context.fillStyle = kit.palette.border;
  fillProfile(context, rect.x + 11, rect.y + 3, rect.width - 12, 18, [2, 1]);
  context.fillStyle = kit.palette.fill;
  fillProfile(context, rect.x + 12, rect.y + 4, rect.width - 14, 16, [2, 1]);
  drawUiIcon(context, kit, beat.icon || "coin", rect.x, rect.y, 3);
  if (beat.title) drawCyberText(context, beat.title, rect.x + 27, rect.y + 6, uiStyle(kit, 10, kit.palette.dim), "left");
  drawCyberText(context, number, rect.x + rect.width - 8, rect.y + 4, uiStyle(kit, 14, color, "mono"), "right");
}
