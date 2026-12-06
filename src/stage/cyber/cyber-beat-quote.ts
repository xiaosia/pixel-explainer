import type { CyberBeat } from "@foundation/contracts";
import { easeOutCubic } from "@foundation/pixel-explainer";
import type { CardRect } from "./cyber-card-layout";
import { drawGameWindow, drawWindowTab, gameColors } from "./cyber-game-ui";
import { drawScaled, easeOutBack, progress } from "./cyber-motion";
import { cyberColors, hash } from "./cyber-palette";
import { cyberText, drawCyberText, wrapText, type CyberTextStyle } from "./cyber-text";

type QuoteBeat = Extract<CyberBeat, { kind: "quote" }>;

/** 逐字出现的节奏：展开 200ms 后每 55ms 一个字，与揭示高潮和打字音效对齐。 */
const typeDelayMs = 200;
const typeStepMs = 55;
const paper = { fill: "#e8d3a1", shade: "#c9a96b", ink: "#3a2414", rod: "#6b3f1f", seal: "#c8332b" } as const;

/** 各版式每行字数。 */
const perLine = [20, 14, 18, 16] as const;

/**
 * 金句卡的四种版式：0 RPG 对话框、1 电影字幕式大字（上下黑边、逐字落下、下划线扫过）、
 * 2 卷轴（从中间展开、墨字、盖红印）、3 霓虹招牌（字逐个闪亮、灯管边框、偶尔接触不良）。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 金句节拍。
 * @param timeMs - 全片时间。
 * @param layout - 版式序号。
 * @returns 不返回值。
 */
export function drawQuote(context: CanvasRenderingContext2D, beat: QuoteBeat, timeMs: number, layout: number): void {
  if (layout === 1) drawHeadline(context, beat, timeMs);
  else if (layout === 2) drawScroll(context, beat, timeMs);
  else if (layout === 3) drawNeon(context, beat, timeMs);
  else drawDialog(context, beat, timeMs);
}

/**
 * 金句卡在屏幕上占据的矩形。
 *
 * @param beat - 金句节拍。
 * @param layout - 版式序号。
 * @returns 矩形。
 */
export function quoteRect(beat: QuoteBeat, layout: number): CardRect {
  const lines = wrapText(beat.text, perLine[layout] ?? 20).length;
  if (layout === 1) return { x: 40, y: headlineTop(lines) - 8, width: 400, height: lines * 30 + 34 };
  if (layout === 2) return { x: 46, y: 46, width: 388, height: 62 + lines * 22 };
  if (layout === 3) return { x: 50, y: 52, width: 380, height: 40 + lines * 26 };
  return { x: 38, y: 30, width: 404, height: 50 + lines * 22 };
}

/** 版式 0：RPG 对话框，名牌显示出处，逐字打出，打完后右下角 ▼ 闪烁。 */
function drawDialog(context: CanvasRenderingContext2D, beat: QuoteBeat, timeMs: number): void {
  const lines = wrapText(beat.text, perLine[0]);
  const height = 34 + lines.length * 22;
  const open = easeOutCubic(progress(timeMs, beat.startMs, 200));
  drawGameWindow(context, 40, 44, 400, Math.max(8, Math.round(height * open)));
  if (open < 1) return;
  drawWindowTab(context, beat.source || "旁白", 50, 44, cyberColors.cyan);
  const done = forEachTyped(lines, beat, timeMs, (line, visible, index) => {
    drawCyberText(context, visible, 56, 58 + index * 22, { font: "sans", size: 16, color: cyberColors.white, outline: gameColors.shadow });
  });
  if (done && Math.floor(timeMs / 300) % 2 === 0) {
    context.fillStyle = gameColors.gold;
    for (let row = 0; row < 4; row += 1) context.fillRect(420 + row, 44 + height - 14 + row, 8 - row * 2, 1);
  }
}

/** 电影字幕式大字的首行顶边。 */
function headlineTop(lines: number): number {
  return Math.round(118 - lines * 15);
}

/** 版式 1：上下黑边推入，大字逐个从上方落下并由白转金，每行打完后金色下划线扫过，出处最后浮现。 */
function drawHeadline(context: CanvasRenderingContext2D, beat: QuoteBeat, timeMs: number): void {
  const age = timeMs - beat.startMs;
  const bars = Math.round(30 * easeOutCubic(progress(age, 0, 260)) * (1 - progress(timeMs, beat.endMs - 220, 220)));
  context.fillStyle = gameColors.shadow;
  context.fillRect(0, 17, 480, bars);
  context.fillRect(0, 270 - bars, 480, bars);
  const lines = wrapText(beat.text, perLine[1]);
  const top = headlineTop(lines.length);
  let index = 0;
  lines.forEach((line, row) => {
    const characters = [...line];
    const sprites = characters.map((character) => cyberText(character, { font: "sans", size: 20, weight: 700, color: cyberColors.white, outline: gameColors.shadow, outlineWidth: 2 }));
    const width = sprites.reduce((sum, sprite) => sum + sprite.width - 3, 0);
    let x = 240 - width / 2;
    const y = top + row * 30;
    characters.forEach((character, column) => {
      const charAge = age - typeDelayMs - index * typeStepMs;
      index += 1;
      if (charAge >= 0) {
        const fall = easeOutBack(progress(charAge, 0, 160));
        const color = charAge < 90 ? cyberColors.white : row === lines.length - 1 ? gameColors.gold : cyberColors.white;
        const sprite = color === cyberColors.white ? sprites[column]! : cyberText(character, { font: "sans", size: 20, weight: 700, color, outline: gameColors.shadow, outlineWidth: 2 });
        context.drawImage(sprite, Math.round(x), Math.round(y - 10 * (1 - fall)));
      }
      x += sprites[column]!.width - 3;
    });
    const lineDone = age - typeDelayMs - (index - 1) * typeStepMs;
    const sweep = easeOutCubic(progress(lineDone, 120, 220));
    if (sweep > 0) {
      context.fillStyle = row === lines.length - 1 ? gameColors.gold : cyberColors.cyan;
      context.fillRect(Math.round(240 - width / 2), y + 27, Math.round(width * sweep), 2);
    }
  });
  const doneAt = typeDelayMs + index * typeStepMs + 300;
  if (beat.source && age > doneAt) {
    context.globalAlpha = Math.ceil(progress(age, doneAt, 240) * 4) / 4;
    drawCyberText(context, `—— ${beat.source}`, 430, top + lines.length * 30 + 4, { font: "sans", size: 12, color: cyberColors.ice, outline: gameColors.shadow }, "right");
    context.globalAlpha = 1;
  }
}

/** 版式 2：卷轴从中间向两侧展开，墨字逐字写出，写完后红色印章砸在右下角。 */
function drawScroll(context: CanvasRenderingContext2D, beat: QuoteBeat, timeMs: number): void {
  const lines = wrapText(beat.text, perLine[2]);
  const height = 46 + lines.length * 22;
  const top = 56;
  const open = easeOutCubic(progress(timeMs, beat.startMs, 260));
  const half = Math.max(6, Math.round(180 * open));
  context.fillStyle = gameColors.shadow;
  context.fillRect(240 - half - 1, top - 1, half * 2 + 2, height + 4);
  context.fillStyle = paper.fill;
  context.fillRect(240 - half, top, half * 2, height);
  context.fillStyle = paper.shade;
  context.fillRect(240 - half, top, half * 2, 2);
  context.fillRect(240 - half, top + height - 3, half * 2, 3);
  for (let fiber = 0; fiber < half * 2; fiber += 7) {
    if (hash(fiber, 5) > 0.7) context.fillRect(240 - half + fiber, top + 4 + Math.floor(hash(fiber, 9) * (height - 8)), 2, 1);
  }
  for (const x of [240 - half - 5, 240 + half - 1]) {
    context.fillStyle = paper.rod;
    context.fillRect(x, top - 5, 6, height + 10);
    context.fillStyle = gameColors.gold;
    context.fillRect(x, top - 7, 6, 3);
    context.fillRect(x, top + height + 4, 6, 3);
  }
  if (open < 1) return;
  const ink: CyberTextStyle = { font: "sans", size: 15, color: paper.ink, outline: null };
  const done = forEachTyped(lines, beat, timeMs, (line, visible, index) => {
    drawCyberText(context, visible, 74, top + 14 + index * 22, ink);
  });
  const doneAt = beat.startMs + typeDelayMs + [...beat.text].length * typeStepMs;
  if (beat.source && done) drawCyberText(context, `—— ${beat.source}`, 74, top + height - 20, { ...ink, size: 12, color: paper.rod });
  if (!done) return;
  const slam = easeOutBack(progress(timeMs, doneAt, 200));
  const seal = cyberText([...(beat.source.replace(/[《》「」]/gu, "") || "金句")].slice(0, 2).join(""), { font: "sans", size: 12, weight: 700, color: paper.fill, outline: null });
  const sealSize = 26;
  context.save();
  context.translate(392, top + height - 18);
  context.rotate(-0.12);
  context.scale(2.2 - 1.2 * slam, 2.2 - 1.2 * slam);
  context.globalAlpha = Math.min(1, slam * 2);
  context.fillStyle = paper.seal;
  context.fillRect(-sealSize / 2, -sealSize / 2, sealSize, sealSize);
  context.fillStyle = paper.fill;
  context.fillRect(-sealSize / 2 + 2, -sealSize / 2 + 2, sealSize - 4, 1);
  context.fillRect(-sealSize / 2 + 2, sealSize / 2 - 3, sealSize - 4, 1);
  context.drawImage(seal, -seal.width / 2, -seal.height / 2);
  context.restore();
  context.globalAlpha = 1;
}

/** 版式 3：霓虹招牌，灯管边框亮起，字逐个闪烁点亮并带辉光，整块招牌偶尔接触不良闪一下。 */
function drawNeon(context: CanvasRenderingContext2D, beat: QuoteBeat, timeMs: number): void {
  const lines = wrapText(beat.text, perLine[3]);
  const age = timeMs - beat.startMs;
  const height = 30 + lines.length * 26;
  const rect = { x: 56, y: 58, width: 368, height };
  const buzz = hash(Math.floor(timeMs / 90), 41) < 0.05 ? 0.55 : 1;
  context.fillStyle = "rgba(5, 7, 15, 0.82)";
  context.fillRect(rect.x, rect.y, rect.width, rect.height);
  const tube = Math.min(1, age / 240);
  context.globalAlpha = buzz;
  neonFrame(context, rect, tube);
  if (beat.source) {
    drawScaled(context, cyberText(beat.source, { font: "sans", size: 12, color: cyberColors.pink, outline: gameColors.shadow }), rect.x + 60, rect.y, Math.min(1, age / 200));
  }
  let index = 0;
  lines.forEach((line, row) => {
    const characters = [...line];
    const style: CyberTextStyle = { font: "sans", size: 18, color: cyberColors.ice, outline: null };
    const sprites = characters.map((character) => cyberText(character, style));
    const width = sprites.reduce((sum, sprite) => sum + sprite.width - 1, 0);
    let x = 240 - width / 2;
    const y = rect.y + 16 + row * 26;
    sprites.forEach((sprite) => {
      const charAge = age - typeDelayMs - index * typeStepMs;
      const seed = index;
      index += 1;
      const lit = charAge >= 0 && (charAge > 160 || hash(seed, Math.floor(charAge / 40)) > 0.4);
      if (lit) {
        context.save();
        context.globalCompositeOperation = "lighter";
        context.globalAlpha = 0.35 * buzz;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) context.drawImage(sprite, Math.round(x + dx), y + dy);
        context.restore();
        context.globalAlpha = buzz;
        context.drawImage(sprite, Math.round(x), y);
      } else if (charAge < 0) {
        context.globalAlpha = 0.18 * buzz;
        context.drawImage(sprite, Math.round(x), y);
        context.globalAlpha = buzz;
      }
      x += sprite.width - 1;
    });
  });
  context.globalAlpha = 1;
}

/** 霓虹灯管边框：洋红外框与青色内框，按进度从左上角顺时针点亮。 */
function neonFrame(context: CanvasRenderingContext2D, rect: CardRect, lit: number): void {
  const perimeter = (rect.width + rect.height) * 2;
  const reach = perimeter * lit;
  const segments: [number, number, number, number][] = [
    [rect.x, rect.y, rect.width, 0], [rect.x + rect.width, rect.y, 0, rect.height],
    [rect.x + rect.width, rect.y + rect.height, -rect.width, 0], [rect.x, rect.y + rect.height, 0, -rect.height]];
  let used = 0;
  for (const [x, y, dx, dy] of segments) {
    const length = Math.abs(dx) + Math.abs(dy);
    const part = Math.max(0, Math.min(1, (reach - used) / length));
    used += length;
    if (part <= 0) continue;
    const endX = x + dx * part;
    const endY = y + dy * part;
    const left = Math.min(x, endX);
    const top = Math.min(y, endY);
    context.fillStyle = "rgba(255, 63, 180, 0.35)";
    context.fillRect(Math.round(left) - 2, Math.round(top) - 2, Math.round(Math.abs(endX - x)) + 4, Math.round(Math.abs(endY - y)) + 4);
    context.fillStyle = cyberColors.magenta;
    context.fillRect(Math.round(left) - 1, Math.round(top) - 1, Math.round(Math.abs(endX - x)) + 2, Math.round(Math.abs(endY - y)) + 2);
    context.fillStyle = cyberColors.pink;
    context.fillRect(Math.round(left), Math.round(top), Math.max(1, Math.round(Math.abs(endX - x))), Math.max(1, Math.round(Math.abs(endY - y))));
  }
}

/**
 * 按统一节奏逐字显示多行文字。
 *
 * @param lines - 各行文字。
 * @param beat - 金句节拍。
 * @param timeMs - 全片时间。
 * @param draw - 绘制一行已出现部分的回调。
 * @returns 全部打完时返回 true。
 */
function forEachTyped(lines: readonly string[], beat: QuoteBeat, timeMs: number, draw: (line: string, visible: string, index: number) => void): boolean {
  let shown = Math.floor(Math.max(0, timeMs - beat.startMs - typeDelayMs) / typeStepMs);
  lines.forEach((line, index) => {
    const characters = [...line];
    const visible = characters.slice(0, Math.max(0, shown)).join("");
    shown -= characters.length;
    if (visible) draw(line, visible, index);
  });
  return shown >= 0;
}
