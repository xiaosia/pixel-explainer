import { proceduralStageGlobal, type ProceduralStageApi } from "@foundation/contracts";
import { readExplainerEpisode } from "@foundation/pixel-explainer";
import "../styles/fonts.css";
import { atlasImage } from "./cyber/cyber-sprite-figure";
import { createExplainerStageRuntime, themeOf, type ExplainerStageRuntime } from "./explainer-stage-runtime";

const canvas = document.getElementById("stage") as HTMLCanvasElement;
let stage: ExplainerStageRuntime | null = null;

/**
 * 校验规格、按主题创建舞台并加载背景。
 *
 * @param scene - 未信任的像素讲解规格（v1 经典或 v2 赛博）。
 * @param images - 按资产 ID 索引的图片 data URL。
 * @returns 舞台像素尺寸。
 * @throws {Error} 规格不合法、字体或背景图片无法加载时抛出。
 */
async function load(scene: unknown, images: Record<string, string>) {
  const episode = readExplainerEpisode(scene);
  stage = createExplainerStageRuntime(canvas, themeOf(episode));
  await stage.load(episode, images);
  const missing = episode.version === 2 ? episode.cast.filter((character) =>
    character.figure?.body.kind === "sprite" && !atlasImage(character.figure.body.atlasAssetId)) : [];
  if (missing.length) throw new Error(`角色图集无法解码：${missing.map((character) => character.name).join("、")}，请重新合成。`);
  return { width: stage.width, height: stage.height };
}

/**
 * 绘制一帧并读出 RGBA 像素。
 *
 * @param timeMs - 当前毫秒。
 * @returns 舞台尺寸的 RGBA 像素。
 * @throws {Error} 尚未加载规格时抛出。
 */
function frame(timeMs: number): Uint8Array {
  if (!stage) throw new Error("像素舞台尚未加载规格。");
  stage.render(timeMs);
  const pixels = stage.context.getImageData(0, 0, stage.width, stage.height).data;
  return new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
}

const api: ProceduralStageApi = { load, frame };
(window as unknown as Record<string, unknown>)[proceduralStageGlobal] = api;
