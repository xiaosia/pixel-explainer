import type { CyberBeat } from "@foundation/contracts";
import { beatStart, revealAnticipateMs, revealUnfoldMs } from "@foundation/pixel-explainer";
import { easeInOut, easeOutBack, easeOutBounce, progress } from "./cyber-motion";
import { drawSparks } from "./cyber-props";
import { hash } from "./cyber-palette";

/** 揭示三阶段：蓄势与展开时长与音效共用同一组常量；高潮光芒持续时长。 */
export const anticipateMs = revealAnticipateMs;
export const unfoldMs = revealUnfoldMs;
const payoffMs = 650;
const gold = "#ffc94d";

/** 卡片矩形（与 CardRect 同形，避免循环引用）。 */
interface Rect { x: number; y: number; width: number; height: number }

/** 需要三阶段揭示、并让背景让位的屏幕卡片。 */
const revealKinds = new Set<CyberBeat["kind"]>(["quote", "checklist", "compare", "big-number", "achievement", "terminal", "growth-chart"]);

/**
 * 该节拍是否是需要三阶段揭示的屏幕卡片。
 *
 * @param beat - 节拍。
 * @returns 是否需要揭示。
 */
export function isRevealCard(beat: CyberBeat): boolean {
  return revealKinds.has(beat.kind);
}

/**
 * 高潮时刻：对比判定、数字落定、任务完成、对话打完、终端点击、增长图冲高、成就出现。
 *
 * @param beat - 卡片节拍。
 * @returns 毫秒，没有则为 null。
 */
export function payoffAt(beat: CyberBeat): number | null {
  switch (beat.kind) {
    case "compare": return beat.verdictAtMs;
    case "big-number": return beat.startMs + beat.countMs;
    case "checklist": return Math.max(...beat.items.map((item) => item.atMs)) + 500;
    case "quote": return beat.startMs + 200 + [...beat.text].length * 55;
    case "terminal": return beat.clickAtMs + 150;
    case "growth-chart": return beat.surgeStartMs;
    case "achievement": return beat.atMs + anticipateMs + unfoldMs;
    default: return null;
  }
}

/**
 * 以三阶段揭示绘制卡片，蓄势、展开与高潮各有三种风格，按 style 轮换：
 * 0 聚焦环收紧 → 从来源点翻转飞入 → 旋转光芒；1 屏幕四角括号合拢 → 扫描线自上而下显影 → 彩色纸屑；
 * 2 落点阴影扩大 → 从上方坠落弹跳并扬尘 → 白闪与方形冲击波。
 *
 * @param context - 屏幕坐标上下文。
 * @param beat - 卡片节拍。
 * @param timeMs - 当前时间。
 * @param source - 卡片的来源点（屏幕坐标）。
 * @param rect - 卡片在屏幕上占据的矩形。
 * @param style - 揭示风格序号。
 * @param paint - 按正常位置绘制卡片的函数。
 * @returns 不返回值。
 */
export function drawWithReveal(context: CanvasRenderingContext2D, beat: CyberBeat, timeMs: number, source: { x: number; y: number },
  rect: Rect, style: number, paint: () => void): void {
  const age = timeMs - beatStart(beat);
  const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  if (age < anticipateMs) {
    if (style === 1) drawCornerBrackets(context, rect, age);
    else if (style === 2) drawLandingShadow(context, rect, age);
    else drawFocusRing(context, source.x, source.y, age);
    return;
  }
  const p = progress(age, anticipateMs, unfoldMs);
  if (p >= 1) paint();
  else if (style === 1) scanIn(context, rect, p, timeMs, paint);
  else if (style === 2) dropIn(context, rect, p, paint);
  else flyIn(context, source, center, p, paint);
  if (style === 2) drawSparks(context, timeMs, beatStart(beat) + anticipateMs + unfoldMs * 0.36, center.x, rect.y + rect.height, Math.round(center.x));
  const payoff = payoffAt(beat);
  if (payoff === null) return;
  if (style === 1) drawConfetti(context, center.x, center.y, timeMs - payoff);
  else if (style === 2) drawShockwave(context, rect, timeMs - payoff);
  else drawPayoff(context, center.x, center.y, timeMs - payoff);
}

/** 展开 0：卡片从来源点飞向自身位置并由小变大，带翻转压扁。 */
function flyIn(context: CanvasRenderingContext2D, source: { x: number; y: number }, center: { x: number; y: number }, p: number, paint: () => void): void {
  const travel = easeInOut(p);
  const scale = Math.max(0.05, 0.08 + 0.92 * easeOutBack(p));
  const squash = 0.25 + 0.75 * Math.abs(Math.sin(p * Math.PI / 2));
  context.save();
  context.translate(source.x + (center.x - source.x) * travel, source.y + (center.y - source.y) * travel);
  context.scale(scale * squash, scale);
  context.translate(-center.x, -center.y);
  paint();
  context.restore();
}

/** 展开 1：自上而下逐行显影，显影边缘一条亮青扫描线，未稳定的横条左右错位。 */
function scanIn(context: CanvasRenderingContext2D, rect: Rect, p: number, timeMs: number, paint: () => void): void {
  const reach = Math.round(rect.y - 4 + (rect.height + 8) * easeInOut(p));
  const band = 8;
  context.save();
  context.beginPath();
  context.rect(0, 0, 480, reach - band);
  context.clip();
  paint();
  context.restore();
  const slices = 3;
  for (let slice = 0; slice < slices; slice += 1) {
    const top = reach - band + Math.round(band * slice / slices);
    context.save();
    context.beginPath();
    context.rect(0, top, 480, Math.ceil(band / slices));
    context.clip();
    context.translate(Math.round((hash(slice, Math.floor(timeMs / 40)) - 0.5) * 16), 0);
    paint();
    context.restore();
  }
  context.fillStyle = "#9ff6f2";
  context.fillRect(rect.x - 6, reach, rect.width + 12, 2);
  context.globalAlpha = 0.35;
  context.fillRect(rect.x - 6, reach - 3, rect.width + 12, 3);
  context.globalAlpha = 1;
}

/** 展开 2：从画面上方坠落到位并弹跳。 */
function dropIn(context: CanvasRenderingContext2D, rect: Rect, p: number, paint: () => void): void {
  context.save();
  context.translate(0, Math.round(-(rect.y + rect.height + 10) * (1 - easeOutBounce(p))));
  paint();
  context.restore();
}

/** 蓄势 1：四个直角括号从屏幕四角向卡片四角收拢，括号中间闪烁定位十字。 */
function drawCornerBrackets(context: CanvasRenderingContext2D, rect: Rect, age: number): void {
  const p = easeInOut(progress(age, 0, anticipateMs));
  const corners = [[rect.x, rect.y, 0, 17, 1, 1], [rect.x + rect.width, rect.y, 480, 17, -1, 1],
    [rect.x, rect.y + rect.height, 0, 270, 1, -1], [rect.x + rect.width, rect.y + rect.height, 480, 270, -1, -1]] as const;
  context.fillStyle = "#36d1d1";
  for (const [tx, ty, fx, fy, dx, dy] of corners) {
    const x = Math.round(fx + (tx - fx) * p);
    const y = Math.round(fy + (ty - fy) * p);
    context.fillRect(dx > 0 ? x : x - 10, y - (dy > 0 ? 0 : 1), 10, 2);
    context.fillRect(x - (dx > 0 ? 0 : 1), dy > 0 ? y : y - 10, 2, 10);
  }
  if (Math.floor(age / 80) % 2) return;
  const cx = Math.round(rect.x + rect.width / 2);
  const cy = Math.round(rect.y + rect.height / 2);
  context.fillRect(cx - 6, cy, 13, 1);
  context.fillRect(cx, cy - 6, 1, 13);
}

/** 蓄势 2：卡片底边位置出现一条逐渐变宽的深色落点阴影。 */
function drawLandingShadow(context: CanvasRenderingContext2D, rect: Rect, age: number): void {
  const p = easeInOut(progress(age, 0, anticipateMs));
  const half = Math.round(rect.width / 2 * p);
  const cx = Math.round(rect.x + rect.width / 2);
  context.globalAlpha = 0.6;
  context.fillStyle = "#05070f";
  context.fillRect(cx - half, Math.round(rect.y + rect.height) - 2, half * 2, 4);
  context.globalAlpha = 1;
  context.fillStyle = gold;
  if (Math.floor(age / 100) % 2 === 0) context.fillRect(cx - 1, Math.round(rect.y + rect.height) - 14, 2, 7);
}

/**
 * 当前卡片让背景压暗的程度：卡片出现时淡入、消失前淡出。
 *
 * @param beats - 当前生效的节拍。
 * @param timeMs - 当前时间。
 * @returns 0–1。
 */
export function focusDim(beats: readonly CyberBeat[], timeMs: number): number {
  return beats.filter(isRevealCard).reduce((most, beat) =>
    Math.max(most, Math.min(progress(timeMs, beatStart(beat), anticipateMs + unfoldMs), 1 - progress(timeMs, beat.endMs - 250, 250))), 0);
}

/**
 * 蓄势：来源点处的金色聚焦环从大收紧，四角括号向内合拢。世界层道具出场前也使用。
 *
 * @param context - 上下文。
 * @param x - 中心横坐标。
 * @param y - 中心纵坐标。
 * @param age - 距蓄势开始的时长。
 * @returns 不返回值。
 */
export function drawFocusRing(context: CanvasRenderingContext2D, x: number, y: number, age: number): void {
  const p = easeInOut(progress(age, 0, anticipateMs));
  const radius = 26 - 16 * p;
  context.strokeStyle = gold;
  context.lineWidth = 1;
  context.beginPath();
  context.arc(Math.round(x), Math.round(y), radius, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = gold;
  const reach = Math.round(radius + 6);
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const cx = Math.round(x + dx * reach);
    const cy = Math.round(y + dy * reach);
    context.fillRect(dx < 0 ? cx : cx - 5, cy, 6, 1);
    context.fillRect(cx, dy < 0 ? cy : cy - 5, 1, 6);
  }
}

/**
 * 高潮：旋转的光芒、扩散的光环与向外飞散的火花。
 *
 * @returns 不返回值。
 */
function drawPayoff(context: CanvasRenderingContext2D, x: number, y: number, age: number): void {
  if (age < 0 || age > payoffMs) return;
  const p = age / payoffMs;
  const fade = Math.round((1 - p) * 8) / 8;
  context.save();
  context.globalCompositeOperation = "lighter";
  context.globalAlpha = 0.45 * fade;
  context.fillStyle = gold;
  for (let ray = 0; ray < 10; ray += 1) {
    const angle = ray / 10 * Math.PI * 2 + p * 0.6;
    const length = 60 + 70 * easeOutBack(Math.min(1, p * 2));
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + Math.cos(angle - 0.06) * length, y + Math.sin(angle - 0.06) * length);
    context.lineTo(x + Math.cos(angle + 0.06) * length, y + Math.sin(angle + 0.06) * length);
    context.closePath();
    context.fill();
  }
  context.restore();
  context.strokeStyle = gold;
  context.lineWidth = 2;
  context.globalAlpha = fade;
  context.beginPath();
  context.arc(x, y, 20 + 110 * easeInOut(p), 0, Math.PI * 2);
  context.stroke();
  for (let spark = 0; spark < 16; spark += 1) {
    const angle = hash(spark, Math.round(x * 31 + y)) * Math.PI * 2;
    const distance = 30 + p * (80 + hash(spark, 7) * 60);
    context.fillRect(Math.round(x + Math.cos(angle) * distance), Math.round(y + Math.sin(angle) * distance), 2, 2);
  }
  context.globalAlpha = 1;
}

/** 高潮 1：彩色纸屑从卡片中心炸开后下落、翻转闪烁。 */
function drawConfetti(context: CanvasRenderingContext2D, x: number, y: number, age: number): void {
  if (age < 0 || age > 1_100) return;
  const colors = ["#ffc94d", "#36d1d1", "#ff3fb4", "#2fbf71", "#ffffff"];
  for (let piece = 0; piece < 36; piece += 1) {
    const angle = -Math.PI / 2 + (hash(piece, 3) - 0.5) * Math.PI * 1.4;
    const speed = 0.12 + hash(piece, 11) * 0.16;
    const px = x + Math.cos(angle) * speed * age;
    const py = y + Math.sin(angle) * speed * age + 0.00022 * age * age;
    const flip = Math.floor(age / 70 + piece) % 3;
    context.fillStyle = colors[piece % colors.length]!;
    context.fillRect(Math.round(px), Math.round(py), flip === 0 ? 1 : 3, flip === 2 ? 1 : 2);
  }
}

/** 高潮 2：卡片区域白闪一下，金色与青色两圈方形冲击波向外扩散。 */
function drawShockwave(context: CanvasRenderingContext2D, rect: Rect, age: number): void {
  if (age < 0 || age > payoffMs) return;
  if (age < 100) {
    context.globalAlpha = Math.round((1 - age / 100) * 4) / 8;
    context.fillStyle = "#ffffff";
    context.fillRect(rect.x, rect.y, rect.width, rect.height);
  }
  [[0, gold], [140, "#36d1d1"]].forEach(([delay, color]) => {
    const p = progress(age, delay as number, payoffMs - 140);
    if (p <= 0 || p >= 1) return;
    const grow = Math.round(4 + 46 * easeInOut(p));
    context.globalAlpha = Math.round((1 - p) * 6) / 6;
    context.strokeStyle = color as string;
    context.lineWidth = 2;
    context.strokeRect(rect.x - grow, rect.y - grow, rect.width + grow * 2, rect.height + grow * 2);
  });
  context.globalAlpha = 1;
}
