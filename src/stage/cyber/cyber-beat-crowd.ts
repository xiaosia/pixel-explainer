import type { CyberCrowdBeat, CyberCrowdMood } from "@foundation/contracts";
import { cyberColors, hash } from "./cyber-palette";

const body = "#06070d";
const toneColors = { cyan: cyberColors.cyan, orange: cyberColors.orange, green: cyberColors.green, red: cyberColors.red, white: cyberColors.white };
/** 每排的美术像素尺寸与前后排间距：前排大、后排小。 */
const rowSize = [1.5, 1.5, 1] as const;
const rowGap = 9;
const runSpeed = 95;

/**
 * 绘制人群：多排剪影小人，按情绪欢呼、慌乱、低头或成群跑过；后排先画。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 人群节拍。
 * @param timeMs - 全片时间。
 * @returns 不返回值。
 */
export function drawCrowdWorld(context: CanvasRenderingContext2D, beat: CyberCrowdBeat, timeMs: number): void {
  const current = beat.moods.filter((item) => item.atMs <= timeMs).at(-1) ?? beat.moods[0]!;
  const age = timeMs - current.atMs;
  const perRow = Math.ceil(beat.count / beat.rows);
  for (let row = beat.rows - 1; row >= 0; row -= 1) {
    const size = rowSize[row] ?? 1;
    const ground = beat.ground - row * rowGap;
    for (let index = 0; index < perRow && row * perRow + index < beat.count; index += 1) {
      const seed = hash(row * 97 + index, beat.startMs % 1_000);
      const spacing = (beat.x1 - beat.x0) / perRow;
      let x = beat.x0 + spacing * (index + 0.5) + (row % 2 ? spacing / 2 : 0) + (seed - 0.5) * spacing * 0.5;
      if (current.mood === "run-left" || current.mood === "run-right") {
        x += (current.mood === "run-left" ? -1 : 1) * runSpeed * Math.max(0, age - seed * 300) / 1_000;
      }
      drawFigure(context, x, ground, size, row, current.mood, timeMs + seed * 1_000, seed, toneColors[current.mood === "panic" ? "red" : beat.tone]);
    }
  }
}

/**
 * 绘制一个剪影小人：头、身体、双腿、双臂，头顶与肩部一像素轮廓光。
 *
 * @returns 不返回值。
 */
function drawFigure(context: CanvasRenderingContext2D, x: number, ground: number, size: number, row: number, mood: CyberCrowdMood,
  phaseMs: number, seed: number, rim: string): void {
  const beat = Math.floor(phaseMs / (mood === "panic" ? 90 : 240)) % 2;
  const running = mood === "run-left" || mood === "run-right";
  const lift = mood === "cheer" ? beat * 2 : mood === "idle" ? Math.floor(phaseMs / 900) % 2 : 0;
  const jitter = mood === "panic" ? (hash(Math.floor(phaseMs / 90), seed * 1_000) > 0.5 ? 1 : -1) : 0;
  const left = Math.round((x + jitter - 4 * size) * 2) / 2;
  const top = Math.round((ground - 14 * size - lift) * 2) / 2;
  const cell = (column: number, line: number, width: number, height: number, color = body) => {
    context.fillStyle = color;
    context.fillRect(left + column * size, top + line * size, width * size, height * size);
  };
  const drop = mood === "sad" ? 1 : 0;
  cell(3, drop, 3, 3);
  cell(2, 4, 5, 5);
  if (running) { cell(beat ? 2 : 3, 9, 2, 5); cell(beat ? 5 : 4, 9, 2, 5); }
  else { cell(2, 9, 2, 5); cell(5, 9, 2, 5); }
  const armsUp = mood === "cheer" ? (beat ? 2 : 1) : mood === "panic" ? 2 : 0;
  if (armsUp === 2) { cell(1, 0, 1, 5); cell(7, 0, 1, 5); }
  else if (armsUp === 1) { cell(1, 4, 1, 4); cell(7, 0, 1, 5); }
  else { cell(1, 4, 1, 5); cell(7, 4, 1, 5); }
  if (row < 2) {
    cell(3, drop, 3, 1, rim);
    cell(6, 4, 1, 1, rim);
  }
}
