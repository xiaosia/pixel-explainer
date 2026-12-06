import type { CyberBeat } from "@foundation/contracts";
import { easeOutCubic } from "@foundation/pixel-explainer";
import { drawScaled, easeOutBack, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { drawGameWindow, drawWindowTab, gameColors, gameText } from "./cyber-game-ui";
import { coinSprite, drawSparks } from "./cyber-props";
import { cyberText, drawCyberText } from "./cyber-text";
import type { CardRect } from "./cyber-card-layout";

type Beat<K extends CyberBeat["kind"]> = Extract<CyberBeat, { kind: K }>;

/**
 * 关卡标题卡：全屏压暗，横幅从中线展开，标题砸入，退场时收起。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 标题卡节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawTitleCard(context: CanvasRenderingContext2D, beat: Beat<"title-card">, timeMs: number): void {
  const open = Math.min(easeOutCubic(progress(timeMs, beat.atMs, 200)), 1 - progress(timeMs, beat.endMs - 200, 200));
  context.globalAlpha = 0.55 * open;
  context.fillStyle = cyberColors.ink;
  context.fillRect(0, 17, 480, 253);
  context.globalAlpha = 1;
  const half = Math.round(38 * open);
  context.fillStyle = cyberColors.ink;
  context.fillRect(0, 135 - half, 480, half * 2);
  context.fillStyle = cyberColors.cyan;
  context.fillRect(0, 135 - half, 480, 1);
  context.fillRect(0, 135 + half - 1, 480, 1);
  if (open < 0.6) return;
  const pop = easeOutBack(progress(timeMs, beat.atMs + 120, 240));
  drawCyberText(context, beat.kicker, 240, 106, { font: "sans", size: 16, color: cyberColors.cyan, outline: cyberColors.ink }, "center");
  drawScaled(context, cyberText(beat.title, { font: "sans", size: 18, color: cyberColors.white, outline: cyberColors.ink, outlineWidth: 2 }),
    240, 142, 2.6 - 1.2 * pop);
}

/**
 * 大数字卡的两种版式：0 获得道具弹窗（数字滚动、落定回弹）、1 老虎机（拉杆落下，各位数字转轮从左到右依次停下）。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 大数字节拍。
 * @param timeMs - 全片时间。
 * @param layout - 版式序号。
 * @returns 不返回值。
 */
export function drawBigNumber(context: CanvasRenderingContext2D, beat: Beat<"big-number">, timeMs: number, layout: number): void {
  if (layout === 1) drawSlotMachine(context, beat, timeMs);
  else drawLoot(context, beat, timeMs);
}

/**
 * 大数字卡在屏幕上占据的矩形。
 *
 * @param layout - 版式序号。
 * @returns 矩形。
 */
export function bigNumberRect(layout: number): CardRect {
  return layout === 1 ? { x: 80, y: 62, width: 330, height: 124 } : { x: 88, y: 68, width: 304, height: 110 };
}

/**
 * 按节拍格式化数值。
 *
 * @param beat - 大数字节拍。
 * @param value - 数值。
 * @returns 带前后缀的文字。
 */
function formatNumber(beat: Beat<"big-number">, value: number): string {
  return `${beat.prefix}${value.toLocaleString("zh-CN", { minimumFractionDigits: beat.decimals, maximumFractionDigits: beat.decimals })}${beat.suffix}`;
}

/** 版式 0：获得道具弹窗，金币图标旁数字滚动，落定时回弹并爆出火花，标签写在下方。 */
function drawLoot(context: CanvasRenderingContext2D, beat: Beat<"big-number">, timeMs: number): void {
  const pop = easeOutBack(progress(timeMs, beat.startMs, 220));
  const width = Math.round(300 * pop);
  if (width < 12) return;
  drawGameWindow(context, 240 - Math.round(width / 2), 82, width, 92);
  if (pop < 1) return;
  drawWindowTab(context, "◆ 获得", 100, 82);
  const roll = easeOutCubic(progress(timeMs, beat.startMs, beat.countMs));
  const value = beat.from + (beat.to - beat.from) * roll;
  const text = formatNumber(beat, value);
  const landedAt = beat.startMs + beat.countMs;
  const landed = timeMs >= landedAt;
  const scale = landed ? 1.6 - 0.3 * easeOutBack(progress(timeMs, landedAt, 200)) : 1.3;
  const number = cyberText(text, { font: "mono", size: 24, color: landed ? gameColors.gold : cyberColors.ice, outline: gameColors.shadow, outlineWidth: 2 });
  const coin = coinSprite();
  const total = coin.width * 2 + 8 + number.width * scale;
  const left = 240 - total / 2;
  context.drawImage(coin, Math.round(left), 104 - coin.height + 6, coin.width * 2, coin.height * 2);
  drawScaled(context, number, left + coin.width * 2 + 8 + number.width * scale / 2, 114, scale);
  if (landed) drawSparks(context, timeMs, landedAt, 240, 114, 7);
  if (beat.label) drawCyberText(context, beat.label, 240, 146, gameText.body, "center");
}

/** 版式 1：老虎机，右侧拉杆落下，每位数字是一个转轮，从左到右依次停在最终值，停下时闪金光；全部停下后爆出火花。 */
function drawSlotMachine(context: CanvasRenderingContext2D, beat: Beat<"big-number">, timeMs: number): void {
  const age = timeMs - beat.startMs;
  const pop = easeOutBack(progress(age, 0, 240));
  if (pop < 0.1) return;
  const x = 86;
  const y = 74;
  const width = 300;
  const height = 104;
  context.save();
  context.translate(240, y + height / 2);
  context.scale(1, pop);
  context.translate(-240, -(y + height / 2));
  drawGameWindow(context, x, y, width, height, "#8a5a1f");
  context.restore();
  if (pop < 1) return;
  drawWindowTab(context, "◆ 结算", x + 8, y, gameColors.gold);
  const pull = age < 360 ? Math.sin(Math.PI * age / 360) : 0;
  context.fillStyle = gameColors.shadow;
  context.fillRect(x + width + 2, y + 24, 6, 50);
  context.fillStyle = gameColors.border;
  context.fillRect(x + width + 3, y + 26 + Math.round(pull * 30), 4, 24 - Math.round(pull * 10));
  context.fillStyle = cyberColors.red;
  context.fillRect(x + width + 1, y + 18 + Math.round(pull * 30), 8, 8);
  const text = formatNumber(beat, beat.to);
  const characters = [...text];
  const digits = characters.filter((character) => /\d/u.test(character)).length;
  const cell = Math.min(20, Math.floor(260 / Math.max(1, characters.length)));
  const left = Math.round(240 - cell * characters.length / 2);
  const reelTop = y + 18;
  const reelHeight = 34;
  const style = { font: "mono", size: Math.min(22, cell + 2), color: gameColors.gold, outline: gameColors.shadow, outlineWidth: 2 } as const;
  let digitIndex = 0;
  characters.forEach((character, index) => {
    const cx = left + index * cell + cell / 2;
    if (!/\d/u.test(character)) {
      drawCyberText(context, character, cx, reelTop + 7, style, "center");
      return;
    }
    const stopAt = beat.startMs + beat.countMs * (0.3 + 0.7 * (digitIndex + 1) / Math.max(1, digits));
    digitIndex += 1;
    context.fillStyle = gameColors.shadow;
    context.fillRect(cx - cell / 2 + 1, reelTop, cell - 2, reelHeight);
    const stopped = timeMs >= stopAt;
    context.fillStyle = stopped && timeMs < stopAt + 120 ? "#fff4cf" : "#1d1a10";
    context.fillRect(cx - cell / 2 + 2, reelTop + 1, cell - 4, reelHeight - 2);
    context.save();
    context.beginPath();
    context.rect(cx - cell / 2 + 2, reelTop + 1, cell - 4, reelHeight - 2);
    context.clip();
    if (stopped) {
      const bounce = Math.round(-4 * (1 - easeOutBack(progress(timeMs, stopAt, 160))));
      drawCyberText(context, character, cx, reelTop + 7 + bounce, style, "center");
    } else {
      const spin = (timeMs - beat.startMs) / 30 + index * 3.7;
      const shift = Math.round((spin % 1) * 28);
      const face = Math.floor(spin) % 10;
      const blur = { ...style, color: cyberColors.white };
      drawCyberText(context, String(face), cx, reelTop + 7 - 28 + shift, blur, "center");
      drawCyberText(context, String((face + 1) % 10), cx, reelTop + 7 + shift, blur, "center");
    }
    context.restore();
    context.fillStyle = "rgba(5, 7, 15, 0.45)";
    context.fillRect(cx - cell / 2 + 2, reelTop + 1, cell - 4, 4);
    context.fillRect(cx - cell / 2 + 2, reelTop + reelHeight - 5, cell - 4, 4);
  });
  const landedAt = beat.startMs + beat.countMs;
  if (timeMs >= landedAt) {
    const blink = Math.floor((timeMs - landedAt) / 120) % 2 === 0;
    context.fillStyle = blink ? gameColors.gold : cyberColors.orange;
    for (let bulb = x + 10; bulb < x + width - 8; bulb += 14) { context.fillRect(bulb, y + height - 9, 3, 3); }
    drawSparks(context, timeMs, landedAt, 240, reelTop + reelHeight / 2, 23);
  }
  if (beat.label) drawCyberText(context, beat.label, 240, reelTop + reelHeight + 10, gameText.body, "center");
}
