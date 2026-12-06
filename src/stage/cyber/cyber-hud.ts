import type { CyberEpisode } from "@foundation/contracts";
import { chipFlyDelayMs, chipFlyMs, collectedChips, episodeOpening } from "@foundation/pixel-explainer";
import { progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { cyberText, drawCyberText } from "./cyber-text";

/** 右侧芯片槽的位置。 */
export const chipSlotX = 448;
export const chipSlotTop = 44;
export const chipSlotGap = 30;

/**
 * 绘制顶部进程标签条与右上角署名；当前章节高亮并闪烁光标。
 *
 * @param context - 舞台上下文。
 * @param chapters - 章节名称。
 * @param active - 当前章节序号（从 0 开始）。
 * @param credit - 右上角署名。
 * @param timeMs - 当前时间，用于光标闪烁。
 * @returns 不返回值。
 */
export function drawProcessTabs(context: CanvasRenderingContext2D, chapters: readonly string[], active: number,
  credit: string, timeMs: number): void {
  context.fillStyle = cyberColors.ink;
  context.fillRect(0, 0, 480, 16);
  context.fillStyle = cyberColors.deep;
  context.fillRect(0, 16, 480, 1);
  const width = Math.floor(472 / chapters.length);
  chapters.forEach((label, index) => {
    const x = 6 + index * width;
    const current = index === active;
    if (current) {
      context.fillStyle = cyberColors.cyan;
      context.fillRect(x - 3, 2, width - 6, 13);
    }
    const style = { font: "sans", size: 12, color: current ? cyberColors.ink : "#4d6a8f", outline: null } as const;
    drawCyberText(context, fitLabel(`[${String(index + 1).padStart(2, "0")}] ${label}`, width - 22, style), x, 1, style);
    if (current && Math.floor(timeMs / 400) % 2 === 0) {
      context.fillStyle = cyberColors.ink;
      context.fillRect(x + width - 18, 5, 4, 8);
    }
  });
  if (credit) drawCyberText(context, credit, 472, 21, { font: "sans", size: 12, color: "#4d6a8f", outline: cyberColors.ink }, "right");
}

/**
 * 绘制右侧芯片槽：空槽为虚线框，已收集的槽插入发光芯片。
 *
 * @param context - 舞台上下文。
 * @param slots - 槽位总数。
 * @param filled - 已收集的芯片数。
 * @param timeMs - 当前时间，用于芯片辉光呼吸。
 * @returns 不返回值。
 */
export function drawChipSlots(context: CanvasRenderingContext2D, slots: number, filled: number, timeMs: number): void {
  for (let index = 0; index < slots; index += 1) {
    const x = chipSlotX;
    const y = chipSlotTop + index * chipSlotGap;
    if (index < filled) { drawChip(context, x, y, timeMs); continue; }
    context.fillStyle = cyberColors.steel;
    for (let step = 0; step < 24; step += 4) {
      context.fillRect(x + step, y, 2, 1);
      context.fillRect(x + step, y + 23, 2, 1);
      context.fillRect(x, y + step, 1, 2);
      context.fillRect(x + 23, y + step, 1, 2);
    }
  }
}

/**
 * 绘制一枚发光数据芯片。
 *
 * @param context - 舞台上下文。
 * @param x - 左上角横坐标。
 * @param y - 左上角纵坐标。
 * @param timeMs - 当前时间。
 * @returns 不返回值。
 */
export function drawChip(context: CanvasRenderingContext2D, x: number, y: number, timeMs: number): void {
  const glow = Math.floor(timeMs / 250) % 2 === 0;
  context.fillStyle = glow ? cyberColors.cyan : "#1a8f96";
  context.fillRect(x - 1, y - 1, 26, 26);
  context.fillStyle = cyberColors.navy;
  context.fillRect(x + 1, y + 1, 22, 22);
  context.fillStyle = cyberColors.gold;
  for (let pin = 0; pin < 4; pin += 1) {
    context.fillRect(x + 5 + pin * 4, y + 3, 2, 3);
    context.fillRect(x + 5 + pin * 4, y + 18, 2, 3);
  }
  context.fillStyle = cyberColors.orange;
  context.fillRect(x + 7, y + 8, 10, 8);
  context.fillStyle = cyberColors.ink;
  for (const [cx, cy, w] of [[11, 9, 2], [10, 10, 4], [9, 11, 6], [11, 12, 2], [11, 13, 2], [11, 14, 2]]) {
    context.fillRect(x + cx!, y + cy!, w!, 1);
  }
}

/**
 * 绘制单行字幕：无底带，白字加 2 像素深色描边，关键词用霓虹色。
 *
 * @param context - 舞台上下文。
 * @param text - 字幕文本。
 * @param keywords - 需要高亮的关键词。
 * @param size - 字号（18、20 或 22）。
 * @returns 不返回值。
 */
export function drawCyberSubtitle(context: CanvasRenderingContext2D, text: string, keywords: string[], size = 20): void {
  const pattern = new RegExp(`(${keywords.map((word) => word.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")).join("|")})`, "u");
  const runs = (keywords.length ? text.split(pattern) : [text]).filter(Boolean);
  const sprites = runs.map((run) => cyberText(run, { font: "sans", size, weight: 800, outline: cyberColors.ink, outlineWidth: 3,
    color: keywords.includes(run) ? "#ffc94d" : "#ffffff" }));
  const total = sprites.reduce((sum, sprite) => sum + sprite.width - 4, 0) + 4;
  let x = Math.round((480 - total) / 2);
  for (const sprite of sprites) {
    context.drawImage(sprite, x, 252 - size);
    x += sprite.width - 4;
  }
}

/**
 * 把标签截到给定宽度内，超出时以省略号结尾，避免相邻标签重叠。
 *
 * @param text - 完整标签。
 * @param maxWidth - 允许的最大像素宽度。
 * @param style - 文字样式。
 * @returns 可放下的标签。
 */
function fitLabel(text: string, maxWidth: number, style: Parameters<typeof cyberText>[1]): string {
  const characters = [...text];
  if (cyberText(text, style).width <= maxWidth) return text;
  for (let length = characters.length - 1; length > 4; length -= 1) {
    const candidate = `${characters.slice(0, length).join("")}…`;
    if (cyberText(candidate, style).width <= maxWidth) return candidate;
  }
  return characters.slice(0, 4).join("");
}

/**
 * 标签条下方的全片进度条：金色细线随播放推进，像游戏的主线进度。
 *
 * @param context - 舞台上下文。
 * @param ratio - 播放进度 0–1。
 * @returns 不返回值。
 */
export function drawRunProgress(context: CanvasRenderingContext2D, ratio: number, y = 0): void {
  context.fillStyle = "#ffc94d";
  context.fillRect(0, y, Math.round(480 * Math.max(0, Math.min(1, ratio))), 1);
}

/** 章节标签条在每章开头停留的时长与滑入滑出时长。 */
const hudHoldMs = 3_000;
const hudSlideMs = 250;
/** 成就收集后芯片槽继续显示的时长。 */
const chipLingerMs = 2_000;

/**
 * 绘制减负后的界面：章节标签条与署名只在每章开头滑入停留 3 秒；芯片槽只在收集成就前后出现；
 * 全片进度细线常驻，标签条在时贴在其下方，否则贴在画面顶边。
 *
 * @param context - 屏幕坐标上下文。
 * @param episode - 赛博规格。
 * @param chapter - 当前章节。
 * @param timeMs - 当前时间。
 * @param mode - 标签条显示方式：每章开头、一直显示或隐藏。
 * @returns 不返回值。
 */
export function drawHud(context: CanvasRenderingContext2D, episode: CyberEpisode, chapter: number, timeMs: number, mode: "auto" | "always" | "hidden" = "auto"): void {
  const start = episode.scenes.find((scene) => scene.chapter === chapter)?.startMs ?? 0;
  const age = timeMs - start;
  const timed = age < 0 || age > hudHoldMs ? 0 : Math.min(progress(age, 0, hudSlideMs), 1 - progress(age, hudHoldMs - hudSlideMs, hudSlideMs));
  const reveal = mode === "always" ? 1 : mode === "hidden" ? 0 : timed;
  if (reveal > 0) {
    context.save();
    context.translate(0, -Math.round(36 * (1 - reveal)));
    drawProcessTabs(context, episode.chapters, chapter, creditText(episode), timeMs);
    context.restore();
  }
  drawRunProgress(context, timeMs / episode.durationMs, reveal > 0 ? Math.round(16 - 36 * (1 - reveal)) : 0);
  const collectable = episode.beats.filter((beat) => beat.kind === "achievement" && beat.collect);
  const near = collectable.some((beat) => beat.kind === "achievement" && timeMs >= beat.atMs - 300
    && timeMs <= beat.atMs + chipFlyDelayMs + chipFlyMs + chipLingerMs);
  if (near) drawChipSlots(context, Math.min(5, collectable.length), collectedChips(episode, timeMs), timeMs);
}

/**
 * 右上角署名：按项目片头设置显示频道与标题、仅频道、仅标题、自定义文字（{频道}、{标题} 会被代入）或不显示；频道名为空时只显示标题。
 *
 * @param episode - 赛博规格（预览与导出时注入了项目片头设置）。
 * @returns 署名文字，可能为空。
 */
export function creditText(episode: CyberEpisode): string {
  const { channel, credit, creditText: custom } = episodeOpening(episode);
  if (credit === "none") return "";
  if (credit === "custom") return custom.replaceAll("{频道}", channel).replaceAll("{标题}", episode.title).trim();
  if (credit === "title" || !channel) return credit === "channel" ? "" : episode.title;
  return credit === "channel" ? channel : `${channel} · ${episode.title}`;
}
