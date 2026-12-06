import type { CyberBeat } from "@foundation/contracts";
import { easeOutCubic } from "@foundation/pixel-explainer";
import type { CardRect } from "./cyber-card-layout";
import { drawClearBanner, drawExpBar, drawFloatingReward, drawGameWindow, drawWindowTab, gameColors, gameText } from "./cyber-game-ui";
import { easeOutBack, easeOutBounce, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { drawSparks } from "./cyber-props";
import { drawCyberText, wrapText } from "./cyber-text";

type ChecklistBeat = Extract<CyberBeat, { kind: "checklist" }>;

const checkPixels = [[0, 4], [1, 5], [2, 6], [3, 5], [4, 4], [5, 3], [6, 2], [7, 1]] as const;
/** 全部完成后多久弹出完成横幅（与揭示高潮对齐）。 */
const clearDelayMs = 500;
/** 收集栏版式中宝石的颜色，按项目序号轮换。 */
const gemColors = [cyberColors.cyan, gameColors.gold, cyberColors.magenta, cyberColors.green, cyberColors.orange] as const;
const slot = { width: 66, gap: 10, top: 82, height: 52 } as const;

/**
 * 清单卡的三种版式：0 右侧主线任务面板、1 居中收集栏（宝石落入格子）、2 左侧技能解锁列表（锁头崩开）。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 清单节拍。
 * @param timeMs - 全片时间。
 * @param layout - 版式序号。
 * @returns 不返回值。
 */
export function drawChecklist(context: CanvasRenderingContext2D, beat: ChecklistBeat, timeMs: number, layout: number): void {
  if (layout === 1) drawInventory(context, beat, timeMs);
  else if (layout === 2) drawSkills(context, beat, timeMs);
  else drawQuest(context, beat, timeMs);
}

/**
 * 清单卡在屏幕上占据的矩形（含完成横幅）。
 *
 * @param beat - 清单节拍。
 * @param layout - 版式序号。
 * @returns 矩形。
 */
export function checklistRect(beat: ChecklistBeat, layout: number): CardRect {
  const count = beat.items.length;
  if (layout === 1) {
    const width = count * slot.width + (count - 1) * slot.gap + 24;
    return { x: 240 - width / 2 - 8, y: 36, width: width + 16, height: 174 };
  }
  if (layout === 2) return { x: 26, y: 32, width: 244, height: 62 + count * 28 + 20 };
  return { x: 188, y: 32, width: 256, height: 56 + count * 24 + 34 };
}

/** 全部完成的时刻。 */
function lastItemAt(beat: ChecklistBeat): number {
  return Math.max(...beat.items.map((item) => item.atMs));
}

/** 版式 0：主线任务，锁定项显示“？？？”，讲到时打勾、逐字显示并飘出 +EXP，底部经验条增长，全部完成后弹出横幅。 */
function drawQuest(context: CanvasRenderingContext2D, beat: ChecklistBeat, timeMs: number): void {
  const x = 196 + Math.round(240 * (1 - easeOutBack(progress(timeMs, beat.startMs, 260))));
  const y = 46;
  const width = 240;
  const height = 56 + beat.items.length * 24;
  drawGameWindow(context, x, y, width, height);
  drawWindowTab(context, "! 主线任务", x + 8, y);
  const done = beat.items.filter((item) => timeMs >= item.atMs).length;
  drawCyberText(context, `${done}/${beat.items.length}`, x + width - 10, y + 9, gameText.mono, "right");
  drawCyberText(context, beat.title, x + 10, y + 7, gameText.title);
  context.fillStyle = gameColors.border;
  context.fillRect(x + 8, y + 29, width - 16, 1);
  beat.items.forEach((item, index) => {
    const row = y + 36 + index * 24;
    const age = timeMs - item.atMs;
    context.fillStyle = gameColors.shadow;
    context.fillRect(x + 10, row + 3, 12, 12);
    context.fillStyle = age >= 0 ? cyberColors.green : gameColors.locked;
    context.fillRect(x + 11, row + 4, 10, 10);
    if (age < 0) {
      drawCyberText(context, "？？？", x + 30, row + 1, gameText.dim);
      return;
    }
    const size = Math.max(1, Math.round(2 * easeOutBack(progress(age, 0, 200))));
    context.fillStyle = gameColors.shadow;
    for (const [dx, dy] of checkPixels) context.fillRect(x + 12 + dx, row + 4 + dy, size, size);
    drawCyberText(context, [...item.text].slice(0, 1 + Math.floor(age / 40)).join(""), x + 30, row + 1, gameText.body);
    drawFloatingReward(context, "+EXP", x + width - 44, row + 2, age);
  });
  const ratio = beat.items.reduce((sum, item) => sum + easeOutCubic(progress(timeMs, item.atMs, 300)), 0) / Math.max(1, beat.items.length);
  drawExpBar(context, x + 10, y + height - 13, width - 20, ratio);
  if (done === beat.items.length) drawClearBanner(context, "QUEST CLEAR", "任务完成", x + width / 2, y + height + 4, width + 16, timeMs - lastItemAt(beat) - clearDelayMs);
}

/** 版式 1：收集栏，一排空格子标着“？”，讲到哪项就有宝石从上方落进格子，格子点亮、名字写在下方，集齐后横幅弹出。 */
function drawInventory(context: CanvasRenderingContext2D, beat: ChecklistBeat, timeMs: number): void {
  const count = beat.items.length;
  const inner = count * slot.width + (count - 1) * slot.gap;
  const width = inner + 24;
  const x = Math.round(240 - width / 2);
  const y = 48;
  const height = 150;
  const rise = Math.round(60 * (1 - easeOutBack(progress(timeMs, beat.startMs, 280))));
  drawGameWindow(context, x, y + rise, width, height);
  drawWindowTab(context, "◆ 收集栏", x + 8, y + rise);
  const done = beat.items.filter((item) => timeMs >= item.atMs).length;
  drawCyberText(context, beat.title, x + 12, y + rise + 8, gameText.title);
  drawCyberText(context, `${done}/${count}`, x + width - 12, y + rise + 10, gameText.mono, "right");
  const allAt = lastItemAt(beat) + clearDelayMs;
  beat.items.forEach((item, index) => {
    const left = x + 12 + index * (slot.width + slot.gap);
    const top = slot.top + rise;
    const age = timeMs - item.atMs;
    const wave = timeMs >= allAt && Math.floor((timeMs - allAt) / 90) === index;
    context.fillStyle = gameColors.shadow;
    context.fillRect(left, top, slot.width, slot.height);
    context.fillStyle = age >= 0 ? (wave ? "#fff4cf" : gameColors.inner) : gameColors.locked;
    context.fillRect(left + 1, top + 1, slot.width - 2, slot.height - 2);
    context.fillStyle = age >= 0 ? gemColors[index % gemColors.length]! : gameColors.dim;
    context.fillRect(left + 1, top + 1, slot.width - 2, 1);
    if (age < 0) {
      drawCyberText(context, "？", left + slot.width / 2, top + 16, gameText.dim, "center");
      return;
    }
    const fall = easeOutBounce(progress(age, 0, 420));
    drawGem(context, left + slot.width / 2, Math.round(top + slot.height / 2 - 70 * (1 - fall)), gemColors[index % gemColors.length]!);
    drawSparks(context, timeMs, item.atMs + 170, left + slot.width / 2, top + slot.height / 2, index * 13 + 5);
    drawFloatingReward(context, "+1", left + slot.width - 18, top + 4, age - 170);
    const reveal = [...item.text].slice(0, 1 + Math.floor(Math.max(0, age - 200) / 40)).join("");
    if (age >= 200) wrapText(reveal, 5).slice(0, 3).forEach((line, row) => {
      drawCyberText(context, line, left + slot.width / 2, top + slot.height + 4 + row * 15, { font: "sans", size: 12, color: cyberColors.white, outline: gameColors.shadow }, "center");
    });
  });
  if (done === count) drawClearBanner(context, "COMPLETE", "收集完成", 240, y + rise + height + 4, Math.max(220, width - 20), timeMs - allAt);
}

/** 一颗像素宝石：菱形、亮面与暗面。 */
function drawGem(context: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  const rows = [2, 6, 10, 14, 14, 12, 10, 8, 6, 4, 2];
  rows.forEach((width, row) => {
    context.fillStyle = gameColors.shadow;
    context.fillRect(x - width / 2 - 1, y - 11 + row * 2, width + 2, 2);
    context.fillStyle = color;
    context.fillRect(x - width / 2, y - 11 + row * 2, width, 2);
  });
  context.fillStyle = "#ffffff";
  context.fillRect(x - 4, y - 7, 2, 4);
  context.fillStyle = "rgba(5, 7, 15, 0.35)";
  context.fillRect(x + 1, y - 3, 6, 10);
}

/** 版式 2：技能列表，每一行先上锁并缠着锁链，讲到时锁头抖动崩开、行条滑入点亮并标上技能序号，全部解锁后横幅弹出。 */
function drawSkills(context: CanvasRenderingContext2D, beat: ChecklistBeat, timeMs: number): void {
  const x = 30 - Math.round(260 * (1 - easeOutBack(progress(timeMs, beat.startMs, 260))));
  const y = 46;
  const width = 236;
  const height = 48 + beat.items.length * 28;
  drawGameWindow(context, x, y, width, height, "#2f6f5a");
  drawWindowTab(context, "✦ 技能解锁", x + 8, y, cyberColors.green);
  drawCyberText(context, beat.title, x + 10, y + 7, gameText.title);
  const done = beat.items.filter((item) => timeMs >= item.atMs).length;
  beat.items.forEach((item, index) => {
    const row = y + 34 + index * 28;
    const age = timeMs - item.atMs;
    const slide = age < 0 ? 0 : Math.round(-10 * (1 - easeOutBack(progress(age, 120, 240))));
    const shakeX = age >= 0 && age < 120 ? (Math.floor(age / 30) % 2 ? 2 : -2) : 0;
    context.fillStyle = gameColors.shadow;
    context.fillRect(x + 8, row, width - 16, 24);
    context.fillStyle = age >= 120 ? (age < 220 ? "#ffffff" : "#163a37") : gameColors.locked;
    context.fillRect(x + 9 + (age >= 120 ? slide : 0), row + 1, width - 18, 22);
    if (age < 120) {
      context.fillStyle = gameColors.dim;
      for (let link = x + 34; link < x + width - 14; link += 8) context.fillRect(link, row + 11, 5, 2);
      drawLock(context, x + 16 + shakeX, row + 5, false);
      return;
    }
    drawLock(context, x + 16 + slide, row + 5 - Math.min(4, Math.floor((age - 120) / 30)), true);
    drawCyberText(context, `${index + 1}`, x + 38 + slide, row + 5, { font: "mono", size: 12, color: cyberColors.green, outline: gameColors.shadow });
    drawCyberText(context, [...item.text].slice(0, 1 + Math.floor((age - 120) / 40)).join(""), x + 52 + slide, row + 4, gameText.body);
    drawFloatingReward(context, "UNLOCK", x + width - 62, row + 4, age - 120);
  });
  context.fillStyle = gameColors.shadow;
  beat.items.forEach((item, index) => {
    const pip = x + width - 14 - (beat.items.length - 1 - index) * 9;
    context.fillStyle = timeMs >= item.atMs ? cyberColors.green : gameColors.locked;
    context.fillRect(pip, y + 11, 6, 6);
  });
  if (done === beat.items.length) drawClearBanner(context, "ALL UNLOCKED", "全部解锁", x + width / 2, y + height + 4, width + 16, timeMs - lastItemAt(beat) - clearDelayMs);
}

/** 像素挂锁：锁身与锁梁；打开时锁梁抬起、锁身变绿。 */
function drawLock(context: CanvasRenderingContext2D, x: number, y: number, open: boolean): void {
  context.fillStyle = gameColors.shadow;
  context.fillRect(x - 1, y + 5, 12, 10);
  context.fillStyle = open ? cyberColors.green : gameColors.gold;
  context.fillRect(x, y + 6, 10, 8);
  context.fillStyle = gameColors.shadow;
  context.fillRect(x + 4, y + 8, 2, 3);
  context.fillStyle = open ? cyberColors.ice : gameColors.dim;
  const lift = open ? -3 : 0;
  context.fillRect(x + 2, y + lift, 2, 6);
  context.fillRect(x + 2, y + lift, 6, 2);
  if (!open) context.fillRect(x + 6, y, 2, 6);
}
