import type { AtmosphereTextureLayer, PixelAtmosphere } from "@foundation/contracts";

type Context = CanvasRenderingContext2D;

/** 世界坐标里的舞台尺寸。 */
const stageWidth = 480;
const stageHeight = 270;
/** 最多缓存的贴图数，超出时丢弃最早的。 */
const capacity = 24;
const images = new Map<string, HTMLImageElement>();

const compositeOf: Record<AtmosphereTextureLayer["blend"], GlobalCompositeOperation> = {
  screen: "screen", add: "lighter", "soft-light": "soft-light", normal: "source-over",
};

/**
 * 解码光效里全部贴图图层的图片。预览与导出画第一帧之前都要先调用，保证每一帧画面只由时间决定。
 *
 * @param atmospheres - 规格里带的库光效，或预览中的单个光效。
 * @returns 全部解码完成后结束；解码失败的贴图被跳过，不画这一层。
 */
export async function preloadAtmosphereTextures(atmospheres: readonly PixelAtmosphere[] | undefined): Promise<void> {
  const sources = new Set<string>();
  for (const atmosphere of atmospheres ?? []) for (const layer of atmosphere.layers) if (layer.kind === "texture" && layer.src) sources.add(layer.src);
  await Promise.all([...sources].filter((source) => !images.has(source)).map(async (source) => {
    const image = new Image();
    image.src = source;
    try { await image.decode(); } catch { return; }
    images.set(source, image);
    while (images.size > capacity) images.delete(images.keys().next().value as string);
  }));
}

/**
 * 画一个贴图图层：图片按“铺满”方式放大后居中，再随时间在放大出来的余量里缓缓摆动，没有接缝；
 * 图片还没有、没解码或强度为 0 时不画。
 *
 * @param context - 世界坐标上下文。
 * @param layer - 贴图图层。
 * @param timeMs - 当前时间。
 * @returns 不返回值。
 */
export function drawTexture(context: Context, layer: AtmosphereTextureLayer, timeMs: number): void {
  const image = layer.src ? images.get(layer.src) : undefined;
  if (!image || layer.strength <= 0) return;
  const cover = Math.max(stageWidth / image.naturalWidth, stageHeight / image.naturalHeight) * layer.scale;
  const width = image.naturalWidth * cover;
  const height = image.naturalHeight * cover;
  const swayX = Math.min(layer.swayX, (width - stageWidth) / 2);
  const swayY = Math.min(layer.swayY, (height - stageHeight) / 2);
  const x = (stageWidth - width) / 2 + Math.sin(timeMs / 4_100) * swayX;
  const y = (stageHeight - height) / 2 + Math.cos(timeMs / 5_300) * swayY;
  context.save();
  context.globalAlpha = layer.strength;
  context.globalCompositeOperation = compositeOf[layer.blend];
  context.imageSmoothingEnabled = true;
  context.drawImage(image, x, y, width, height);
  context.restore();
}
