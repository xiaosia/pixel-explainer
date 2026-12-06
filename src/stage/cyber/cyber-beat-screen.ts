import type { CyberBeat, CyberTone } from "@foundation/contracts";
import { alertMaxMs, alertStepMs, chipFlyDelayMs, chipFlyMs } from "@foundation/pixel-explainer";
import { chipSlotGap, chipSlotTop, chipSlotX, drawChip } from "./cyber-hud";
import { drawScaled, easeInOut, easeOutBack, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { drawRipple, pointerSprite } from "./cyber-props";
import { cyberText, drawCyberText } from "./cyber-text";
import { drawGameWindow, drawWindowTab, gameColors } from "./cyber-game-ui";

type Beat<K extends CyberBeat["kind"]> = Extract<CyberBeat, { kind: K }>;

const toneColors: Record<CyberTone, string> = { cyan: cyberColors.cyan, orange: cyberColors.orange,
  green: cyberColors.green, red: cyberColors.red, white: cyberColors.white };
const mono = { font: "mono", size: 12, outline: cyberColors.ink } as const;

/**
 * 红色警报边框，前 alertMaxMs 内逐格闪烁。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 警报节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawAlertScreen(context: CanvasRenderingContext2D, beat: Beat<"alert">, timeMs: number): void {
  const elapsed = timeMs - beat.startMs;
  if (elapsed > alertMaxMs || Math.floor(elapsed / alertStepMs) % 2 === 1) return;
  context.fillStyle = cyberColors.red;
  context.fillRect(0, 17, 480, 4); context.fillRect(0, 266, 480, 4);
  context.fillRect(0, 17, 4, 253); context.fillRect(476, 17, 4, 253);
}

/**
 * 终端：弹出、逐字打印输出与确认问题，光标移向答案并点击，打印结果。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 终端节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawTerminalScreen(context: CanvasRenderingContext2D, beat: Beat<"terminal">, timeMs: number): void {
  const open = easeOutBack(progress(timeMs, beat.startMs, 220));
  if (open <= 0) return;
  const top = 116 - beat.lines.length * 9;
  context.save();
  context.translate(265, 150);
  context.scale(open, open);
  context.translate(-265, -150);
  drawGameWindow(context, 150, top, 230, 58 + beat.lines.length * 18);
  drawWindowTab(context, "> 系统", 160, top, cyberColors.cyan);
  drawCyberText(context, beat.title, 158, top + 4, { ...mono, color: "#4d6a8f" });
  let cursor = beat.startMs + 200;
  beat.lines.forEach((line, index) => {
    const jitter = index === 0 && timeMs < beat.startMs + 800 ? Math.round(Math.sin(timeMs / 25) * 2) : 0;
    typed(context, `> ${line.text}`, 158 + jitter, top + 22 + index * 18, timeMs - cursor, toneColors[line.tone]);
    cursor += 400;
  });
  const promptY = top + 22 + beat.lines.length * 18;
  const prompt = typed(context, `> ${beat.question} [Y/N] `, 158, promptY, timeMs - cursor, cyberColors.white);
  context.restore();
  const answerX = 158 + prompt;
  if (timeMs >= beat.clickAtMs) drawCyberText(context, beat.answer, answerX, promptY, { ...mono, color: cyberColors.cyan });
  if (timeMs >= beat.clickAtMs + 150) typed(context, `> ${beat.result.text}`, 158, promptY + 20, timeMs - beat.clickAtMs - 150, toneColors[beat.result.tone]);
  drawRipple(context, timeMs, beat.clickAtMs, answerX + 5, promptY + 6);
  if (timeMs < beat.clickAtMs - 650) return;
  const move = easeInOut(progress(timeMs, beat.clickAtMs - 650, 600));
  const press = timeMs >= beat.clickAtMs && timeMs < beat.clickAtMs + 90 ? 1 : 0;
  context.drawImage(pointerSprite(), Math.round(470 + (answerX + 4 - 470) * move), Math.round(262 + (promptY + 4 - 262) * move) + press, 10, 13);
}

/**
 * 成就横幅：标题砸入画面中央，随后芯片飞入第 slot 个芯片槽。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 成就节拍。
 * @param timeMs - 全片时间。
 * @param slot - 芯片对应的槽位序号。
 * @returns 不返回值。
 */
export function drawAchievementScreen(context: CanvasRenderingContext2D, beat: Beat<"achievement">, timeMs: number, slot: number): void {
  const pop = easeOutBack(progress(timeMs, beat.atMs, 240));
  drawGameWindow(context, 92, 96, 296, 62, gameColors.gold);
  drawWindowTab(context, "★ 成就解锁", 102, 96);
  drawScaled(context, cyberText(beat.headline, { font: "mono", size: 24, color: cyberColors.cyan, outline: cyberColors.ink, outlineWidth: 2 }),
    240, 116, 2.2 - 1.2 * pop);
  if (timeMs >= beat.atMs + 200) drawCyberText(context, beat.text, 240, 136, { font: "sans", size: 12, color: cyberColors.white, outline: cyberColors.ink }, "center");
  if (!beat.collect) return;
  const fly = easeInOut(progress(timeMs, beat.atMs + chipFlyDelayMs, chipFlyMs));
  const targetY = chipSlotTop + slot * chipSlotGap;
  if (fly < 1) drawChip(context, Math.round(100 + (chipSlotX - 100) * fly), Math.round(104 + (targetY - 104) * fly), timeMs);
}

/**
 * 逐字打印一行。
 *
 * @param context - 上下文。
 * @param text - 整行文字。
 * @param x - 左边界。
 * @param y - 顶边界。
 * @param elapsedMs - 已打印时长。
 * @param color - 颜色。
 * @returns 已打印部分宽度。
 */
function typed(context: CanvasRenderingContext2D, text: string, x: number, y: number, elapsedMs: number, color: string): number {
  const count = Math.min(text.length, Math.floor(Math.max(0, elapsedMs) / 32));
  return count ? drawCyberText(context, text.slice(0, count), x, y, { ...mono, color }) : 0;
}
