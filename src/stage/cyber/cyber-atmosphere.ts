import type { AtmosphereLayer, CyberEpisode, PixelAtmosphere } from "@foundation/contracts";
import { builtinAtmospheres } from "@foundation/pixel-explainer";
import { drawFog, drawRays } from "./cyber-atmosphere-light";
import { drawDigital, drawDust, drawEmbers, drawFireflies, drawSnow } from "./cyber-atmosphere-particles";
import { drawTexture } from "./cyber-atmosphere-texture";
import { drawFlicker, drawGrade, drawGrain, drawScanlines, drawVignette } from "./cyber-atmosphere-screen";
import { drawParticles, drawRain } from "./cyber-effects";

type Context = CanvasRenderingContext2D;

/** 画在人物后面的图层：粒子、光线、雾，以及会改色相的调色与彩色闪烁（只染场景，角色保持自己的颜色）。 */
const backKinds = new Set<AtmosphereLayer["kind"]>(["rain", "motes", "snow", "dust", "fireflies", "embers", "digital", "rays", "fog", "grade", "flicker"]);

/**
 * 图层是否画在人物后面：贴图图层由自己的 place 决定。
 *
 * @param layer - 图层。
 * @returns 画在人物后面时为 true。
 */
function isBack(layer: AtmosphereLayer): boolean {
  return layer.kind === "texture" ? layer.place === "behind" : backKinds.has(layer.kind);
}

/**
 * 按场景的氛围光效编号找到光效：规格里带的库光效优先，其次是内置光效；编号为 none、空或找不到时没有光效。
 *
 * @param episode - 赛博规格。
 * @param id - 场景的氛围光效编号。
 * @returns 光效；没有时为 null。
 */
export function atmosphereOf(episode: CyberEpisode, id: string): PixelAtmosphere | null {
  if (!id || id === "none") return null;
  return (episode.atmospheres ?? []).find((item) => item.id === id) ?? builtinAtmospheres.find((item) => item.id === id) ?? null;
}

/**
 * 画一个图层。
 *
 * @param context - 舞台上下文。
 * @param layer - 图层。
 * @param timeMs - 当前时间。
 * @param seed - 场景种子。
 * @returns 不返回值。
 */
function drawLayer(context: Context, layer: AtmosphereLayer, timeMs: number, seed: number): void {
  switch (layer.kind) {
    case "rain": drawRain(context, timeMs, Math.round(90 * layer.strength)); break;
    case "motes": drawParticles(context, timeMs); break;
    case "snow": drawSnow(context, timeMs, seed, layer.count, layer.tone); break;
    case "dust": drawDust(context, timeMs, seed, layer.count, layer.tone); break;
    case "fireflies": drawFireflies(context, timeMs, seed, layer.count, layer.tone); break;
    case "embers": drawEmbers(context, timeMs, seed, layer.count, layer.tone); break;
    case "digital": drawDigital(context, timeMs, seed, layer.count, layer.tone); break;
    case "rays": drawRays(context, timeMs, seed, layer.count, layer.tone, layer.strength); break;
    case "fog": drawFog(context, timeMs, layer.tone, layer.strength); break;
    case "flicker": drawFlicker(context, timeMs, seed, layer.tone, layer.strength, layer.rate); break;
    case "grade": drawGrade(context, layer.tone, layer.strength); break;
    case "scanlines": drawScanlines(context, layer.strength); break;
    case "grain": drawGrain(context, timeMs, layer.strength); break;
    case "vignette": drawVignette(context, layer.strength); break;
    case "texture": drawTexture(context, layer, timeMs); break;
  }
}

/**
 * 绘制光效里画在人物后面的图层（粒子、光线、雾、调色、彩色闪烁），按图层顺序叠加。
 *
 * @param context - 世界坐标上下文。
 * @param atmosphere - 光效。
 * @param timeMs - 当前时间。
 * @param seed - 场景种子，让同一个光效在不同场景里有不同的细节。
 * @returns 不返回值。
 */
export function drawAtmosphereBack(context: Context, atmosphere: PixelAtmosphere, timeMs: number, seed: number): void {
  for (const layer of atmosphere.layers) if (isBack(layer)) drawLayer(context, layer, timeMs, seed);
}

/**
 * 绘制光效里盖在整个画面上的图层（扫描线、颗粒、暗角、前景贴图），只改明暗与质感、不改色相，按图层顺序叠加。
 *
 * @param context - 世界坐标上下文。
 * @param atmosphere - 光效。
 * @param timeMs - 当前时间。
 * @param seed - 场景种子。
 * @returns 不返回值。
 */
export function drawAtmosphereFront(context: Context, atmosphere: PixelAtmosphere, timeMs: number, seed: number): void {
  for (const layer of atmosphere.layers) if (!isBack(layer)) drawLayer(context, layer, timeMs, seed);
}
