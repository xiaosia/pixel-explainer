import type { CyberUiBeat, PixelUiKit } from "@foundation/contracts";
import { easeInOut, easeOutBack, progress } from "./cyber-motion";
import { drawCyberText } from "./cyber-text";
import { drawUiTab, drawUiWindow } from "./cyber-ui-frame";
import { drawUiIcon } from "./cyber-ui-icons";
import { toneColor, uiStyle } from "./cyber-ui-kit";
import type { UiRect } from "./cyber-ui-layout";
import { drawBar } from "./cyber-ui-meters";
import { appear, rowValue } from "./cyber-ui-rows";

/**
 * 属性面板：items 为属性名，values 按顺序给每项的数值（0–100）；每行在它的时间滑入，条与数字一起滚动。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库。
 * @param beat - 属性面板节拍。
 * @param rect - 组件矩形。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawStatPanel(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  drawUiTab(context, kit, beat.title || "属性", rect.x + 6, rect.y);
  beat.items.slice(0, 6).forEach((item, index) => {
    const shown = appear(item.atMs, timeMs);
    if (shown <= 0) return;
    const y = rect.y + 10 + index * 17;
    context.save();
    context.globalAlpha *= shown;
    context.translate((1 - easeOutBack(shown)) * -16, 0);
    drawCyberText(context, item.text, rect.x + 8, y, uiStyle(kit, 12), "left");
    const value = rowValue(beat, index, timeMs);
    if (value) {
      drawBar(context, kit, rect.x + 54, y + 3, rect.width - 100, Math.max(0, Math.min(100, value.value)) / 100, toneColor(kit, beat.tone));
      drawCyberText(context, value.text, rect.x + rect.width - 7, y, uiStyle(kit, 12, kit.palette.light, "mono"), "right");
    }
    context.restore();
  });
}

/** 技能树节点的相对位置与父节点：最多 6 个，第 0 个是根。 */
const treeNodes = [
  { fx: 0.5, fy: 0.12, parent: -1 }, { fx: 0.25, fy: 0.48, parent: 0 }, { fx: 0.75, fy: 0.48, parent: 0 },
  { fx: 0.1, fy: 0.84, parent: 1 }, { fx: 0.4, fy: 0.84, parent: 1 }, { fx: 0.75, fy: 0.84, parent: 2 },
];

/**
 * 技能树：items 依次点亮节点，连线随之填满；未点亮的节点是灰色加锁，最新点亮的节点在底部亮出全名。
 *
 * @returns 不返回值。
 */
export function drawSkillTree(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  drawUiTab(context, kit, beat.title || "技能树", rect.x + 6, rect.y);
  const items = beat.items.slice(0, treeNodes.length);
  const at = (index: number) => ({ x: Math.round(rect.x + 24 + treeNodes[index]!.fx * (rect.width - 48)), y: Math.round(rect.y + 24 + treeNodes[index]!.fy * (rect.height - 50)) });
  items.forEach((item, index) => {
    const parent = treeNodes[index]!.parent;
    if (parent < 0) return;
    const from = at(parent);
    const to = at(index);
    const lit = progress(timeMs, item.atMs, 300);
    context.fillStyle = kit.palette.shadow;
    context.fillRect(from.x - 1, from.y, 3, to.y - from.y);
    context.fillRect(Math.min(from.x, to.x) - 1, to.y - 1, Math.abs(to.x - from.x) + 3, 3);
    context.fillStyle = kit.palette.accent;
    context.fillRect(from.x, from.y, 1, Math.round((to.y - from.y) * lit));
    if (lit > 0.5) context.fillRect(Math.min(from.x, to.x), to.y, Math.round(Math.abs(to.x - from.x) * (lit - 0.5) * 2), 1);
  });
  let latest = items[0];
  items.forEach((item, index) => {
    const spot = at(index);
    const lit = timeMs >= item.atMs;
    const pop = lit ? 1 + 0.3 * (1 - easeOutBack(progress(timeMs, item.atMs, 300))) : 1;
    if (lit && item.atMs >= (latest?.atMs ?? 0)) latest = item;
    context.save();
    context.translate(spot.x, spot.y);
    context.scale(pop, pop);
    drawUiWindow(context, kit, -17, -9, 34, 18, lit ? kit.palette.accent : kit.palette.dim);
    if (lit) drawCyberText(context, [...item.text].slice(0, 3).join(""), 0, -7, { ...uiStyle(kit, 11, kit.palette.text), outline: null }, "center");
    else drawUiIcon(context, kit, "lock", -4, -4, 1);
    context.restore();
  });
  if (latest && timeMs >= latest.atMs) drawCyberText(context, latest.text, rect.x + rect.width / 2, rect.y + rect.height - 18, uiStyle(kit, 12, kit.palette.accent), "center");
}

/**
 * 关卡地图：items 为沿途的关卡，小旗标记随时间在关卡间平滑移动，走过的路与关卡变亮。
 *
 * @returns 不返回值。
 */
export function drawLevelMap(context: CanvasRenderingContext2D, kit: PixelUiKit, beat: CyberUiBeat, rect: UiRect, timeMs: number): void {
  drawUiWindow(context, kit, rect.x, rect.y, rect.width, rect.height);
  drawUiTab(context, kit, beat.title || "地图", rect.x + 6, rect.y);
  const items = beat.items.slice(0, 6);
  const step = (rect.width - 40) / Math.max(1, items.length - 1);
  const spot = (index: number) => ({ x: rect.x + 20 + index * step, y: rect.y + (index % 2 === 0 ? 38 : 50) });
  const current = items.reduce((last, item, index) => item.atMs <= timeMs ? index : last, -1);
  items.slice(1).forEach((item, index) => {
    const from = spot(index);
    const to = spot(index + 1);
    const lit = progress(timeMs, item.atMs, 500);
    for (let dot = 0; dot < 8; dot += 1) {
      const t = (dot + 0.5) / 8;
      context.fillStyle = t <= lit ? kit.palette.accent : kit.palette.dim;
      context.fillRect(Math.round(from.x + (to.x - from.x) * t) - 1, Math.round(from.y + (to.y - from.y) * t) - 1, 2, 2);
    }
  });
  items.forEach((item, index) => {
    const here = spot(index);
    const reached = index <= current;
    context.fillStyle = kit.palette.shadow;
    context.fillRect(here.x - 6, here.y - 6, 12, 12);
    context.fillStyle = reached ? kit.palette.accent : kit.palette.inner;
    context.fillRect(here.x - 5, here.y - 5, 10, 10);
    drawCyberText(context, [...item.text].slice(0, 4).join(""), here.x, here.y + 8, uiStyle(kit, 10, reached ? kit.palette.text : kit.palette.dim), "center");
  });
  if (current < 0) return;
  const target = spot(current);
  const origin = current > 0 ? spot(current - 1) : target;
  const glide = easeInOut(progress(timeMs, items[current]!.atMs, 600));
  const x = origin.x + (target.x - origin.x) * glide;
  const y = origin.y + (target.y - origin.y) * glide - 14 - Math.abs(Math.sin(glide * Math.PI)) * 6;
  drawUiIcon(context, kit, "star", Math.round(x - 4), Math.round(y), 1);
}
