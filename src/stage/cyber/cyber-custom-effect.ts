import type { CyberBeat, PixelEffect, PixelEffectLayer } from "@foundation/contracts";
import { beatStart } from "@foundation/pixel-explainer";
import { drawGameWindow, drawWindowTab, gameColors } from "./cyber-game-ui";
import { easeInOut, easeOutBack, easeOutBounce, progress } from "./cyber-motion";
import { cyberColors, hash } from "./cyber-palette";
import { anticipateMs } from "./cyber-reveal";
import { drawCyberText, wrapText } from "./cyber-text";

/** 可以用库特效或定制特效绘制的节拍：四种卡片与关键时刻。 */
type CardBeat = Extract<CyberBeat, { kind: "compare" | "quote" | "checklist" | "big-number" | "fx" }>;

/** 规范 2.2 的色板。 */
const palette: Record<string, string> = {
  ink: cyberColors.ink, navy: cyberColors.navy, steel: cyberColors.steel, cyan: cyberColors.cyan, ice: cyberColors.ice,
  magenta: cyberColors.magenta, pink: cyberColors.pink, orange: cyberColors.orange, gold: gameColors.gold, green: cyberColors.green,
  red: cyberColors.red, white: cyberColors.white, dim: gameColors.dim, panel: gameColors.fill, border: gameColors.border,
};

/** 像素图标：字符画，# 为主色、+ 为高光、. 透明。 */
const iconPixels: Record<string, readonly string[]> = {
  coin: [".####.", "#++###", "#+####", "######", "######", ".####."],
  gem: ["..##..", ".#++#.", "#+####", "######", ".####.", "..##.."],
  star: ["...#...", "..###..", "#######", ".#####.", ".##.##.", "##...##"],
  check: [".....##", "....##.", "##.##..", ".###...", "..#...."],
  cross: ["##...##", ".##.##.", "..###..", ".##.##.", "##...##"],
  heart: [".##.##.", "#++####", "#######", ".#####.", "..###..", "...#..."],
  lock: [".###.", "#...#", "#####", "##.##", "#####"],
  arrow: ["..#...", "..##..", "######", "######", "..##..", "..#..."],
};

/** 每个字出现的间隔，与金句打字节奏一致。 */
const typeStepMs = 55;

interface Scope {
  beat: CardBeat;
  effect: PixelEffect;
  timeMs: number;
  start: number;
  data: Record<string, unknown>;
  anchors: Record<string, number>;
  judged: boolean;
  winner: "left" | "right" | null;
}

const scripts = new Map<string, ((context: CanvasRenderingContext2D, fx: unknown, ...blocked: undefined[]) => void) | Error>();
const scriptErrors = new Map<string, string>();
/** 脚本里屏蔽的全局名字（严格模式不允许把 eval 当参数名，所以 eval 不在其中；这只防误用，不是安全沙箱）。 */
const blockedGlobals = ["window", "document", "globalThis", "self", "fetch", "XMLHttpRequest", "WebSocket", "require", "process",
  "foundation", "localStorage", "sessionStorage", "indexedDB", "Function", "importScripts", "Date"];

/**
 * 按库特效绘制一张卡片：先逐层画声明式图层，再执行高级脚本；脚本出错时跳过并在卡片角落标出。
 *
 * @param context - 屏幕坐标上下文。
 * @param effect - 库特效。
 * @param beat - 卡片节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawCustomEffect(context: CanvasRenderingContext2D, effect: PixelEffect, beat: CardBeat, timeMs: number): void {
  const scope = scopeOf(effect, beat, timeMs);
  for (const layer of effect.layers) {
    if (layer.repeat === "items" && beat.kind === "checklist") {
      beat.items.forEach((item, index) => drawLayer(context, layer, scope, { index, itemAt: item.atMs, text: item.text }));
    } else drawLayer(context, layer, scope, null);
  }
  if (effect.script) runScript(context, effect, scope);
}

/**
 * 脚本最近一次的错误信息（供特效库页面显示）。
 *
 * @param effectId - 特效编号。
 * @returns 错误信息，没有出错时为 null。
 */
export function customScriptError(effectId: string): string | null {
  return scriptErrors.get(effectId) ?? null;
}

/**
 * 计算绑定数据、锚点与判定状态。
 *
 * @returns 绘制作用域。
 */
function scopeOf(effect: PixelEffect, beat: CardBeat, timeMs: number): Scope {
  const start = beat.kind === "fx" ? beat.startMs : beatStart(beat) + anticipateMs;
  const anchors: Record<string, number> = { start, end: beat.endMs };
  let data: Record<string, unknown> = {};
  let judged = false;
  let winner: "left" | "right" | null = null;
  if (beat.kind === "compare") {
    anchors.verdict = beat.verdictAtMs ?? beat.endMs;
    judged = beat.verdict !== null && beat.verdictAtMs !== null && timeMs >= beat.verdictAtMs;
    winner = judged ? beat.verdict : null;
    const won = beat.verdict === "right" ? beat.right : beat.left;
    const lost = beat.verdict === "right" ? beat.left : beat.right;
    data = { left: beat.left, right: beat.right, winner: beat.verdict ? won : { title: "", text: "" }, loser: beat.verdict ? lost : { title: "", text: "" } };
  } else if (beat.kind === "quote") {
    anchors.typed = beat.startMs + 200 + [...beat.text].length * typeStepMs;
    data = { text: beat.text, source: beat.source };
  } else if (beat.kind === "checklist") {
    anchors.done = Math.max(...beat.items.map((item) => item.atMs)) + 500;
    data = { title: beat.title, total: beat.items.length, done: beat.items.filter((item) => timeMs >= item.atMs).length,
      items: beat.items.map((item) => ({ text: item.text, at: item.atMs - start })) };
  } else if (beat.kind === "fx") {
    data = { text: beat.text, keyword: beat.keywords[0] ?? "", keywords: beat.keywords.join("、") };
  } else {
    anchors.landed = beat.startMs + beat.countMs;
    const ratio = easeInOut(progress(timeMs, beat.startMs, beat.countMs));
    const format = (value: number) => `${beat.prefix}${value.toLocaleString("zh-CN", { minimumFractionDigits: beat.decimals, maximumFractionDigits: beat.decimals })}${beat.suffix}`;
    data = { value: format(beat.from + (beat.to - beat.from) * ratio), final: format(beat.to), label: beat.label, ratio };
  }
  return { beat, effect, timeMs, start, data, anchors, judged, winner };
}

/** 解析 "verdict+300" 这样的锚点。 */
function anchorTime(text: string | undefined, fallback: string, scope: Scope, itemAt: number | null): number {
  const match = /^([a-z]+)([+-]\d+)?$/u.exec(text ?? fallback)!;
  const base = match[1] === "item" ? itemAt ?? scope.start : scope.anchors[match[1]!] ?? scope.start;
  return base + Number(match[2] ?? 0);
}

/** 替换 {left.title} 这样的绑定。 */
function fill(template: string, scope: Scope, item: { index: number; text: string } | null): string {
  return template.replace(/\{([a-z.]+)\}/giu, (_whole, key: string) => {
    if (item && key === "item.text") return item.text;
    if (item && key === "index") return String(item.index + 1);
    const value = key.split(".").reduce<unknown>((current, part) => current && typeof current === "object" ? (current as Record<string, unknown>)[part] : undefined, scope.data);
    return value === undefined || value === null ? "" : String(value);
  });
}

/** 色板名或 #rrggbb 转颜色。 */
function color(value: string | undefined | null, fallback: string): string {
  if (!value) return fallback;
  return palette[value] ?? value;
}

/**
 * 画一个图层：判断时间段与条件，叠加进场、退场与持续动画的位移、缩放和透明度后绘制。
 *
 * @returns 不返回值。
 */
function drawLayer(context: CanvasRenderingContext2D, layer: PixelEffectLayer, scope: Scope, item: { index: number; itemAt: number; text: string } | null): void {
  const from = anchorTime(layer.from, item ? "item" : "start", scope, item?.itemAt ?? null);
  const to = anchorTime(layer.to, "end", scope, item?.itemAt ?? null);
  const t = scope.timeMs;
  if (t < from || t >= to) return;
  const when = layer.when ?? "always";
  if (when === "pending" && scope.judged) return;
  if (when === "judged" && !scope.judged) return;
  if ((when === "winner" || when === "loser") && (!scope.judged || (scope.winner === layer.side) !== (when === "winner"))) return;
  const offsetX = item ? (layer.step?.x ?? 0) * item.index : 0;
  const offsetY = item ? (layer.step?.y ?? 0) * item.index : 0;
  const x = layer.x + offsetX;
  const y = layer.y + offsetY;
  const width = layer.width ?? 0;
  const height = layer.height ?? 0;
  const pivot = layer.type === "text" ? { x, y: y + (layer.size ?? 14) / 2 } : layer.type === "icon" || layer.type === "sparks" ? { x, y } : { x: x + width / 2, y: y + height / 2 };
  let dx = 0; let dy = 0; let scaleX = 1; let scaleY = 1; let alpha = 1; let typed = Infinity;
  const enter = layer.enter;
  const enterMs = enter?.ms ?? 240;
  const pe = progress(t, from, Math.max(1, enterMs));
  switch (enter?.type) {
    case "fade": alpha *= Math.ceil(pe * 4) / 4; break;
    case "pop": scaleX = scaleY = easeOutBack(pe); break;
    case "slam": scaleX = scaleY = 2.5 - 1.5 * easeOutBack(pe); alpha *= Math.min(1, pe * 3); break;
    case "slide-left": dx += 260 * (1 - easeOutBack(pe)); break;
    case "slide-right": dx -= 260 * (1 - easeOutBack(pe)); break;
    case "slide-up": dy += 140 * (1 - easeOutBack(pe)); break;
    case "slide-down": dy -= 140 * (1 - easeOutBack(pe)); break;
    case "drop": dy -= (y + height + 30) * (1 - easeOutBounce(pe)); break;
    case "grow-x": scaleX = easeInOut(pe); break;
    case "grow-y": scaleY = easeInOut(pe); break;
    case "type": typed = Math.floor((t - from) / typeStepMs) + 1; break;
    default: break;
  }
  const exit = layer.exit;
  if (exit && exit.type !== "none" && Number.isFinite(to)) {
    const px = progress(t, to - (exit.ms ?? 200), exit.ms ?? 200);
    if (exit.type === "fade") alpha *= 1 - px;
    if (exit.type === "shrink") { scaleX *= 1 - px; scaleY *= 1 - px; }
    if (exit.type === "slide-left") dx -= 260 * easeInOut(px);
    if (exit.type === "slide-right") dx += 260 * easeInOut(px);
    if (exit.type === "slide-up") dy -= 140 * easeInOut(px);
    if (exit.type === "slide-down") dy += 140 * easeInOut(px);
  }
  const loop = layer.loop;
  if (loop) {
    const period = loop.periodMs ?? 900;
    const wave = Math.sin((t - from) / period * Math.PI * 2);
    if (loop.type === "bob") dy += Math.round(wave * (loop.amount ?? 3));
    if (loop.type === "sway") dx += Math.round(wave * (loop.amount ?? 4));
    if (loop.type === "pulse") { const pulse = 1 + (loop.amount ?? 6) / 100 * wave; scaleX *= pulse; scaleY *= pulse; }
    if (loop.type === "blink" && Math.floor((t - from) / (period / 2)) % 2 === 1) return;
    if (loop.type === "shake") { dx += Math.round((hash(Math.floor(t / 40), 3) - 0.5) * 2 * (loop.amount ?? 2)); dy += Math.round((hash(Math.floor(t / 40), 7) - 0.5) * 2 * (loop.amount ?? 2)); }
  }
  if (alpha <= 0 || scaleX <= 0.02 || scaleY <= 0.02) return;
  context.save();
  context.globalAlpha = alpha;
  context.translate(Math.round(pivot.x + dx), Math.round(pivot.y + dy));
  context.scale(scaleX, scaleY);
  context.translate(-pivot.x, -pivot.y);
  paintLayer(context, layer, scope, x, y, width, height, from, to, typed, item);
  context.restore();
}

/** 按类型绘制图层内容。 */
function paintLayer(context: CanvasRenderingContext2D, layer: PixelEffectLayer, scope: Scope, x: number, y: number, width: number, height: number,
  from: number, to: number, typed: number, item: { index: number; text: string } | null): void {
  switch (layer.type) {
    case "panel":
      drawGameWindow(context, x, y, width, height, color(layer.accent, gameColors.border));
      if (layer.tab) drawWindowTab(context, fill(layer.tab, scope, item), x + 8, y, color(layer.tabColor, gameColors.gold));
      return;
    case "text": {
      const size = layer.size ?? 14;
      const text = fill(layer.text ?? "", scope, item);
      const lines = layer.wrap ? wrapText(text, layer.wrap) : [text];
      let budget = typed;
      lines.forEach((line, index) => {
        const characters = [...line];
        const visible = characters.slice(0, Math.max(0, budget)).join("");
        budget -= characters.length;
        if (visible) {
          drawCyberText(context, visible, x, y + index * (layer.lineHeight ?? size + 6), { font: layer.font ?? "sans", size, weight: layer.bold ? 700 : 400,
            color: color(layer.color, cyberColors.white), outline: layer.outline === null ? null : color(layer.outline, gameColors.shadow), outlineWidth: size >= 20 ? 2 : 1 },
          layer.align ?? "left");
        }
      });
      return;
    }
    case "rect":
      context.globalAlpha *= layer.alpha ?? 1;
      context.fillStyle = color(layer.color, cyberColors.cyan);
      context.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
      return;
    case "bar": {
      const value = barValue(layer, scope, from, to);
      drawBar(context, x, y, width, height, value, color(layer.color, gameColors.gold), color(layer.background, gameColors.locked));
      return;
    }
    case "icon":
      drawIcon(context, layer.shape ?? "star", x, y, color(layer.color, gameColors.gold), layer.scale ?? 2);
      return;
    case "sparks":
      drawBurst(context, scope.timeMs - from, x, y, layer.count ?? 18, from);
      return;
    case "flash": {
      const age = scope.timeMs - from;
      if (age > 120) return;
      context.globalAlpha *= (layer.alpha ?? 0.5) * Math.round((1 - age / 120) * 4) / 4;
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, 480, 270);
      return;
    }
    default:
  }
}

/** 进度条数值。 */
function barValue(layer: PixelEffectLayer, scope: Scope, from: number, to: number): number {
  if (typeof layer.value === "number") return layer.value;
  if (layer.value === "items" && scope.beat.kind === "checklist") {
    return scope.beat.items.reduce((sum, item) => sum + easeInOut(progress(scope.timeMs, item.atMs, 300)), 0) / Math.max(1, scope.beat.items.length);
  }
  if (layer.value === "count") return Number(scope.data.ratio ?? 1);
  return easeInOut(progress(scope.timeMs, from, Math.max(1, (Number.isFinite(to) ? to : scope.beat.endMs) - from)));
}

/** 进度条：深色描边、底色、填充与顶部高光。 */
function drawBar(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, value: number, fillColor: string, background: string): void {
  context.fillStyle = gameColors.shadow;
  context.fillRect(Math.round(x) - 1, Math.round(y) - 1, Math.round(width) + 2, Math.round(height) + 2);
  context.fillStyle = background;
  context.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
  const filled = Math.round(width * Math.max(0, Math.min(1, value)));
  context.fillStyle = fillColor;
  context.fillRect(Math.round(x), Math.round(y), filled, Math.round(height));
  context.fillStyle = "rgba(255,255,255,0.4)";
  context.fillRect(Math.round(x), Math.round(y), filled, 1);
}

/** 像素图标，带一圈深色描边。 */
function drawIcon(context: CanvasRenderingContext2D, shape: string, x: number, y: number, fillColor: string, scale: number): void {
  const rows = iconPixels[shape] ?? iconPixels.star!;
  const unit = Math.max(1, Math.round(scale));
  const left = Math.round(x - rows[0]!.length * unit / 2);
  const top = Math.round(y - rows.length * unit / 2);
  context.fillStyle = gameColors.shadow;
  rows.forEach((row, ry) => [...row].forEach((cell, rx) => { if (cell !== ".") context.fillRect(left + rx * unit - 1, top + ry * unit - 1, unit + 2, unit + 2); }));
  rows.forEach((row, ry) => [...row].forEach((cell, rx) => {
    if (cell === ".") return;
    context.fillStyle = cell === "+" ? "#ffffff" : fillColor;
    context.fillRect(left + rx * unit, top + ry * unit, unit, unit);
  }));
}

/** 火花：从中心炸开、受重力下落，450ms 内消失。 */
function drawBurst(context: CanvasRenderingContext2D, age: number, x: number, y: number, count: number, seed: number): void {
  if (age < 0 || age > 450) return;
  const colors = [cyberColors.cyan, gameColors.gold, "#ffffff", cyberColors.magenta];
  for (let index = 0; index < count; index += 1) {
    const angle = hash(seed, index) * Math.PI * 2;
    const speed = 0.07 + hash(seed, index + 40) * 0.12;
    const size = age < 250 ? 2 : 1;
    context.fillStyle = colors[index % colors.length]!;
    context.fillRect(Math.round(x + Math.cos(angle) * speed * age), Math.round(y + Math.sin(angle) * speed * age + 0.00025 * age * age), size, size);
  }
}

/**
 * 执行高级脚本：编译一次后缓存；屏蔽常见全局名字；出错时记录错误并在卡片角落标出。
 *
 * @returns 不返回值。
 */
function runScript(context: CanvasRenderingContext2D, effect: PixelEffect, scope: Scope): void {
  let compiled = scripts.get(effect.script!);
  if (!compiled) {
    try { compiled = new Function("ctx", "fx", ...blockedGlobals, `"use strict";\n${effect.script}`) as never; }
    catch (error) { compiled = error instanceof Error ? error : new Error(String(error)); }
    scripts.set(effect.script!, compiled);
  }
  let saved = false;
  try {
    if (compiled instanceof Error) throw compiled;
    context.save();
    saved = true;
    compiled(context, scriptApi(context, scope));
    context.restore();
    saved = false;
    scriptErrors.delete(effect.id);
  } catch (error) {
    if (saved) context.restore();
    scriptErrors.set(effect.id, error instanceof Error ? error.message : String(error));
    drawCyberText(context, "脚本出错", effect.bounds.x + 4, effect.bounds.y + 4, { font: "sans", size: 12, color: cyberColors.red, outline: gameColors.shadow });
  }
}

/** 提供给脚本的 fx 对象（规范 2.7）。 */
function scriptApi(context: CanvasRenderingContext2D, scope: Scope) {
  const t = scope.timeMs - scope.start;
  return Object.freeze({
    t, duration: scope.beat.endMs - scope.start, data: scope.data, judged: scope.judged, winner: scope.winner,
    at: (name: string) => (scope.anchors[name] ?? scope.start) - scope.start,
    progress: (from: number, ms: number) => progress(t, from, Math.max(1, ms)),
    ease: { out: (p: number) => 1 - (1 - p) ** 3, inOut: easeInOut, back: easeOutBack, bounce: easeOutBounce },
    color: (name: string) => color(name, name),
    text: (text: string, x: number, y: number, options: { size?: number; color?: string; align?: "left" | "center" | "right"; font?: "sans" | "mono"; bold?: boolean; outline?: string | null } = {}) =>
      drawCyberText(context, String(text), x, y, { font: options.font ?? "sans", size: Math.max(8, Math.min(48, options.size ?? 14)), weight: options.bold ? 700 : 400,
        color: color(options.color, cyberColors.white), outline: options.outline === null ? null : color(options.outline, gameColors.shadow), outlineWidth: (options.size ?? 14) >= 20 ? 2 : 1 }, options.align ?? "left"),
    panel: (x: number, y: number, width: number, height: number, options: { accent?: string; tab?: string } = {}) => {
      drawGameWindow(context, x, y, width, height, color(options.accent, gameColors.border));
      if (options.tab) drawWindowTab(context, options.tab, x + 8, y);
    },
    bar: (x: number, y: number, width: number, height: number, value: number, options: { color?: string; background?: string } = {}) =>
      drawBar(context, x, y, width, height, value, color(options.color, gameColors.gold), color(options.background, gameColors.locked)),
    icon: (shape: string, x: number, y: number, options: { color?: string; scale?: number } = {}) => drawIcon(context, shape, x, y, color(options.color, gameColors.gold), options.scale ?? 2),
    sparks: (x: number, y: number, atMs: number) => drawBurst(context, t - atMs, x, y, 18, Math.round(atMs)),
    wrap: (text: string, perLine: number) => wrapText(String(text), perLine),
    random: (seed: number) => hash(Math.round(seed), 17),
  });
}
