import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { easeOutBack } from "./cyber-motion";
import { drawCyberText } from "./cyber-text";
import { drawUiTab, drawUiWindow } from "./cyber-ui-frame";
import { uiStyle } from "./cyber-ui-kit";
import type { UiRect } from "./cyber-ui-layout";
import { drawBar } from "./cyber-ui-meters";
import { appear, rowValue } from "./cyber-ui-rows";

/**
 * 对战界面：左右两名对手，中间 VS，下面各一条血条；items 为两个名字，values 按顺序给两边的血量（0–100），血条随数值滚动，数值高的一边收尾时变绿。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 对战节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawVersus(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  const sides = [0, 1].map((index) => ({ name: beat.items[index], value: rowValue(beat, index, timeMs)?.value ?? 100 }));
  const barWidth = 98;
  sides.forEach((side, index) => {
    if (!side.name) return;
    const shown = easeOutBack(appear(side.name.atMs, timeMs));
    if (shown <= 0) return;
    const right = index === 1;
    const x = right ? rect.x + rect.width - 8 : rect.x + 8;
    const lead = sides[1 - index]!.value;
    const color = timeMs > beat.endMs - 900 && side.value > lead ? kit.palette.good : right ? kit.palette.bad : kit.palette.light;
    context.save();
    context.globalAlpha *= Math.min(1, shown);
    drawCyberText(context, side.name.text, x, rect.y + 5 + (1 - shown) * 6, uiStyle(kit, 13, color), right ? "right" : "left");
    context.restore();
    context.save();
    if (right) { context.translate(x, 0); context.scale(-1, 1); drawBar(context, kit, 0, rect.y + 28, barWidth, side.value / 100, color); }
    else drawBar(context, kit, x, rect.y + 28, barWidth, side.value / 100, color);
    context.restore();
  });
  const pulse = 1 + 0.12 * Math.sin(timeMs / 160);
  context.save();
  context.translate(rect.x + rect.width / 2, rect.y + 17);
  context.scale(pulse, pulse);
  drawCyberText(context, "VS", 0, -10, { ...uiStyle(kit, 18, kit.palette.accent, "mono"), weight: 800, outlineWidth: 2 }, "center");
  context.restore();
}

/**
 * 天平：两个托盘各挂一个名字，items 为两边的名字，values 按顺序给两边的分量；横梁按差值缓缓倾斜，重的一边落下，数字随之滚动。
 *
 * @returns 不返回值。
 */
export function drawScale(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  if (beat.title) drawUiTab(context, kit, beat.title, rect.x + 6, rect.y);
  const left = rowValue(beat, 0, timeMs);
  const right = rowValue(beat, 1, timeMs);
  const heavy = Math.max(Math.abs(left?.value ?? 0), Math.abs(right?.value ?? 0), 1);
  const angle = Math.max(-0.36, Math.min(0.36, (((right?.value ?? 0) - (left?.value ?? 0)) / heavy) * 0.36));
  const cx = rect.x + rect.width / 2;
  const pivotY = rect.y + 26;
  context.fillStyle = kit.palette.shadow;
  context.fillRect(cx - 2, pivotY, 4, rect.height - 38);
  context.fillRect(cx - 16, rect.y + rect.height - 14, 32, 4);
  context.fillStyle = kit.palette.accent;
  context.fillRect(cx - 1, pivotY, 2, rect.height - 38);
  context.save();
  context.translate(cx, pivotY);
  context.rotate(angle);
  context.fillStyle = kit.palette.shadow;
  context.fillRect(-61, -2, 122, 5);
  context.fillStyle = kit.palette.accent;
  context.fillRect(-60, -1, 120, 3);
  context.restore();
  [-1, 1].forEach((side, index) => {
    const x = cx + side * 60 * Math.cos(angle);
    const y = pivotY + side * 60 * Math.sin(angle);
    const item = beat.items[index];
    const shown = item ? easeOutBack(appear(item.atMs, timeMs)) : 1;
    context.fillStyle = kit.palette.dim;
    context.fillRect(Math.round(x - 16), Math.round(y), 1, 24);
    context.fillRect(Math.round(x + 16), Math.round(y), 1, 24);
    context.fillStyle = kit.palette.shadow;
    context.fillRect(Math.round(x - 20), Math.round(y + 24), 40, 6);
    context.fillStyle = index === 0 ? kit.palette.light : kit.palette.bad;
    context.fillRect(Math.round(x - 19), Math.round(y + 25), 38, 3);
    if (!item || shown <= 0) return;
    context.save();
    context.globalAlpha *= Math.min(1, shown);
    drawCyberText(context, item.text, x, y + 31, uiStyle(kit, 12), "center");
    const value = index === 0 ? left : right;
    if (value) drawCyberText(context, value.text, x, y + 44, uiStyle(kit, 12, kit.palette.accent, "mono"), "center");
    context.restore();
  });
}

/** 排行榜名次徽章的颜色：金、银、铜。 */
const medals = ["#ffc94d", "#c8d4e8", "#c98a4a"];

/**
 * 排行榜：items 按名次顺序给名字，values 按顺序给每行的分数；每行在它的时间滑入，choice.pick 指定的那一行在点击时被高亮标出。
 *
 * @returns 不返回值。
 */
export function drawLeaderboard(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  drawUiTab(context, kit, beat.title || "排行榜", rect.x + 6, rect.y);
  const picked = beat.choice && timeMs >= beat.choice.atMs ? beat.choice.pick : -1;
  beat.items.slice(0, 6).forEach((item, index) => {
    const shown = appear(item.atMs, timeMs);
    if (shown <= 0) return;
    const y = rect.y + 10 + index * 17;
    context.save();
    context.globalAlpha *= shown;
    context.translate((1 - easeOutBack(shown)) * 20, 0);
    if (index === picked) {
      const flash = 0.35 + 0.15 * Math.sin(timeMs / 120);
      context.fillStyle = kit.palette.accent;
      context.save(); context.globalAlpha *= flash; context.fillRect(rect.x + 5, y - 1, rect.width - 10, 16); context.restore();
    }
    context.fillStyle = kit.palette.shadow;
    context.fillRect(rect.x + 8, y + 1, 12, 12);
    context.fillStyle = medals[index] ?? kit.palette.inner;
    context.fillRect(rect.x + 9, y + 2, 10, 10);
    drawCyberText(context, String(index + 1), rect.x + 14, y + 1, { ...uiStyle(kit, 11, kit.palette.shadow, "mono"), outline: null }, "center");
    drawCyberText(context, item.text, rect.x + 26, y, uiStyle(kit, 12, index === picked ? kit.palette.accent : kit.palette.text), "left");
    const value = rowValue(beat, index, timeMs);
    if (value) drawCyberText(context, value.text, rect.x + rect.width - 8, y, uiStyle(kit, 12, kit.palette.light, "mono"), "right");
    context.restore();
  });
}
