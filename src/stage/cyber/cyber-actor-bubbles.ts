import type { CyberEmote } from "@foundation/contracts";
import { easeOutBack, progress } from "./cyber-motion";
import { cyberText } from "./cyber-text";

const ink = "#10121c";
const paper = "#eef3fb";

/** 图形表情的像素图与颜色；文字表情直接用字形。 */
const icons: Partial<Record<CyberEmote, { color: string; rows: string[] }>> = {
  heart: { color: "#ff4f7a", rows: [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."] },
  sweat: { color: "#6fc8ff", rows: ["...X...", "..XXX..", ".XXXXX.", ".XXXXX.", "..XXX.."] },
  anger: { color: "#ff4a4a", rows: ["XX...XX", "X.....X", ".......", "X.....X", "XX...XX"] },
  idea: { color: "#ffd84a", rows: ["..XXX..", ".XXXXX.", ".XXXXX.", "..XXX..", "..XXX..", "...X..."] },
};
const glyphs: Partial<Record<CyberEmote, { text: string; color: string }>> = {
  "!": { text: "!", color: "#e0414f" }, "?": { text: "?", color: ink }, "...": { text: "…", color: ink }, money: { text: "$", color: "#d99a1e" },
};

/**
 * 绘制头顶表情气泡：弹出、轻微上下浮动。
 *
 * @param context - 世界坐标上下文。
 * @param emote - 表情。
 * @param x - 气泡中心横坐标。
 * @param y - 气泡底部纵坐标。
 * @param ageMs - 表情已出现的时长。
 * @returns 不返回值。
 */
export function drawEmote(context: CanvasRenderingContext2D, emote: CyberEmote, x: number, y: number, ageMs: number): void {
  const scale = easeOutBack(progress(ageMs, 0, 180));
  if (scale <= 0) return;
  const bottom = Math.round(y - Math.round(Math.sin(ageMs / 160)));
  context.save();
  context.translate(Math.round(x), bottom);
  context.scale(scale, scale);
  context.fillStyle = ink;
  context.fillRect(-8, -15, 16, 13);
  context.fillRect(-4, -2, 3, 2);
  context.fillStyle = paper;
  context.fillRect(-7, -14, 14, 11);
  context.fillRect(-3, -3, 1, 1);
  const icon = icons[emote];
  if (icon) {
    context.fillStyle = icon.color;
    icon.rows.forEach((row, rowIndex) => [...row].forEach((cell, column) => {
      if (cell === "X") context.fillRect(-3.5 + column, -12.5 + rowIndex + (6 - icon.rows.length) / 2, 1, 1);
    }));
  } else {
    const glyph = glyphs[emote]!;
    const sprite = cyberText(glyph.text, { font: "mono", size: 10, color: glyph.color, outline: null });
    context.drawImage(sprite, -Math.round(sprite.width / 2), -16);
  }
  context.restore();
}

/**
 * 绘制台词气泡：文字逐字出现，气泡尾巴指向说话人，横向不超出画面。
 *
 * @param context - 世界坐标上下文。
 * @param text - 台词。
 * @param x - 说话人横坐标。
 * @param bottom - 气泡尾巴尖的纵坐标。
 * @param ageMs - 台词已出现的时长。
 * @returns 不返回值。
 */
export function drawSpeech(context: CanvasRenderingContext2D, text: string, x: number, bottom: number, ageMs: number): void {
  const characters = [...text];
  const shown = characters.slice(0, Math.min(characters.length, 1 + Math.floor(ageMs / 45))).join("");
  const full = cyberText(text, { font: "sans", size: 10, color: ink, outline: null });
  const sprite = cyberText(shown, { font: "sans", size: 10, color: ink, outline: null });
  const width = full.width + 8;
  const height = full.height + 4;
  const left = Math.round(Math.min(476 - width, Math.max(4, x - width / 2)));
  const top = Math.round(bottom - 4 - height);
  const scale = easeOutBack(progress(ageMs, 0, 160));
  context.save();
  context.translate(Math.round(x), Math.round(bottom));
  context.scale(scale, scale);
  context.translate(-Math.round(x), -Math.round(bottom));
  context.fillStyle = ink;
  context.fillRect(left - 1, top - 1, width + 2, height + 2);
  context.fillRect(Math.round(x) - 2, top + height, 4, 3);
  context.fillStyle = paper;
  context.fillRect(left, top, width, height);
  context.fillRect(Math.round(x) - 1, top + height, 2, 2);
  context.drawImage(sprite, left + 4, top + 1);
  context.restore();
}
