import { cyberUiVariants, type CyberTone, type CyberUiBeat, type PixelUiKit, type PixelUiMotion } from "@foundation/contracts";
import { easeInOut, easeOutBack, progress } from "./cyber-motion";
import type { CyberTextStyle } from "./cyber-text";

/** 各动效档位的进入与退出时长（毫秒）。 */
const motionMs: Record<PixelUiMotion, { enter: number; exit: number }> = {
  snappy: { enter: 160, exit: 140 },
  bouncy: { enter: 240, exit: 180 },
  soft: { enter: 320, exit: 240 },
};

/** 界面组件在某一时刻的进退场状态：透明度、缩放、朝锚点外侧的滑入余量（0 表示已就位）与旋转角（弧度）。 */
export interface UiPhase {
  alpha: number;
  scale: number;
  slide: number;
  angle: number;
}

/**
 * 由组件编号得到 -1 到 1 之间的固定数，让纸片与漫画格每个组件歪得不一样但每帧一致。
 *
 * @param id - 组件编号。
 * @returns -1 到 1 之间的数。
 */
function seeded(id: string): number {
  let hash = 0;
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return ((Math.abs(hash) % 2001) - 1000) / 1000;
}

/**
 * 求界面组件的进退场状态：进入用档位决定的缓动（利落缓出、弹跳回弹、柔和缓入缓出），退出统一缓入淡出。
 * 皮肤再叠加各自的动作：纸片歪着贴上去并从更歪的角度落定，漫画格转着弹出，桌面窗口不淡入、分四档放大打开。
 * 所有组件的出现与消失都走这里，不会无过渡地突然出现或消失。
 *
 * @param kit - 界面库。
 * @param beat - 界面组件节拍。
 * @param timeMs - 全片时间。
 * @returns 进退场状态。
 */
export function uiPhase(kit: PixelUiKit, beat: CyberUiBeat, timeMs: number): UiPhase {
  const { enter, exit } = motionMs[kit.motion];
  const entering = progress(timeMs, beat.startMs, enter);
  const leaving = progress(timeMs, beat.endMs - exit, exit);
  const eased = kit.motion === "bouncy" ? easeOutBack(entering) : kit.motion === "soft" ? easeInOut(entering) : 1 - (1 - entering) ** 3;
  const out = leaving * leaving;
  const base = { alpha: Math.min(1, entering * 1.6) * (1 - out), scale: (0.88 + 0.12 * eased) * (1 - 0.06 * out), slide: (1 - eased) * 14 + out * 8, angle: 0 };
  const tilt = seeded(beat.id);
  if (kit.skin === "paper") return { ...base, angle: tilt * 0.035 + (1 - eased) * 0.14 * Math.sign(tilt || 1), slide: (1 - eased) * -10 + out * 6 };
  if (kit.skin === "comic") return { ...base, angle: tilt * 0.02 - (1 - eased) * 0.3, scale: (0.6 + 0.4 * eased) * (1 - 0.3 * out) };
  if (kit.skin === "desktop") {
    const opened = Math.ceil(entering * 4) / 4;
    return { alpha: entering > 0 && leaving < 1 ? 1 : 0, scale: (0.4 + 0.6 * opened) * (1 - 0.6 * Math.ceil(leaving * 3) / 3), slide: 0, angle: 0 };
  }
  return base;
}

/**
 * 在组件矩形内应用进退场状态后执行绘制：以中心旋转、缩放、整体淡入淡出。
 *
 * @param context - 屏幕坐标上下文。
 * @param phase - 进退场状态。
 * @param rect - 组件矩形。
 * @param draw - 绘制回调，用组件自己的屏幕坐标绘制。
 * @returns 不返回值。
 */
export function withPhase(context: CanvasRenderingContext2D, phase: UiPhase, rect: { x: number; y: number; width: number; height: number },
  draw: () => void): void {
  if (phase.alpha <= 0) return;
  context.save();
  context.globalAlpha *= phase.alpha;
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  context.translate(cx, cy + phase.slide);
  if (phase.angle) context.rotate(phase.angle);
  context.scale(phase.scale, phase.scale);
  context.translate(-cx, -cy);
  draw();
  context.restore();
}

/**
 * 界面里的文字样式：像素皮肤用阴影色描边；浅色皮肤用窗口底色描边，在窗口里看不出描边，压在画面上时像贴纸一样清楚，
 * 并把高光色的字换成强调色，免得浅底上看不见。
 *
 * @param kit - 界面库。
 * @param size - 字号。
 * @param color - 文字颜色，缺省用界面库文字色。
 * @param font - 字体，缺省用界面库字体。
 * @returns 文字样式。
 */
export function uiStyle(kit: PixelUiKit, size: number, color: string = kit.palette.text, font: "sans" | "mono" = kit.font): CyberTextStyle {
  if ((kit.skin ?? "pixel") === "pixel") return { font, size, color, outline: kit.palette.shadow, outlineWidth: 1 };
  return { font, size, color: color === kit.palette.light ? kit.palette.accent : color, outline: kit.palette.fill, outlineWidth: 1 };
}

/**
 * 节拍颜色名对应的界面库颜色：绿色取正面色，红色取负面色，橙色取强调色，青色取亮边色，白色取文字色。
 *
 * @param kit - 界面库。
 * @param tone - 颜色名。
 * @returns 颜色。
 */
export function toneColor(kit: PixelUiKit, tone: CyberTone): string {
  const table: Record<CyberTone, string> = { green: kit.palette.good, red: kit.palette.bad, orange: kit.palette.accent, cyan: kit.palette.light, white: kit.palette.text };
  return table[tone];
}

/**
 * 把数字格式化为带千分位和小数位的文本。
 *
 * @param value - 数值。
 * @param decimals - 小数位。
 * @returns 格式化文本。
 */
export function formatUiNumber(value: number, decimals: number): string {
  const [whole, fraction] = value.toFixed(decimals).split(".") as [string, string | undefined];
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/gu, ",")}${fraction ? `.${fraction}` : ""}`;
}

/** 有多种版式的组件名。 */
type VariantComponent = keyof typeof cyberUiVariants;

/**
 * 读取界面库为某个组件选的版式：没写或写了未实现的版式时用默认版式（列表第一项）。
 *
 * @param kit - 界面库。
 * @param component - 有多种版式的组件名。
 * @returns 版式名。
 */
export function uiVariant<C extends VariantComponent>(kit: PixelUiKit, component: C): typeof cyberUiVariants[C][number] {
  const options: readonly string[] = cyberUiVariants[component];
  const picked = kit.variants[component];
  return (picked && options.includes(picked) ? picked : options[0]) as typeof cyberUiVariants[C][number];
}
