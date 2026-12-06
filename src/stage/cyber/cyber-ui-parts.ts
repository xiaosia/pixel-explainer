import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { drawUiTab, drawUiWindow } from "./cyber-ui-frame";
import { drawUiIcon } from "./cyber-ui-icons";
import { formatUiNumber, toneColor, uiStyle, uiVariant } from "./cyber-ui-kit";
import { drawCounterStyle } from "./cyber-ui-counter-styles";
import type { UiRect } from "./cyber-ui-layout";
import { easeOutBack, progress } from "./cyber-motion";
import { cyberText, drawCyberText } from "./cyber-text";

/** 计数器数字滚动时长（毫秒）。 */
const rollMs = 800;

/**
 * 计数器某一时刻显示的数值：最近一次变化从上一个数值（没有则用起始数字或 0）滚动到目标。
 * 数值在组件隐藏期间不丢：每次变化都从上一次的目标接着滚。
 *
 * @param beat - 计数器节拍。
 * @param timeMs - 全片时间。
 * @returns 当前数值、小数位、前后缀，以及是否正在滚动和涨跌方向。
 */
export function counterValue(beat: CyberUiBeat, timeMs: number): { value: number; decimals: number; prefix: string; suffix: string; delta: number; rolling: boolean } {
  const index = beat.values.reduce((last, item, at) => item.atMs <= timeMs ? at : last, -1);
  const current = beat.values[Math.max(0, index)]!;
  const from = current.from ?? beat.values[index - 1]?.to ?? 0;
  if (index < 0) return { value: from, decimals: current.decimals, prefix: current.prefix, suffix: current.suffix, delta: 0, rolling: false };
  const t = progress(timeMs, current.atMs, rollMs);
  return { value: from + (current.to - from) * Math.min(1.08, easeOutBack(t)), decimals: current.decimals, prefix: current.prefix, suffix: current.suffix,
    delta: current.to - from, rolling: t < 1 };
}

/**
 * 资源计数：左边图标，右边数字滚动；涨时数字变正面色，跌时变负面色，落定后回到强调色。
 * 界面库选了胶囊或上下叠放版式时交给对应画法。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 计数器节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawCounter(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const variant = uiVariant(kit, "counter");
  if (variant !== "window") { drawCounterStyle(context, kit, beat, rect, timeMs, variant); return; }
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  if (beat.title) drawUiTab(context, kit, beat.title, rect.x + 6, rect.y);
  drawUiIcon(context, kit, beat.icon || "coin", rect.x + 6, rect.y + 4, 2);
  const state = counterValue(beat, timeMs);
  const color = state.rolling ? (state.delta >= 0 ? kit.palette.good : kit.palette.bad) : kit.palette.accent;
  drawCyberText(context, `${state.prefix}${formatUiNumber(state.value, state.decimals)}${state.suffix}`, rect.x + rect.width - 8, rect.y + 4,
    uiStyle(kit, 14, color, "mono"), "right");
}

/**
 * 飘字：从锚点中心向上飘 18 像素并随退场淡出，适合 +100、-20%、MISS。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 飘字节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawFloatText(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  const rise = 18 * (1 - (1 - progress(timeMs - beat.startMs, 0, 900)) ** 3);
  drawCyberText(context, beat.text, rect.x + rect.width / 2, rect.y - rise, { ...uiStyle(kit, 16, toneColor(kit, beat.tone)), weight: 800, outline: kit.palette.shadow, outlineWidth: 2 }, "center");
}

/**
 * 获得提示：一行小窗，图标加“标题”，新概念或新道具登场时用。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 获得提示节拍。
 * @param rect - 组件矩形。
 * @returns 不返回值。
 */
export function drawItemGet(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, toneColor(kit, beat.tone));
  drawUiTab(context, kit, "获得", rect.x + 6, rect.y, kit.palette.good);
  drawUiIcon(context, kit, beat.icon || "bag", rect.x + 7, rect.y + 6, 2);
  drawCyberText(context, beat.title, rect.x + 30, rect.y + 6, uiStyle(kit, 14), "left");
}

/**
 * 成就解锁小条：奖杯图标加标题，金色边框，出现时有一道光扫过。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 成就节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawUnlock(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height, kit.palette.accent);
  drawUiTab(context, kit, beat.text || "成就解锁", rect.x + 6, rect.y);
  drawUiIcon(context, kit, beat.icon || "trophy", rect.x + 8, rect.y + 6, 2);
  const label = cyberText(beat.title, uiStyle(kit, 14));
  context.drawImage(label, rect.x + 32, rect.y + 6, Math.min(label.width, rect.width - 40), label.height);
  const sweep = progress(timeMs - beat.startMs, 120, 600);
  if (sweep <= 0 || sweep >= 1) return;
  context.save();
  context.globalAlpha *= 0.35 * Math.sin(Math.PI * sweep);
  context.fillStyle = kit.palette.light;
  context.fillRect(rect.x + 4 + sweep * (rect.width - 12), rect.y + 3, 3, rect.height - 6);
  context.restore();
}
