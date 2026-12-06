import type { CyberBeat, CyberCompareSide } from "@foundation/contracts";
import { easeOutCubic } from "@foundation/pixel-explainer";
import { drawFloatingReward, drawGameWindow, drawWindowTab, gameColors, gameText } from "./cyber-game-ui";
import { drawScaled, easeInOut, easeOutBack, easeOutBounce, progress } from "./cyber-motion";
import { cyberColors, hash } from "./cyber-palette";
import { drawSparks } from "./cyber-props";
import { cyberText, drawCyberText, wrapText } from "./cyber-text";
import type { CardRect } from "./cyber-card-layout";

type CompareBeat = Extract<CyberBeat, { kind: "compare" }>;
type Judge = { judged: boolean; leftWins: boolean | null; age: number };

const vsStyle = { font: "mono", size: 16, color: cyberColors.magenta, outline: gameColors.shadow, outlineWidth: 2 } as const;
const small = { font: "sans", size: 12, color: cyberColors.white, outline: gameColors.shadow } as const;

/**
 * 对比卡的四种版式：0 路线抉择（两个选项窗口 + 光标犹豫）、1 格斗对决（血条互殴、K.O.）、
 * 2 天平称重（左右摇摆后倒向胜者）、3 能量拔河（交锋点来回推挤后冲向败方）。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 对比节拍。
 * @param timeMs - 全片时间。
 * @param layout - 版式序号。
 * @returns 不返回值。
 */
export function drawCompare(context: CanvasRenderingContext2D, beat: CompareBeat, timeMs: number, layout: number): void {
  const judged = beat.verdict !== null && beat.verdictAtMs !== null && timeMs >= beat.verdictAtMs;
  const judge: Judge = { judged, leftWins: judged ? beat.verdict === "left" : null, age: judged ? timeMs - beat.verdictAtMs! : -1 };
  if (layout === 1) drawFighter(context, beat, timeMs, judge);
  else if (layout === 2) drawBalance(context, beat, timeMs, judge);
  else if (layout === 3) drawTug(context, beat, timeMs, judge);
  else drawRoute(context, beat, timeMs, judge);
}

/**
 * 对比卡在屏幕上占据的矩形，与各版式的绘制布局一致。
 *
 * @param beat - 对比节拍。
 * @param layout - 版式序号。
 * @returns 矩形。
 */
export function compareRect(beat: CompareBeat, layout: number): CardRect {
  const lines = sideLines(beat, 10);
  if (layout === 1) return { x: 24, y: 26, width: 432, height: 52 + 34 + lines * 18 };
  if (layout === 2) return { x: 46, y: 50, width: 388, height: 160 };
  if (layout === 3) return { x: 32, y: 54, width: 416, height: 34 + lines * 18 + 40 };
  return { x: 38, y: 58, width: 404, height: 50 + lines * 18 };
}

/**
 * 两侧说明折行后较多的行数。
 *
 * @param beat - 对比节拍。
 * @param perLine - 每行字数。
 * @returns 行数，至少 1。
 */
function sideLines(beat: CompareBeat, perLine: number): number {
  return Math.max(1, wrapText(beat.left.text, perLine).length, wrapText(beat.right.text, perLine).length);
}

/** 版式 0：两个选项窗口从左右滑入，光标在两项间犹豫；判定后胜出项金边、落败项打红叉。 */
function drawRoute(context: CanvasRenderingContext2D, beat: CompareBeat, timeMs: number, judge: Judge): void {
  const enter = easeOutBack(progress(timeMs, beat.startMs, 260));
  const height = 38 + sideLines(beat, 10) * 18;
  const y = 70;
  const left = 40 - Math.round(260 * (1 - enter));
  const right = 254 + Math.round(260 * (1 - enter));
  routeOption(context, beat.left, left, y, height, judge.judged ? judge.leftWins : null);
  routeOption(context, beat.right, right, y, height, judge.judged ? !judge.leftWins : null);
  if (enter < 1) return;
  drawWindowTab(context, "? 抉择", 40, y);
  drawCyberText(context, "VS", 240, y + height / 2 - 9, vsStyle, "center");
  const onLeft = judge.judged ? judge.leftWins! : Math.floor((timeMs - beat.startMs) / 450) % 2 === 0;
  drawCursor(context, (onLeft ? left : right) + 84, y - 14 + Math.floor(timeMs / 180) % 2 * 2);
  if (judge.judged) drawFloatingReward(context, "GOOD!", (judge.leftWins ? left : right) + 140, y + 14, judge.age);
}

/** 路线抉择的一个选项窗口。 */
function routeOption(context: CanvasRenderingContext2D, side: CyberCompareSide, x: number, y: number, height: number, winner: boolean | null): void {
  drawGameWindow(context, x, y, 186, height, winner ? gameColors.gold : winner === false ? "#4a2030" : gameColors.border);
  const titleColor = winner ? gameColors.gold : winner === false ? gameColors.dim : cyberColors.cyan;
  drawCyberText(context, side.title, x + 93, y + 8, { font: "sans", size: 15, color: titleColor, outline: gameColors.shadow }, "center");
  wrapText(side.text, 10).forEach((line, index) => {
    drawCyberText(context, line, x + 93, y + 32 + index * 18, winner === false ? gameText.dim : gameText.body, "center");
  });
  if (winner === false) drawCross(context, x + 93, y + height / 2 + 4, Math.min(30, height / 2 - 6));
}

/** 版式 1：格斗游戏式对决，双方血条轮流掉血，判定后败方血条清空、K.O. 砸下。 */
function drawFighter(context: CanvasRenderingContext2D, beat: CompareBeat, timeMs: number, judge: Judge): void {
  const age = timeMs - beat.startMs;
  const lines = sideLines(beat, 10);
  const panelY = 78;
  const panelHeight = 30 + lines * 18;
  const enter = easeOutBack(progress(age, 0, 300));
  const hp = (side: 0 | 1, at: number) => fighterHealth(beat, side, at);
  for (const side of [0, 1] as const) {
    const barX = side === 0 ? 28 : 256;
    drawHealthBar(context, barX, 36, 196, hp(side, timeMs), hp(side, timeMs - 350), side === 0);
    const title = side === 0 ? beat.left.title : beat.right.title;
    drawCyberText(context, title, side === 0 ? 30 : 450, 46, { font: "sans", size: 14, color: side === 0 ? cyberColors.cyan : cyberColors.pink, outline: gameColors.shadow },
      side === 0 ? "left" : "right");
    const hitAge = lastHitAge(beat, side, timeMs);
    const recoil = hitAge < 160 ? (Math.floor(hitAge / 40) % 2 ? 2 : -2) : 0;
    const x = (side === 0 ? 28 - 260 * (1 - enter) : 256 + 260 * (1 - enter)) + recoil;
    const won = judge.judged ? (side === 0) === judge.leftWins : null;
    drawGameWindow(context, Math.round(x), panelY, 196, panelHeight, won ? gameColors.gold : won === false ? "#4a2030" : side === 0 ? "#1f6f8a" : "#8a2a6a");
    wrapText(side === 0 ? beat.left.text : beat.right.text, 10).forEach((line, index) => {
      drawCyberText(context, line, Math.round(x) + 98, panelY + 14 + index * 18, won === false ? gameText.dim : gameText.body, "center");
    });
    if (hitAge < 220) drawSparks(context, timeMs, timeMs - hitAge, Math.round(x) + (side === 0 ? 180 : 16), panelY + 20, side * 17 + Math.floor((timeMs - hitAge) / 7));
    if (won) drawWindowTab(context, "WIN", Math.round(x) + 8, panelY);
  }
  const slamAt = beat.startMs + 300;
  if (timeMs >= slamAt) {
    const slam = easeOutBack(progress(timeMs, slamAt, 220));
    drawScaled(context, cyberText("VS", { ...vsStyle, size: 24 }), 240, panelY + panelHeight / 2, 3 - 2 * slam);
    flash(context, timeMs - slamAt, 0, 17, 480, 253);
  }
  if (!judge.judged) return;
  const koAt = 420;
  if (judge.age < koAt) return;
  const ko = easeOutBack(progress(judge.age, koAt, 240));
  drawScaled(context, cyberText("K.O.", { font: "mono", size: 24, color: cyberColors.red, outline: gameColors.shadow, outlineWidth: 2 }), 240,
    panelY + panelHeight + 22, 3.2 - 1.6 * ko);
  flash(context, judge.age - koAt, 0, 17, 480, 253);
}

/**
 * 格斗版式中一方当前血量：每 700ms 轮流挨一下，最多掉到 55%；判定后败方 400ms 内清空。
 *
 * @param beat - 对比节拍。
 * @param side - 0 左、1 右。
 * @param timeMs - 时间。
 * @returns 0–1。
 */
function fighterHealth(beat: CompareBeat, side: 0 | 1, timeMs: number): number {
  const until = Math.min(timeMs, beat.verdictAtMs ?? timeMs);
  const hits = Math.max(0, Math.floor((until - beat.startMs - 500) / 700) + (side === 0 ? 1 : 2)) >> 1;
  let damage = 0;
  for (let hit = 0; hit < hits; hit += 1) damage += 0.07 + hash(hit, side + 3) * 0.05;
  const base = Math.max(0.55, 1 - damage);
  if (beat.verdictAtMs === null || timeMs < beat.verdictAtMs) return base;
  const loser = beat.verdict === "left" ? 1 : 0;
  return side === loser ? base * (1 - easeInOut(progress(timeMs, beat.verdictAtMs, 400))) : base;
}

/** 一方最近一次挨打至今的时长（未挨打或已判定后返回很大的数）。 */
function lastHitAge(beat: CompareBeat, side: 0 | 1, timeMs: number): number {
  if (beat.verdictAtMs !== null && timeMs >= beat.verdictAtMs) return 1e9;
  const slot = Math.floor((timeMs - beat.startMs - 500) / 700);
  if (slot < 0 || slot % 2 !== (side === 0 ? 1 : 0)) return 1e9;
  return timeMs - (beat.startMs + 500 + slot * 700);
}

/** 血条：深槽、红色残影条、主色血量与高光；左侧从中间向左缩，右侧向右缩。 */
function drawHealthBar(context: CanvasRenderingContext2D, x: number, y: number, width: number, value: number, lag: number, fromRight: boolean): void {
  context.fillStyle = gameColors.shadow;
  context.fillRect(x - 1, y - 1, width + 2, 9);
  context.fillStyle = gameColors.locked;
  context.fillRect(x, y, width, 7);
  const span = (ratio: number) => Math.round(width * Math.max(0, Math.min(1, ratio)));
  const paint = (ratio: number, color: string) => {
    const filled = span(ratio);
    context.fillStyle = color;
    context.fillRect(fromRight ? x + width - filled : x, y, filled, 7);
  };
  paint(Math.max(value, lag), cyberColors.red);
  paint(value, value > 0.3 ? gameColors.gold : cyberColors.orange);
  context.fillStyle = "#fff4cf";
  const filled = span(value);
  context.fillRect(fromRight ? x + width - filled : x, y, filled, 1);
}

/** 版式 2：天平，两侧托盘挂着选项，横梁摇摆犹豫，判定后向胜者一侧沉下。 */
function drawBalance(context: CanvasRenderingContext2D, beat: CompareBeat, timeMs: number, judge: Judge): void {
  const age = timeMs - beat.startMs;
  const pivot = { x: 240, y: 76 };
  const drop = easeOutBounce(progress(age, 0, 420));
  const offset = Math.round(-120 * (1 - drop));
  const sway = 0.09 * Math.sin(age / 280) * (0.6 + 0.4 * Math.cos(age / 900));
  const settle = judge.judged ? easeOutBack(progress(judge.age, 0, 520)) : 0;
  const angle = sway * (1 - settle) + (judge.leftWins === null ? 0 : judge.leftWins ? -0.2 : 0.2) * settle;
  const arm = 128;
  context.fillStyle = gameColors.shadow;
  context.fillRect(pivot.x - 3, pivot.y + offset, 6, 120);
  context.fillRect(pivot.x - 26, pivot.y + offset + 118, 52, 7);
  context.fillStyle = gameColors.border;
  context.fillRect(pivot.x - 2, pivot.y + offset, 4, 118);
  context.fillRect(pivot.x - 24, pivot.y + offset + 119, 48, 4);
  context.fillStyle = gameColors.light;
  context.fillRect(pivot.x - 2, pivot.y + offset, 1, 118);
  context.save();
  context.translate(pivot.x, pivot.y + offset);
  context.rotate(angle);
  context.fillStyle = gameColors.shadow;
  context.fillRect(-arm - 2, -3, arm * 2 + 4, 6);
  context.fillStyle = gameColors.gold;
  context.fillRect(-arm, -2, arm * 2, 4);
  context.fillStyle = "#fff4cf";
  context.fillRect(-arm, -2, arm * 2, 1);
  context.restore();
  context.fillStyle = gameColors.rivet;
  context.fillRect(pivot.x - 3, pivot.y + offset - 3, 6, 6);
  drawCyberText(context, "VS", pivot.x, pivot.y + offset - 24, vsStyle, "center");
  ([-1, 1] as const).forEach((direction) => {
    const end = { x: pivot.x + Math.cos(angle) * arm * direction, y: pivot.y + offset + Math.sin(angle) * arm * direction };
    const side = direction < 0 ? beat.left : beat.right;
    const won = judge.judged ? (direction < 0) === judge.leftWins : null;
    drawPan(context, side, Math.round(end.x), Math.round(end.y), won);
    if (won && judge.age < 600) drawSparks(context, timeMs, beat.verdictAtMs! + 420, Math.round(end.x), Math.round(end.y) + 60, 97);
    if (won) drawFloatingReward(context, "+1", Math.round(end.x) + 40, Math.round(end.y) + 8, judge.age - 420);
  });
}

/** 天平托盘：链条、托盘弧线与挂在下方的选项牌。 */
function drawPan(context: CanvasRenderingContext2D, side: CyberCompareSide, x: number, y: number, winner: boolean | null): void {
  context.fillStyle = gameColors.dim;
  for (let step = 2; step < 20; step += 3) { context.fillRect(x - 1 - Math.round(step * 0.8), y + step, 2, 2); context.fillRect(x - 1 + Math.round(step * 0.8), y + step, 2, 2); }
  const lines = wrapText(side.text, 8);
  const width = 124;
  const height = 30 + lines.length * 15;
  drawGameWindow(context, x - width / 2, y + 20, width, height, winner ? gameColors.gold : winner === false ? "#4a2030" : gameColors.border);
  drawCyberText(context, side.title, x, y + 26, { font: "sans", size: 13, color: winner ? gameColors.gold : winner === false ? gameColors.dim : cyberColors.cyan,
    outline: gameColors.shadow }, "center");
  lines.forEach((line, index) => drawCyberText(context, line, x, y + 46 + index * 15, winner === false ? { ...small, color: gameColors.dim } : small, "center"));
}

/** 版式 3：能量拔河，两侧名牌下方一根能量条，交锋点来回推挤，判定后冲到败方尽头。 */
function drawTug(context: CanvasRenderingContext2D, beat: CompareBeat, timeMs: number, judge: Judge): void {
  const age = timeMs - beat.startMs;
  const lines = sideLines(beat, 10);
  const plateHeight = 30 + lines * 18;
  const enter = easeOutCubic(progress(age, 0, 260));
  const y = 66;
  ([0, 1] as const).forEach((side) => {
    const x = side === 0 ? 36 - Math.round(200 * (1 - enter)) : 274 + Math.round(200 * (1 - enter));
    const won = judge.judged ? (side === 0) === judge.leftWins : null;
    const data = side === 0 ? beat.left : beat.right;
    drawGameWindow(context, x, y, 170, plateHeight, won ? gameColors.gold : won === false ? "#4a2030" : side === 0 ? "#1f6f8a" : "#8a2a6a");
    drawCyberText(context, data.title, x + 85, y + 7, { font: "sans", size: 15, color: won === false ? gameColors.dim : side === 0 ? cyberColors.cyan : cyberColors.pink,
      outline: gameColors.shadow }, "center");
    wrapText(data.text, 10).forEach((line, index) => drawCyberText(context, line, x + 85, y + 29 + index * 18, won === false ? gameText.dim : gameText.body, "center"));
    if (won) drawWindowTab(context, "WIN!", x + 8, y);
  });
  drawCyberText(context, "VS", 240, y + plateHeight / 2 - 9, vsStyle, "center");
  const bar = { x: 50, y: y + plateHeight + 16, width: 380 };
  const struggle = 0.5 + 0.13 * Math.sin(age / 340) + 0.05 * Math.sin(age / 97);
  const push = judge.judged ? easeOutBack(progress(judge.age, 0, 480)) : 0;
  const target = judge.leftWins === null ? 0.5 : judge.leftWins ? 1 : 0;
  const point = Math.max(0, Math.min(1, struggle + (target - struggle) * push)) * Math.min(1, enter * 2);
  const split = Math.round(bar.x + bar.width * point);
  context.fillStyle = gameColors.shadow;
  context.fillRect(bar.x - 2, bar.y - 2, bar.width + 4, 14);
  context.fillStyle = cyberColors.cyan;
  context.fillRect(bar.x, bar.y, split - bar.x, 10);
  context.fillStyle = cyberColors.magenta;
  context.fillRect(split, bar.y, bar.x + bar.width - split, 10);
  context.fillStyle = "rgba(255,255,255,0.35)";
  context.fillRect(bar.x, bar.y, bar.width, 2);
  context.fillStyle = gameColors.shadow;
  const phase = Math.floor(age / 60) % 8;
  for (let chevron = bar.x + 4 + phase; chevron < split - 6; chevron += 12) context.fillRect(chevron, bar.y + 4, 3, 2);
  for (let chevron = bar.x + bar.width - 7 - phase; chevron > split + 4; chevron -= 12) context.fillRect(chevron, bar.y + 4, 3, 2);
  if (!judge.judged || judge.age < 480) {
    context.fillStyle = "#ffffff";
    for (let spark = 0; spark < 6; spark += 1) {
      const dx = Math.round((hash(spark, Math.floor(timeMs / 50)) - 0.5) * 14);
      const dy = Math.round((hash(spark + 9, Math.floor(timeMs / 50)) - 0.5) * 22);
      context.fillRect(split + dx, bar.y + 5 + dy, 2, 2);
    }
    context.fillRect(split - 1, bar.y - 4, 2, 18);
  } else flash(context, judge.age - 480, bar.x - 2, bar.y - 2, bar.width + 4, 14);
}

/**
 * 白色闪光：冲击瞬间盖一层白色，120ms 内分档淡出。
 *
 * @returns 不返回值。
 */
function flash(context: CanvasRenderingContext2D, age: number, x: number, y: number, width: number, height: number): void {
  if (age < 0 || age > 120) return;
  context.globalAlpha = Math.round((1 - age / 120) * 4) / 8;
  context.fillStyle = "#ffffff";
  context.fillRect(x, y, width, height);
  context.globalAlpha = 1;
}

/** 落败项上的红色像素叉。 */
function drawCross(context: CanvasRenderingContext2D, x: number, y: number, half: number): void {
  context.fillStyle = cyberColors.red;
  for (let step = -half; step < half; step += 2) {
    context.fillRect(Math.round(x + step), Math.round(y + step), 3, 3);
    context.fillRect(Math.round(x - step), Math.round(y + step), 3, 3);
  }
}

/**
 * 金色像素三角光标，指向下方。
 *
 * @param context - 屏幕坐标上下文。
 * @param x - 中心横坐标。
 * @param y - 顶边界。
 * @returns 不返回值。
 */
function drawCursor(context: CanvasRenderingContext2D, x: number, y: number): void {
  for (let row = 0; row < 6; row += 1) {
    context.fillStyle = gameColors.shadow;
    context.fillRect(x - 6 + row - 1, y + row, 14 - row * 2, 1);
    context.fillStyle = gameColors.gold;
    context.fillRect(x - 6 + row, y + row, Math.max(0, 12 - row * 2), 1);
  }
}
