import { easeOutBack, progress } from "./cyber-motion";
import { canvas, cyberColors, hash } from "./cyber-palette";

const sprites = new Map<string, HTMLCanvasElement>();

/** 硬币上的“¥”像素图案。 */
const yen = ["X...X", ".X.X.", "..X..", "XXXXX", "..X..", "XXXXX", "..X.."];

/** 鼠标指针像素图案：O 为描边，W 为填充。 */
const pointer = ["O.........", "OO........", "OWO.......", "OWWO......", "OWWWO.....", "OWWWWO....",
  "OWWWWWO...", "OWWWWWWO..", "OWWWWOOOO.", "OWWOWO....", "OWO.OWO...", "OO..OWO...", "....OO...."];

/**
 * 16×16 的像素金币贴图，带描边、边缘和高光。
 *
 * @returns 金币贴图（每格一个美术像素）。
 */
export function coinSprite(): HTMLCanvasElement {
  return cached("coin", () => {
    const sprite = canvas(18, 18);
    const context = sprite.getContext("2d")!;
    for (let y = 0; y < 18; y += 1) {
      for (let x = 0; x < 18; x += 1) {
        const distance = Math.hypot(x - 8.5, y - 8.5);
        if (distance > 8.6) continue;
        context.fillStyle = distance > 7.6 ? cyberColors.ink : distance > 6.4 ? cyberColors.orange : cyberColors.gold;
        if (distance <= 6.4 && x + y < 10) context.fillStyle = "#fff4d6";
        context.fillRect(x, y, 1, 1);
      }
    }
    context.fillStyle = "#8a3a12";
    yen.forEach((row, y) => [...row].forEach((cell, x) => { if (cell === "X") context.fillRect(7 + x - 1, 5 + y, 1, 1); }));
    return sprite;
  });
}

/**
 * 像素鼠标指针贴图。
 *
 * @returns 指针贴图。
 */
export function pointerSprite(): HTMLCanvasElement {
  return cached("pointer", () => {
    const sprite = canvas(10, 13);
    const context = sprite.getContext("2d")!;
    pointer.forEach((row, y) => [...row].forEach((cell, x) => {
      if (cell === ".") return;
      context.fillStyle = cell === "O" ? cyberColors.ink : cyberColors.white;
      context.fillRect(x, y, 1, 1);
    }));
    return sprite;
  });
}

/**
 * 火花爆散：粒子方向与速度由序号决定，受重力下落并在 450ms 内消失。
 *
 * @param context - 上下文。
 * @param timeMs - 当前时间。
 * @param startMs - 爆散时间。
 * @param x - 爆散中心横坐标。
 * @param y - 爆散中心纵坐标。
 * @param seed - 区分不同爆散的种子。
 * @returns 不返回值。
 */
export function drawSparks(context: CanvasRenderingContext2D, timeMs: number, startMs: number, x: number, y: number, seed: number): void {
  const elapsed = timeMs - startMs;
  if (elapsed < 0 || elapsed > 450) return;
  for (let index = 0; index < 18; index += 1) {
    const angle = hash(seed, index) * Math.PI * 2;
    const speed = 0.07 + hash(seed, index + 40) * 0.12;
    const px = x + Math.cos(angle) * speed * elapsed;
    const py = y + Math.sin(angle) * speed * elapsed + 0.00025 * elapsed * elapsed;
    context.fillStyle = index % 3 === 0 ? cyberColors.cyan : index % 3 === 1 ? cyberColors.gold : "#ffffff";
    context.fillRect(Math.round(px), Math.round(py), elapsed < 250 ? 2 : 1, elapsed < 250 ? 2 : 1);
  }
}

/**
 * 点击波纹：像素圆环向外扩散。
 *
 * @param context - 上下文。
 * @param timeMs - 当前时间。
 * @param startMs - 点击时间。
 * @param x - 中心横坐标。
 * @param y - 中心纵坐标。
 * @returns 不返回值。
 */
export function drawRipple(context: CanvasRenderingContext2D, timeMs: number, startMs: number, x: number, y: number): void {
  const p = progress(timeMs, startMs, 380);
  if (p <= 0 || p >= 1) return;
  const radius = 4 + 22 * easeOutBack(p);
  context.fillStyle = p < 0.6 ? cyberColors.cyan : "#11606b";
  for (let step = 0; step < 32; step += 1) {
    const angle = step / 32 * Math.PI * 2;
    context.fillRect(Math.round(x + Math.cos(angle) * radius), Math.round(y + Math.sin(angle) * radius), 2, 2);
  }
}

/**
 * 读取或生成缓存贴图。
 *
 * @param key - 缓存键。
 * @param build - 生成函数。
 * @returns 贴图。
 */
function cached(key: string, build: () => HTMLCanvasElement): HTMLCanvasElement {
  const existing = sprites.get(key);
  if (existing) return existing;
  const sprite = build();
  sprites.set(key, sprite);
  return sprite;
}
