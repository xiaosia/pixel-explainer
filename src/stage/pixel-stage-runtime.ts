import { pixelStageHeight, pixelStageWidth, type PixelEpisode } from "@foundation/contracts";
import { drawStudioBackground, pixelateBackground } from "./pixel-background";
import { renderPixelScene } from "./pixel-scene";

/** 舞台用到的字号，加载时预先取字体，避免首帧回退字体。 */
const fontSizes = [12, 14, 16];

/** 绑定到一块画布的像素舞台；导出页与工作台预览共用。 */
export interface PixelStageRuntime {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  load(episode: PixelEpisode, sources: Record<string, string>): Promise<void>;
  render(timeMs: number): void;
}

/**
 * 在画布上创建像素舞台运行时。
 *
 * @param canvas - 目标画布，尺寸会被设为舞台逻辑分辨率。
 * @returns 可加载规格并按时间绘制的舞台。
 */
export function createPixelStageRuntime(canvas: HTMLCanvasElement): PixelStageRuntime {
  canvas.width = pixelStageWidth;
  canvas.height = pixelStageHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true, alpha: false })!;
  let loaded: { episode: PixelEpisode; background: HTMLCanvasElement } | null = null;
  return {
    context,
    width: pixelStageWidth,
    height: pixelStageHeight,
    load: async (episode, sources) => {
      const backgroundSource = episode.background.assetId ? sources[episode.background.assetId] ?? null : null;
      await Promise.all(fontSizes.map((size) => document.fonts.load(`${size}px "Noto Sans SC"`, "讲解字幕")));
      await document.fonts.ready;
      const background = backgroundSource
        ? pixelateBackground(await decodeImage(backgroundSource), pixelStageWidth, pixelStageHeight, episode.palette)
        : drawStudioBackground(pixelStageWidth, pixelStageHeight, episode.palette);
      loaded = { episode, background };
    },
    render: (timeMs) => {
      if (!loaded) throw new Error("像素舞台尚未加载规格。");
      renderPixelScene(context, loaded.episode, loaded.background, timeMs);
    },
  };
}

/**
 * 解码图片地址。
 *
 * @param source - data URL 或受控资产 URL。
 * @returns 已解码的图片元素。
 * @throws {Error} 图片无法解码时抛出。
 */
async function decodeImage(source: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}
