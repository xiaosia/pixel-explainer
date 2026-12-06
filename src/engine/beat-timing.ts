/** 组件进场与退场的固定过渡时长。 */
export const pixelTransitionMs = 300;

/**
 * 计算区间内的线性进度。
 *
 * @param timeMs - 当前时间。
 * @param startMs - 进度为 0 的时间。
 * @param durationMs - 从 0 到 1 所需的时长。
 * @returns 0 到 1 之间的进度。
 */
export function progressBetween(timeMs: number, startMs: number, durationMs: number): number {
  if (durationMs <= 0) return timeMs >= startMs ? 1 : 0;
  return Math.min(1, Math.max(0, (timeMs - startMs) / durationMs));
}

/**
 * 三次缓出曲线，用于组件滑入与数值增长。
 *
 * @param progress - 0 到 1 的线性进度。
 * @returns 0 到 1 的缓出进度。
 */
export function easeOutCubic(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

/**
 * 计算组件在其区间内的可见度：进场渐入、退场渐出。
 *
 * @param timeMs - 当前时间。
 * @param startMs - 组件出现时间。
 * @param endMs - 组件消失时间。
 * @returns 0 表示不可见，1 表示完全出现。
 */
export function beatPresence(timeMs: number, startMs: number, endMs: number): number {
  if (timeMs < startMs || timeMs >= endMs) return 0;
  const enter = easeOutCubic(progressBetween(timeMs, startMs, pixelTransitionMs));
  const exit = 1 - progressBetween(timeMs, endMs - pixelTransitionMs, pixelTransitionMs);
  return Math.min(enter, exit);
}

/**
 * 判断时间是否落在任一区间内。
 *
 * @param timeMs - 当前时间。
 * @param spans - 已排序或未排序的起止区间。
 * @returns 命中任一区间时返回 true。
 */
export function isWithinSpans(timeMs: number, spans: readonly { startMs: number; endMs: number }[]): boolean {
  return spans.some((span) => timeMs >= span.startMs && timeMs < span.endMs);
}

/**
 * 把时间量化到固定节拍，用于眨眼、口型等逐格动画，保证同一时间得到同一帧。
 *
 * @param timeMs - 当前时间。
 * @param stepMs - 每一格动画持续的毫秒数。
 * @returns 当前所处的格序号。
 */
export function animationStep(timeMs: number, stepMs: number): number {
  return Math.floor(timeMs / stepMs);
}
