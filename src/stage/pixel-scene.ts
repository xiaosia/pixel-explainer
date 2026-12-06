import type { PixelBeat, PixelEpisode } from "@foundation/contracts";
import { animationStep, beatPresence, isWithinSpans } from "@foundation/pixel-explainer";
import { drawBarChart } from "./pixel-bar-chart";
import { drawCard } from "./pixel-card";
import { characterSprite } from "./pixel-character";
import { ditherRect } from "./pixel-dither";
import { drawSubtitle } from "./pixel-subtitle";
import { drawPixelText } from "./pixel-text";

type BeatPainter = (context: CanvasRenderingContext2D, beat: PixelBeat, episode: PixelEpisode,
  elapsedMs: number, presence: number) => void;

/** 组件类型到绘制函数的映射；与校验表一一对应。 */
const beatPainters: Record<PixelBeat["component"], BeatPainter> = {
  card: (context, beat, episode, elapsed, presence) =>
    drawCard(context, beat.data as Extract<PixelBeat, { component: "card" }>["data"], episode.palette, elapsed, presence),
  "bar-chart": (context, beat, episode, elapsed, presence) =>
    drawBarChart(context, beat.data as Extract<PixelBeat, { component: "bar-chart" }>["data"],
      episode.palette, elapsed, presence),
};

/** 人物脚底在舞台上的位置。 */
const characterFeet = { x: 40, y: 226 } as const;

/**
 * 绘制某一时刻的完整画面；输出只由单期规格、已加载背景和时间决定。
 *
 * @param context - 舞台上下文。
 * @param episode - 已校验的单期规格。
 * @param background - 加载时生成的像素背景。
 * @param timeMs - 当前时间。
 * @returns 不返回值。
 */
export function renderPixelScene(context: CanvasRenderingContext2D, episode: PixelEpisode,
  background: HTMLCanvasElement, timeMs: number): void {
  const { width } = context.canvas;
  context.imageSmoothingEnabled = false;
  context.drawImage(background, 0, 0);
  const active = episode.beats.filter((beat) => beatPresence(timeMs, beat.startMs, beat.endMs) > 0);
  drawCharacter(context, episode, timeMs, active.length > 0);
  for (const beat of active) {
    beatPainters[beat.component](context, beat, episode, timeMs - beat.startMs,
      beatPresence(timeMs, beat.startMs, beat.endMs));
  }
  drawSubtitle(context, episode.subtitles, episode.palette, timeMs, width);
  drawTitle(context, episode, timeMs);
}

/**
 * 绘制讲解人物：每 3 秒眨眼一次，说话时逐格开合嘴，组件在场时抬手指向。
 *
 * @param context - 舞台上下文。
 * @param episode - 单期规格。
 * @param timeMs - 当前时间。
 * @param pointing - 是否有组件在场。
 * @returns 不返回值。
 */
function drawCharacter(context: CanvasRenderingContext2D, episode: PixelEpisode, timeMs: number,
  pointing: boolean): void {
  const talking = isWithinSpans(timeMs, episode.speech);
  const sprite = characterSprite(episode.character, {
    blink: timeMs % 3_000 >= 2_860,
    mouthOpen: talking && animationStep(timeMs, 110) % 3 !== 2,
    pointing,
  });
  const bob = animationStep(timeMs, talking ? 220 : 600) % 2;
  ditherRect(context, characterFeet.x + 9, characterFeet.y - 4, sprite.width - 30, 5, "#0b0d18");
  context.drawImage(sprite, characterFeet.x, characterFeet.y - sprite.height + bob);
}

/**
 * 绘制左上角标题牌与底部进度条。
 *
 * @param context - 舞台上下文。
 * @param episode - 单期规格。
 * @param timeMs - 当前时间。
 * @returns 不返回值。
 */
function drawTitle(context: CanvasRenderingContext2D, episode: PixelEpisode, timeMs: number): void {
  const textWidth = drawPixelText(context, episode.title, 10, 5,
    { size: 14, color: episode.palette.keyword, outline: "#0b0d18" });
  context.fillStyle = episode.palette.accent;
  context.fillRect(10, 24, textWidth, 1);
  const { width, height } = context.canvas;
  context.fillStyle = "#0b0d18";
  context.fillRect(0, height - 3, width, 3);
  context.fillStyle = episode.palette.accent;
  context.fillRect(0, height - 2, Math.round(width * Math.min(1, timeMs / episode.durationMs)), 2);
}
