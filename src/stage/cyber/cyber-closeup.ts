import type { CyberScene } from "@foundation/contracts";
import type { PlaceObject } from "./cyber-beat-prop";
import type { SceneLight } from "./cyber-light-analysis";
import { easeOutBack, progress } from "./cyber-motion";
import { backgroundOrigin, canvas, cyberColors, type CyberBackground } from "./cyber-palette";
import { drawSparks } from "./cyber-props";
import { smooth } from "./cyber-lighting";
import { litSprite } from "./cyber-scene-decor";
import { cyberText } from "./cyber-text";

/** 特写道具的目标高度、中心与入镜时长。 */
const heroHeight = 132;
const center = { x: 240, y: 124 };
const enterMs = 420;
const spots = new Map<string, HTMLCanvasElement>();
let vignette: HTMLCanvasElement | null = null;

/** 特写道具的附加信息：焦点道具自己的道具节拍带来的标签与变身时间，以及给屏幕卡片让位的摆放函数。 */
export interface CloseUpExtras {
  label: string;
  morphAtMs: number | null;
  place: PlaceObject | null;
  /** 道具画好后叠上去的内容（承载道具槽位里的文字、数字、格子），参数是道具在世界坐标里的包围盒；缺省不叠。 */
  overlay?: ((box: { x: number; y: number; width: number; height: number }) => void) | null;
}

/**
 * 绘制特写镜头：虚化压暗的背景、自上而下的聚光、地面光池，以及放大到画面一半高的道具（受光、轻微漂浮、入镜时推近），
 * 最后以道具为中心压暗四周。道具按半像素档位缩放、不旋转，保持粗像素边缘整齐；屏幕卡片出现时道具缩小让到空地。
 *
 * @param context - 世界坐标上下文（已应用镜头）。
 * @param scene - 特写场景。
 * @param background - 场景背景。
 * @param sprite - 焦点道具贴图（已变身时为变身后的贴图）。
 * @param timeMs - 当前时间。
 * @param extras - 标签、变身与让位。
 * @returns 不返回值。
 */
export function drawCloseUp(context: CanvasRenderingContext2D, scene: CyberScene, background: CyberBackground, sprite: HTMLCanvasElement,
  timeMs: number, extras: CloseUpExtras): void {
  const light = background.layers.light;
  context.save();
  smooth(context);
  context.drawImage(background.blurred, backgroundOrigin.x, backgroundOrigin.y);
  context.globalCompositeOperation = "lighter";
  context.drawImage(spotlight(light), 0, 0);
  context.restore();
  const hero = litSprite(sprite, { ...light, side: -1 });
  const enter = easeOutBack(progress(timeMs, scene.startMs, enterMs));
  const morph = extras.morphAtMs === null ? 1 : 1.35 - 0.35 * easeOutBack(progress(timeMs, extras.morphAtMs, 240));
  const base = heroHeight / Math.max(1, hero.height);
  const bob = Math.round(Math.sin((timeMs - scene.startMs) / 650) * 3);
  const plate = extras.label ? 24 : 0;
  const box = { x: center.x, y: center.y + plate / 2, width: hero.width * base, height: hero.height * base + plate };
  const place = extras.place?.(box) ?? { ...box, scale: 1, alpha: 1 };
  const scale = Math.max(0.5, Math.round(base * (0.82 + 0.18 * enter) * morph * place.scale * 2) / 2);
  const left = Math.round((place.x - hero.width * scale / 2) * 2) / 2;
  const top = Math.round((place.y - plate * place.scale / 2 + bob - hero.height * scale / 2) * 2) / 2;
  context.globalAlpha = place.alpha;
  context.drawImage(hero, left, top, hero.width * scale, hero.height * scale);
  context.globalAlpha = 1;
  extras.overlay?.({ x: place.x, y: top + hero.height * scale / 2, width: hero.width * scale, height: hero.height * scale });
  if (extras.morphAtMs !== null) drawSparks(context, timeMs, extras.morphAtMs, place.x, place.y, 61);
  vignette ??= buildVignette();
  context.save();
  smooth(context);
  context.drawImage(vignette, 0, 0);
  context.restore();
  if (extras.label && enter >= 1) drawPlate(context, extras.label, place.x, top + hero.height * scale + 6, place.alpha);
}

/**
 * 特写道具下方的名牌：深色底、金色细边、白字。
 *
 * @returns 不返回值。
 */
function drawPlate(context: CanvasRenderingContext2D, text: string, x: number, y: number, alpha: number): void {
  const label = cyberText(text, { font: "sans", size: 14, color: cyberColors.white, outline: null });
  const width = label.width + 16;
  const top = Math.round(Math.min(y, 226 - label.height));
  const left = Math.round(x - width / 2);
  context.globalAlpha = alpha;
  context.fillStyle = cyberColors.ink;
  context.fillRect(left, top, width, label.height + 6);
  context.fillStyle = cyberColors.gold;
  context.fillRect(left, top, width, 1);
  context.fillRect(left, top + label.height + 5, width, 1);
  context.drawImage(label, left + 8, top + 3);
  context.globalAlpha = 1;
}

/**
 * 聚光图层：从画面顶部中央照下的光锥与道具下方的椭圆光池，按光色缓存。
 *
 * @param light - 场景主光。
 * @returns 画布。
 */
function spotlight(light: SceneLight): HTMLCanvasElement {
  const key = light.color.join(",");
  const cached = spots.get(key);
  if (cached) return cached;
  const layer = canvas(480, 270);
  const context = layer.getContext("2d")!;
  const tone = (alpha: number) => `rgba(${light.color[0]}, ${light.color[1]}, ${light.color[2]}, ${alpha})`;
  context.filter = "blur(4px)";
  const cone = context.createLinearGradient(0, -10, 0, 230);
  cone.addColorStop(0, tone(0.34));
  cone.addColorStop(1, tone(0.04));
  context.fillStyle = cone;
  context.beginPath();
  context.moveTo(222, -10); context.lineTo(258, -10); context.lineTo(330, 230); context.lineTo(150, 230);
  context.closePath();
  context.fill();
  const pool = context.createRadialGradient(240, 212, 4, 240, 212, 90);
  pool.addColorStop(0, tone(0.45));
  pool.addColorStop(1, tone(0));
  context.fillStyle = pool;
  context.save();
  context.translate(240, 212);
  context.scale(1, 0.28);
  context.translate(-240, -212);
  context.fillRect(140, 120, 200, 184);
  context.restore();
  spots.set(key, layer);
  return layer;
}

/** 以道具为中心的暗角。 */
function buildVignette(): HTMLCanvasElement {
  const layer = canvas(480, 270);
  const context = layer.getContext("2d")!;
  const gradient = context.createRadialGradient(center.x, center.y, 80, center.x, center.y, 300);
  gradient.addColorStop(0, "rgba(2, 3, 8, 0)");
  gradient.addColorStop(1, "rgba(2, 3, 8, 0.78)");
  context.fillStyle = gradient;
  context.fillRect(-20, -20, 520, 310);
  return layer;
}
