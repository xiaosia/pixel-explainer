import type { SceneLight } from "./cyber-light-analysis";
import { canvas, hash } from "./cyber-palette";

/** 一张背景配套的光照图层：泛光、光锥与按距光源远近变暗的遮罩，均与背景同尺寸。 */
export interface LightLayers {
  light: SceneLight;
  bloom: HTMLCanvasElement;
  cone: HTMLCanvasElement | null;
  shade: HTMLCanvasElement;
}

const css = (color: readonly number[], alpha: number) => `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;

/**
 * 为一张背景预先生成光照图层（只在载入时生成一次，之后每帧直接贴图，保证逐帧一致）。
 *
 * @param small - 背景小图（量化后）。
 * @param scale - 放大倍数。
 * @param light - 主光。
 * @returns 光照图层。
 */
export function buildLightLayers(small: HTMLCanvasElement, scale: number, light: SceneLight): LightLayers {
  const width = small.width * scale;
  const height = small.height * scale;
  const bright = canvas(small.width, small.height);
  const brightContext = bright.getContext("2d", { willReadFrequently: true })!;
  brightContext.drawImage(small, 0, 0);
  const pixels = brightContext.getImageData(0, 0, small.width, small.height);
  for (let index = 0; index < pixels.data.length; index += 4) {
    const luma = 0.3 * pixels.data[index]! + 0.59 * pixels.data[index + 1]! + 0.11 * pixels.data[index + 2]!;
    if (luma < 150) pixels.data[index + 3] = 0;
  }
  brightContext.putImageData(pixels, 0, 0);
  const bloom = canvas(width, height);
  const bloomContext = bloom.getContext("2d")!;
  bloomContext.filter = "blur(6px)";
  bloomContext.drawImage(bright, 0, 0, width, height);
  const shade = canvas(width, height);
  const shadeContext = shade.getContext("2d")!;
  const lx = light.x + 12;
  const ly = light.y + 7;
  const falloff = shadeContext.createRadialGradient(lx, ly, 60, lx, ly, Math.max(width, height) * 0.85);
  falloff.addColorStop(0, "rgba(3, 4, 10, 0)");
  falloff.addColorStop(0.45, "rgba(3, 4, 10, 0.28)");
  falloff.addColorStop(1, "rgba(3, 4, 10, 0.68)");
  shadeContext.fillStyle = falloff;
  shadeContext.fillRect(0, 0, width, height);
  return { light, bloom, shade, cone: ly < height * 0.5 ? buildCone(width, height, lx, ly, light.color) : null };
}

/**
 * 光锥：从光源向下张开的梯形，上亮下透明，并做轻度模糊。
 *
 * @returns 光锥画布。
 */
function buildCone(width: number, height: number, lx: number, ly: number, color: readonly number[]): HTMLCanvasElement {
  const cone = canvas(width, height);
  const context = cone.getContext("2d")!;
  context.filter = "blur(3px)";
  const gradient = context.createLinearGradient(0, ly, 0, Math.min(height, ly + 230));
  gradient.addColorStop(0, css(color, 0.42));
  gradient.addColorStop(1, css(color, 0));
  context.fillStyle = gradient;
  context.beginPath();
  context.moveTo(lx - 6, ly);
  context.lineTo(lx + 6, ly);
  context.lineTo(lx + 110, ly + 230);
  context.lineTo(lx - 110, ly + 230);
  context.closePath();
  context.fill();
  return cone;
}

/**
 * 世界层第一遍光照：在背景上叠加泛光（与背景一起随镜头移动）。
 *
 * @param context - 世界坐标上下文。
 * @param layers - 光照图层。
 * @param origin - 背景左上角。
 * @param strength - 泛光强度 0–1。
 * @returns 不返回值。
 */
export function drawBloom(context: CanvasRenderingContext2D, layers: LightLayers, origin: { x: number; y: number }, strength = 0.55): void {
  if (strength <= 0) return;
  context.save();
  smooth(context);
  context.globalCompositeOperation = "lighter";
  context.globalAlpha = strength;
  context.drawImage(layers.bloom, origin.x, origin.y);
  context.restore();
}

/**
 * 世界层光照：带颜色的光锥提亮场景（在角色之前画，角色不被染色），按离光源远近的压暗只改明暗、不改色相，最后盖在整个世界上。
 *
 * @param context - 世界坐标上下文。
 * @param layers - 光照图层。
 * @param origin - 背景左上角。
 * @param shade - 明暗强度 0–1。
 * @param part - 只画光锥（cone）、只画压暗（shade），缺省两者都画。
 * @returns 不返回值。
 */
export function drawSceneLight(context: CanvasRenderingContext2D, layers: LightLayers, origin: { x: number; y: number }, shade = 1,
  part: "cone" | "shade" | "all" = "all"): void {
  context.save();
  smooth(context);
  if (layers.cone && part !== "shade") {
    context.globalCompositeOperation = "lighter";
    context.globalAlpha = 0.7;
    context.drawImage(layers.cone, origin.x, origin.y);
  }
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = shade;
  if (shade > 0 && part !== "cone") context.drawImage(layers.shade, origin.x, origin.y);
  context.restore();
}

let vignette: HTMLCanvasElement | null = null;
const bokehSprites = new Map<string, HTMLCanvasElement>();

/**
 * 屏幕层：暗角，以及按场景种子摆放在画面边缘的前景虚化光斑（随镜头反向轻微视差）。
 *
 * @param context - 屏幕坐标上下文。
 * @param light - 主光。
 * @param seed - 场景种子。
 * @param cameraX - 当前镜头横坐标。
 * @param bokeh - 是否绘制虚化光斑（暗角总是绘制）。
 * @returns 不返回值。
 */
export function drawLensLayer(context: CanvasRenderingContext2D, light: SceneLight, seed: number, cameraX: number, bokeh = true): void {
  const sprite = bokehSprite(light.color);
  context.save();
  smooth(context);
  context.globalCompositeOperation = "lighter";
  for (let index = 0; bokeh && index < 4; index += 1) {
    const corner = index % 2 === 0 ? -1 : 1;
    const x = 240 + corner * (190 + hash(seed, index) * 60) - (cameraX - 240) * 0.4;
    const y = index < 2 ? 230 + hash(seed, index + 9) * 40 : 10 + hash(seed, index + 9) * 50;
    const size = 26 + hash(seed, index + 19) * 34;
    context.globalAlpha = 0.35 + hash(seed, index + 29) * 0.3;
    context.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  }
  vignette ??= buildVignette();
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
  context.drawImage(vignette, 0, 0, 480, 270);
  context.restore();
}

/**
 * 打开双线性插值：光照、辉光、暗角这类柔和图层按设备分辨率平滑放大，不跟着美术一起变成像素块。
 * 调用方负责 save/restore。
 *
 * @param context - 舞台上下文。
 * @returns 不返回值。
 */
export function smooth(context: CanvasRenderingContext2D): void {
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
}

/** 虚化光斑贴图：中心半透明光色向外淡出。 */
function bokehSprite(color: readonly number[]): HTMLCanvasElement {
  const key = color.join(",");
  const cached = bokehSprites.get(key);
  if (cached) return cached;
  const sprite = canvas(64, 64);
  const context = sprite.getContext("2d")!;
  const gradient = context.createRadialGradient(32, 32, 4, 32, 32, 32);
  gradient.addColorStop(0, css(color, 0.5));
  gradient.addColorStop(0.7, css(color, 0.25));
  gradient.addColorStop(1, css(color, 0));
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  bokehSprites.set(key, sprite);
  return sprite;
}

/** 平滑暗角：中心透明，四角压暗；按舞台设备分辨率生成，避免放大后出现色阶。 */
function buildVignette(): HTMLCanvasElement {
  const element = canvas(960, 540);
  const context = element.getContext("2d")!;
  context.scale(2, 2);
  const gradient = context.createRadialGradient(240, 135, 120, 240, 135, 300);
  gradient.addColorStop(0, "rgba(2, 3, 8, 0)");
  gradient.addColorStop(1, "rgba(2, 3, 8, 0.72)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 480, 270);
  return element;
}
