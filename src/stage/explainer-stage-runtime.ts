import type { ExplainerEpisode } from "@foundation/contracts";
import { createCyberStageRuntime } from "./cyber/cyber-stage-runtime";
import { createPixelStageRuntime } from "./pixel-stage-runtime";

/** 像素讲解主题：v1 经典与 v2 赛博。 */
export type ExplainerTheme = "classic" | "cyber";

/** 与主题无关的舞台运行时；导出页与工作台预览共用。 */
export interface ExplainerStageRuntime {
  theme: ExplainerTheme;
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  load(episode: ExplainerEpisode, sources: Record<string, string>): Promise<void>;
  render(timeMs: number): void;
}

/**
 * 读取规格对应的主题。
 *
 * @param episode - 已校验的规格。
 * @returns 主题名称。
 */
export function themeOf(episode: ExplainerEpisode): ExplainerTheme {
  return episode.version === 2 ? "cyber" : "classic";
}

/**
 * 按主题在画布上创建舞台运行时；画布尺寸由主题决定。
 *
 * @param canvas - 目标画布。
 * @param theme - 主题。
 * @returns 舞台运行时，load 只接受同主题的规格。
 */
export function createExplainerStageRuntime(canvas: HTMLCanvasElement, theme: ExplainerTheme): ExplainerStageRuntime {
  if (theme === "cyber") {
    const runtime = createCyberStageRuntime(canvas);
    return { ...runtime, theme, load: (episode, sources) => runtime.load(requireTheme(episode, 2), sources) };
  }
  const runtime = createPixelStageRuntime(canvas);
  return { ...runtime, theme, load: (episode, sources) => runtime.load(requireTheme(episode, 1), sources) };
}

/**
 * 确认规格版本与运行时主题一致。
 *
 * @param episode - 规格。
 * @param version - 期望版本。
 * @returns 收窄后的规格。
 * @throws {Error} 版本不一致时抛出。
 */
function requireTheme<V extends 1 | 2>(episode: ExplainerEpisode, version: V): Extract<ExplainerEpisode, { version: V }> {
  if (episode.version !== version) throw new Error("规格主题与舞台不一致。");
  return episode as Extract<ExplainerEpisode, { version: V }>;
}
