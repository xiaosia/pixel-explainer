import { canvas } from "./cyber-palette";

/** 透明度阈值：低于它的像素视为背景，避免缩小后留下半透明毛边。 */
const alphaCut = 110;
/** 图片角色与道具贴图共用的外描边颜色：纯黑。 */
export const spriteOutline = [0, 0, 0] as const;

/**
 * 把高清角色帧压成粗像素画：按比例缩到每格一个美术像素，透明度二值化，再在主体外围补一圈深色描边，
 * 让图片角色与道具、背景落在同一套像素网格上，放大后边缘清楚，不再发糊。
 *
 * @param frame - 从图集裁出的单帧（高清原图尺寸）。
 * @param ratio - 缩放比例，即每个原图像素对应多少个美术像素（小于 1）。
 * @returns 四周各留 1 格描边空间的像素帧。
 */
export function pixelateFrame(frame: HTMLCanvasElement, ratio: number): HTMLCanvasElement {
  const width = Math.max(1, Math.round(frame.width * ratio));
  const height = Math.max(1, Math.round(frame.height * ratio));
  const art = canvas(width + 2, height + 2);
  const context = art.getContext("2d", { willReadFrequently: true })!;
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(frame, 1, 1, width, height);
  const image = context.getImageData(0, 0, art.width, art.height);
  const { data } = image;
  const solid = new Uint8Array(art.width * art.height);
  for (let pixel = 0; pixel < solid.length; pixel += 1) {
    const index = pixel * 4;
    if (data[index + 3]! < alphaCut) { data[index + 3] = 0; continue; }
    solid[pixel] = 1;
    data[index + 3] = 255;
  }
  for (let pixel = 0; pixel < solid.length; pixel += 1) {
    if (solid[pixel]) continue;
    const x = pixel % art.width;
    const touches = (x > 0 && solid[pixel - 1]) || (x < art.width - 1 && solid[pixel + 1])
      || (pixel >= art.width && solid[pixel - art.width]) || (pixel < art.width * (art.height - 1) && solid[pixel + art.width]);
    if (touches) data.set([...spriteOutline, 255], pixel * 4);
  }
  context.putImageData(image, 0, 0);
  return art;
}
