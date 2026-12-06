import type { PixelSubtitle } from "@foundation/contracts";

/** 单条字幕的目标最大字数（校验上限为 22）。 */
const maxChars = 18;

/**
 * 把一句口播切成若干条单行字幕：优先在标点处断开，超长分句再按字数硬切；时间按字数比例分配。
 *
 * @param text - 口播文字。
 * @param keywords - 该句的关键词。
 * @param startMs - 该句配音开始时间。
 * @param endMs - 该句配音结束时间。
 * @returns 首尾相接、不重叠的字幕。
 */
export function splitLineSubtitles(text: string, keywords: readonly string[], startMs: number, endMs: number): PixelSubtitle[] {
  const chunks = packClauses(clauses(text));
  const total = chunks.reduce((sum, chunk) => sum + [...chunk].length, 0) || 1;
  let cursor = startMs;
  return chunks.map((chunk, index) => {
    const last = index === chunks.length - 1;
    const end = last ? endMs : Math.round(cursor + (endMs - startMs) * [...chunk].length / total);
    const subtitle = { startMs: cursor, endMs: Math.max(cursor + 1, end), text: chunk, keywords: keywords.filter((word) => chunk.includes(word)).slice(0, 4) };
    cursor = subtitle.endMs;
    return subtitle;
  });
}

/**
 * 按标点把文字切成分句，标点留在前一分句末尾。
 *
 * @param text - 原文。
 * @returns 分句。
 */
function clauses(text: string): string[] {
  return text.replace(/\s+/gu, " ").trim().split(/(?<=[，。！？；、,.!?;：:])/u).map((item) => item.trim()).filter(Boolean);
}

/**
 * 把分句贪心装入不超过 maxChars 的字幕，超长分句硬切。
 *
 * @param parts - 分句。
 * @returns 字幕文字。
 */
function packClauses(parts: string[]): string[] {
  const chunks: string[] = [];
  let current = "";
  for (const part of parts.flatMap(hardSplit)) {
    if (current && [...current].length + [...part].length > maxChars) { chunks.push(current); current = ""; }
    current += part;
  }
  if (current) chunks.push(current);
  return chunks.map((chunk) => chunk.replace(/[。，、；,;]+$/u, "") || chunk);
}

/**
 * 把超长分句按 maxChars 硬切。
 *
 * @param part - 分句。
 * @returns 不超过 maxChars 的片段。
 */
function hardSplit(part: string): string[] {
  const characters = [...part];
  if (characters.length <= maxChars) return [part];
  return Array.from({ length: Math.ceil(characters.length / maxChars) }, (_, index) =>
    characters.slice(index * maxChars, (index + 1) * maxChars).join(""));
}
