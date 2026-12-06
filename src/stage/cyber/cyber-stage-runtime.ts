import { cyberStageScale, type CyberEpisode } from "@foundation/contracts";
import { preloadAtmosphereTextures } from "./cyber-atmosphere-texture";
import { fallbackCyberBackground, pixelateCyberBackground, type CyberBackground } from "./cyber-palette";
import { buildPropSprite, placeholderSprite } from "./cyber-prop-sprite";
import { renderCyberScene, type CyberSceneAssets } from "./cyber-scene";
import { atlasImage, decodeAtlas, registerAtlas } from "./cyber-sprite-figure";

/** 赛博舞台用到的字体，加载时预取，避免首帧回退字体。 */
const fonts = ["800 20px \"Noto Sans SC\"", "12px \"Noto Sans SC\"", "18px \"Noto Sans SC\"", "12px \"Geist Mono\"", "16px \"Geist Mono\"", "24px \"Geist Mono\""];

/** 绑定到一块画布的赛博舞台。 */
export interface CyberStageRuntime {
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  load(episode: CyberEpisode, sources: Record<string, string>): Promise<void>;
  render(timeMs: number): void;
}

/**
 * 在画布上创建赛博舞台运行时：960×540 合成，背景与道具按资产 ID 只加工一次（多次载入间复用），角色图集登记后供图片角色取帧。
 *
 * @param canvas - 目标画布。
 * @returns 可加载规格并按时间绘制的舞台。
 */
export function createCyberStageRuntime(canvas: HTMLCanvasElement): CyberStageRuntime {
  const width = 480 * cyberStageScale;
  const height = 270 * cyberStageScale;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true, alpha: false })!;
  let loaded: { episode: CyberEpisode; assets: CyberSceneAssets } | null = null;
  const pixelated = new Map<string, CyberBackground>();
  const propSprites = new Map<string, HTMLCanvasElement>();
  return {
    context,
    width,
    height,
    load: async (episode, sources) => {
      await Promise.all(fonts.map((font) => document.fonts.load(font, "复利 ACCESS 0123")));
      await document.fonts.ready;
      await preloadAtmosphereTextures(episode.atmospheres);
      const fallback = fallbackCyberBackground();
      const backgrounds = new Map<string, CyberBackground>();
      for (const id of new Set(episode.scenes.map((scene) => scene.backgroundAssetId))) {
        if (!id) continue;
        if (!pixelated.has(id)) {
          const image = await tryDecode(sources[id]);
          if (image) pixelated.set(id, pixelateCyberBackground(image));
        }
        const background = pixelated.get(id);
        if (background) backgrounds.set(id, background);
      }
      const placeholder = placeholderSprite();
      const props = new Map<string, HTMLCanvasElement>();
      const entries = episode.props.flatMap((prop) => [[prop.id, prop.assetId] as const,
        ...(prop.states ?? []).map((state) => [`${prop.id}#${state.id}`, state.assetId] as const)]);
      for (const [key, assetId] of entries) {
        if (!assetId) continue;
        if (!propSprites.has(assetId)) {
          const image = await tryDecode(sources[assetId]);
          if (image) propSprites.set(assetId, buildPropSprite(image));
        }
        const sprite = propSprites.get(assetId);
        if (sprite) props.set(key, sprite);
      }
      for (const character of episode.cast) {
        const body = character.figure?.body;
        const source = body?.kind === "sprite" ? sources[body.atlasAssetId] : undefined;
        if (body?.kind !== "sprite" || !source || atlasImage(body.atlasAssetId)) continue;
        try { registerAtlas(body.atlasAssetId, await decodeAtlas(source)); }
        catch { /* 沿用已登记的图集；都没有时该角色退回骨架，导出页会拒绝 */ }
      }
      loaded = { episode, assets: { backgroundOf: (scene) => backgrounds.get(scene.backgroundAssetId ?? "") ?? fallback,
        propSprite: (propId, stateId) => (stateId ? props.get(`${propId}#${stateId}`) : undefined) ?? props.get(propId) ?? placeholder } };
      renderCyberScene(context, episode, loaded.assets, 0);
    },
    render: (timeMs) => {
      if (!loaded) throw new Error("赛博舞台尚未加载规格。");
      renderCyberScene(context, loaded.episode, loaded.assets, timeMs);
    },
  };
}

/**
 * 解码图片地址；地址缺失或已失效（例如页面切走后临时地址被释放）时返回 null，由调用方使用兜底素材。
 *
 * @param source - 图片地址。
 * @returns 已解码的图片或 null。
 */
async function tryDecode(source: string | undefined): Promise<HTMLImageElement | null> {
  if (!source) return null;
  try { return await decode(source); }
  catch { return null; }
}

/**
 * 解码图片地址。
 *
 * @param source - data URL 或 blob URL。
 * @returns 已解码的图片。
 * @throws {Error} 图片无法解码时抛出。
 */
async function decode(source: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}
