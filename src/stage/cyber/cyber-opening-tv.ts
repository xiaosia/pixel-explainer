import { easeOutCubic, type OpeningMoments } from "@foundation/pixel-explainer";
import { drawScaled, easeOutBack, progress, shake } from "./cyber-motion";
import { withAlpha } from "./cyber-opening-minimal";
import { drawTagline, type OpeningScene } from "./cyber-opening-shared";
import { canvas, cyberColors, hash } from "./cyber-palette";
import { drawSparks } from "./cyber-props";
import { cyberText, drawCyberText } from "./cyber-text";

/** 电视机身、屏幕与地球的位置（舞台逻辑像素）。 */
const tv = { left: 128, top: 26, right: 352, bottom: 170 } as const;
const screen = { left: 140, top: 38, right: 304, bottom: 158 } as const;
const screenX = (screen.left + screen.right) / 2;
const earth = { x: screenX, y: 78, radius: 28 } as const;
/** 标题、一句话承诺与底部滚动条的位置。 */
const titleY = 207;
const tickerTop = 252;

/** 片头内部的开机时间点：显像管亮起、雪花结束、频道标志打字的起止与副标题弹出。 */
interface TvMoments {
  on: number;
  lit: number;
  clear: number;
  logo: number;
  logoEnd: number;
  badge: number;
}

/**
 * 复古电视风格片头：暗场里一台像素电视，显像管“啪”地亮起、闪过雪花，屏幕里一颗像素地球在星空中自转、月亮绕行；
 * 频道名（空格前为大标志，空格后为副标题牌，如“地球Online 通关指南”）逐字打出；随后电视一震、屏幕故障闪烁，
 * 本期标题带色差与闪光砸在电视下方的横幅上，背后放射光束旋转；一句话承诺浮现，本期概要与关卡在底部滚动条中滑入。
 *
 * @param context - 屏幕坐标上下文。
 * @param scene - 片头绘制参数。
 * @returns 不返回值。
 */
export function drawTvOpening(context: CanvasRenderingContext2D, scene: OpeningScene): void {
  const { t, at, template, accent, beat } = scene;
  const moments = tvMoments(at);
  drawRoom(context, t, at, moments, accent);
  const offset = shake(t, [at.slam], 4);
  context.translate(offset.x, offset.y);
  drawSet(context, t, accent);
  drawScreen(context, scene, moments);
  context.translate(-offset.x, -offset.y);
  drawTitle(context, beat.title, t, at, accent);
  if (template.showTagline) drawTagline(context, beat.tagline, t, at, 230);
  const items = [...(template.showSummary ? [scene.summary] : []), ...(template.showChapters ? beat.chapters.map((name, index) => `${index + 1} ${name}`) : [])];
  drawTicker(context, items, t, at, accent);
}

/** 按读取与砸入之间的间隔换算开机各时间点，片头时长变化时一起伸缩。 */
function tvMoments(at: OpeningMoments): TvMoments {
  const span = at.slam - at.load;
  return { on: at.load, lit: at.load + span * 0.25, clear: at.load + span * 0.4, logo: at.load + span * 0.5, logoEnd: at.load + span * 0.85,
    badge: at.load + span * 0.85 };
}

/** 房间：深紫渐变与星点，电视亮起后墙上泛起主色光晕，砸入后放射光束缓慢旋转，地面有淡淡的透视网格。 */
function drawRoom(context: CanvasRenderingContext2D, t: number, at: OpeningMoments, moments: TvMoments, accent: string): void {
  const sky = context.createLinearGradient(0, 0, 0, 270);
  sky.addColorStop(0, "#06030f");
  sky.addColorStop(0.6, "#140a2a");
  sky.addColorStop(1, "#22103a");
  context.fillStyle = sky;
  context.fillRect(0, 0, 480, 270);
  for (let index = 0; index < 60; index += 1) {
    const twinkle = 0.3 + 0.7 * Math.abs(Math.sin(t / 380 + index * 1.7));
    context.fillStyle = `rgba(233, 236, 245, ${(0.2 + 0.5 * hash(index, 11)) * twinkle})`;
    context.fillRect(Math.round(hash(index, 12) * 480), Math.round(hash(index, 13) * 176), 1, 1);
  }
  const alpha = context.globalAlpha;
  const rays = easeOutCubic(progress(t, at.slam, 500));
  if (rays > 0) {
    context.save();
    context.translate(240, 98);
    context.rotate(t / 5_000);
    for (let index = 0; index < 16; index += 1) {
      context.fillStyle = index % 2 ? withAlpha(accent, 0.12 * rays) : withAlpha(cyberColors.gold, 0.08 * rays);
      context.beginPath();
      context.moveTo(0, 0);
      context.arc(0, 0, 360, (index / 16) * Math.PI * 2, ((index + 0.5) / 16) * Math.PI * 2);
      context.fill();
    }
    context.restore();
  }
  const glow = progress(t, moments.lit, 300);
  if (glow > 0) {
    const halo = context.createRadialGradient(240, 98, 20, 240, 98, 200);
    halo.addColorStop(0, withAlpha(accent, 0.35 * glow));
    halo.addColorStop(1, withAlpha(accent, 0));
    context.fillStyle = halo;
    context.fillRect(0, 0, 480, 270);
  }
  context.fillStyle = "rgba(5, 7, 15, 0.55)";
  context.fillRect(0, 178, 480, 92);
  context.strokeStyle = withAlpha(accent, 0.18);
  context.lineWidth = 1;
  context.beginPath();
  for (let column = -8; column <= 8; column += 1) {
    context.moveTo(240 + column * 14, 178);
    context.lineTo(240 + column * 80, 270);
  }
  const scroll = (t / 900) % 1;
  for (let row = 0; row < 6; row += 1) {
    const y = Math.round(178 + 92 * ((row + scroll) / 6) ** 2) + 0.5;
    context.moveTo(0, y);
    context.lineTo(480, y);
  }
  context.stroke();
  context.fillStyle = accent;
  context.globalAlpha = alpha * 0.6;
  context.fillRect(0, 178, 480, 1);
  context.globalAlpha = alpha;
}

/** 电视外壳：天线（顶端小灯闪烁）、机身高光与描边、右侧旋钮与喇叭栅格、两只小脚。 */
function drawSet(context: CanvasRenderingContext2D, t: number, accent: string): void {
  context.strokeStyle = "#9aa3b8";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(232, tv.top); context.lineTo(204, 6);
  context.moveTo(248, tv.top); context.lineTo(280, 4);
  context.stroke();
  const blink = Math.floor(t / 300) % 2 === 0;
  context.fillStyle = blink ? accent : cyberColors.gold;
  context.fillRect(201, 3, 5, 5);
  context.fillStyle = blink ? cyberColors.gold : accent;
  context.fillRect(278, 1, 5, 5);
  context.fillStyle = cyberColors.ink;
  context.fillRect(tv.left - 2, tv.top - 2, tv.right - tv.left + 4, tv.bottom - tv.top + 4);
  context.fillStyle = "#2a1f3d";
  context.fillRect(tv.left, tv.top, tv.right - tv.left, tv.bottom - tv.top);
  context.fillStyle = "#4a3a66";
  context.fillRect(tv.left, tv.top, tv.right - tv.left, 4);
  context.fillRect(tv.left, tv.top, 3, tv.bottom - tv.top);
  context.fillStyle = "#1a1228";
  context.fillRect(tv.left, tv.bottom - 4, tv.right - tv.left, 4);
  context.fillStyle = "#120d1c";
  context.fillRect(screen.left - 5, screen.top - 5, screen.right - screen.left + 10, screen.bottom - screen.top + 10);
  drawKnob(context, 330, 56, accent, t / 900);
  drawKnob(context, 330, 86, cyberColors.gold, -t / 1_300);
  context.fillStyle = "#120d1c";
  for (let row = 0; row < 6; row += 1) context.fillRect(318, 112 + row * 7, 24, 3);
  context.fillStyle = Math.floor(t / 500) % 2 ? "#ff4d5e" : "#7a1f2a";
  context.fillRect(338, 154, 4, 4);
  context.fillStyle = cyberColors.ink;
  context.fillRect(150, tv.bottom + 2, 14, 7);
  context.fillRect(316, tv.bottom + 2, 14, 7);
}

/** 旋钮：方形像素圆盘与随时间转动的指示点。 */
function drawKnob(context: CanvasRenderingContext2D, x: number, y: number, color: string, angle: number): void {
  context.fillStyle = cyberColors.ink;
  context.fillRect(x - 9, y - 7, 18, 14);
  context.fillRect(x - 7, y - 9, 14, 18);
  context.fillStyle = "#5b4a7a";
  context.fillRect(x - 7, y - 5, 14, 10);
  context.fillRect(x - 5, y - 7, 10, 14);
  context.fillStyle = color;
  context.fillRect(Math.round(x + Math.cos(angle) * 4) - 1, Math.round(y + Math.sin(angle) * 4) - 1, 3, 3);
}

/** 屏幕：显像管开机线条、雪花、星空与自转地球、频道标志与副标题牌，叠加扫描线、暗角与玻璃反光；砸入时故障闪烁。 */
function drawScreen(context: CanvasRenderingContext2D, scene: OpeningScene, moments: TvMoments): void {
  const { t, at, accent, heading } = scene;
  const width = screen.right - screen.left;
  const height = screen.bottom - screen.top;
  context.fillStyle = "#020208";
  context.fillRect(screen.left, screen.top, width, height);
  if (t < moments.on) return;
  const power = progress(t, moments.on, moments.lit - moments.on);
  const openX = easeOutCubic(Math.min(1, power / 0.45));
  const openY = easeOutCubic(Math.max(0, (power - 0.45) / 0.55));
  const viewWidth = Math.max(2, width * openX);
  const viewHeight = Math.max(2, height * openY);
  context.save();
  context.beginPath();
  context.rect(screenX - viewWidth / 2, (screen.top + screen.bottom) / 2 - viewHeight / 2, viewWidth, viewHeight);
  context.clip();
  const space = context.createRadialGradient(earth.x, earth.y, 4, earth.x, earth.y, 120);
  space.addColorStop(0, "#14205a");
  space.addColorStop(1, "#04061a");
  context.fillStyle = space;
  context.fillRect(screen.left, screen.top, width, height);
  for (let index = 0; index < 40; index += 1) {
    const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(t / 260 + index));
    context.fillStyle = `rgba(233, 236, 245, ${twinkle * (0.3 + 0.6 * hash(index, 21))})`;
    context.fillRect(screen.left + Math.round(hash(index, 22) * width), screen.top + Math.round(hash(index, 23) * height), 1, 1);
  }
  const pop = easeOutBack(progress(t, moments.clear, 380));
  if (pop > 0) drawGlobe(context, t, pop);
  drawLogo(context, heading, t, moments, accent);
  drawHud(context, t);
  if (t < moments.clear) drawStatic(context, t);
  const glitch = 1 - progress(t, at.slam, 280);
  if (glitch > 0 && t >= at.slam) {
    for (let index = 0; index < 4; index += 1) {
      const y = screen.top + Math.round(hash(Math.floor(t / 40), index) * height);
      context.fillStyle = index % 2 ? withAlpha(cyberColors.magenta, 0.5 * glitch) : withAlpha(cyberColors.cyan, 0.5 * glitch);
      context.fillRect(screen.left + Math.round((hash(index, Math.floor(t / 40)) - 0.5) * 12), y, width, 2 + Math.round(hash(index, 5) * 5));
    }
  }
  context.fillStyle = "rgba(0, 0, 0, 0.22)";
  for (let y = screen.top; y < screen.bottom; y += 2) context.fillRect(screen.left, y, width, 1);
  const vignette = context.createRadialGradient(screenX, 98, 40, screenX, 98, 110);
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.55)");
  context.fillStyle = vignette;
  context.fillRect(screen.left, screen.top, width, height);
  context.fillStyle = "rgba(255, 255, 255, 0.06)";
  context.beginPath();
  context.moveTo(screen.left, screen.top); context.lineTo(screen.left + 70, screen.top); context.lineTo(screen.left, screen.top + 60);
  context.fill();
  const flash = 1 - power;
  if (flash > 0) {
    context.fillStyle = `rgba(230, 250, 255, ${flash})`;
    context.fillRect(screen.left, screen.top, width, height);
  }
  context.restore();
}

/** 开机雪花：2×2 的灰白像素块随机闪动。 */
function drawStatic(context: CanvasRenderingContext2D, t: number): void {
  const step = Math.floor(t / 40);
  for (let y = screen.top; y < screen.bottom; y += 2) {
    for (let x = screen.left; x < screen.right; x += 2) {
      const value = hash(x * 131 + y, step);
      if (value < 0.45) continue;
      const shade = Math.round(120 + 135 * value);
      context.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
      context.fillRect(x, y, 2, 2);
    }
  }
}

/** 屏幕角落的小标：左上闪烁的 LIVE 红点，右上三颗像素爱心。 */
function drawHud(context: CanvasRenderingContext2D, t: number): void {
  if (Math.floor(t / 450) % 2 === 0) {
    context.fillStyle = "#ff4d5e";
    context.fillRect(screen.left + 6, screen.top + 7, 4, 4);
  }
  drawCyberText(context, "LIVE", screen.left + 13, screen.top + 2, { font: "mono", size: 12, color: "#ff9aa5", outline: null });
  for (let index = 0; index < 3; index += 1) drawHeart(context, screen.right - 28 + index * 8, screen.top + 6);
}

/** 7×6 的像素爱心。 */
function drawHeart(context: CanvasRenderingContext2D, x: number, y: number): void {
  const rows = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
  context.fillStyle = "#ff4d6d";
  rows.forEach((row, dy) => [...row].forEach((cell, dx) => { if (cell === "1") context.fillRect(x + dx, y + dy, 1, 1); }));
}

/** 频道标志：空格前的部分逐字打出并带色差，打完后轻轻呼吸；空格后的部分做成主色副标题牌弹出。 */
function drawLogo(context: CanvasRenderingContext2D, heading: string, t: number, moments: TvMoments, accent: string): void {
  if (t < moments.logo) return;
  const [main = "", ...rest] = heading.split(/\s+/);
  const sub = rest.join(" ");
  const characters = [...main];
  const typed = Math.min(characters.length, Math.ceil(characters.length * progress(t, moments.logo, moments.logoEnd - moments.logo)));
  const style = { font: "sans" as const, size: 18, weight: 900, outline: cyberColors.ink, outlineWidth: 2 };
  const full = cyberText(main, { ...style, color: cyberColors.gold });
  const done = typed >= characters.length;
  const scale = Math.min(1.3, 150 / full.width) * (done ? 1 + 0.03 * Math.sin(t / 180) : 1);
  const shown = done ? full : cyberText(characters.slice(0, typed).join(""), { ...style, color: cyberColors.gold });
  const left = screenX - (full.width * scale) / 2;
  const top = 123 - (full.height * scale) / 2;
  if (!done && typed > 0) {
    const alpha = context.globalAlpha;
    context.globalAlpha = alpha * 0.7;
    context.drawImage(cyberText(characters.slice(0, typed).join(""), { ...style, color: cyberColors.magenta }), left - 2, top, shown.width * scale, shown.height * scale);
    context.globalAlpha = alpha;
  }
  if (typed > 0) context.drawImage(shown, left, top, shown.width * scale, shown.height * scale);
  if (!done && Math.floor(t / 120) % 2 === 0) {
    context.fillStyle = cyberColors.gold;
    context.fillRect(Math.round(left + shown.width * scale) + 1, Math.round(top + 6), 3, Math.round(full.height * scale) - 12);
  }
  const pop = easeOutBack(progress(t, moments.badge, 240));
  if (!sub || pop <= 0) return;
  const label = cyberText(sub, { font: "sans", size: 14, weight: 900, color: cyberColors.white, outline: cyberColors.ink });
  const boxWidth = label.width + 14;
  context.save();
  context.translate(screenX, 145);
  context.scale(pop, pop);
  context.fillStyle = cyberColors.ink;
  context.fillRect(-boxWidth / 2 - 1, -11, boxWidth + 2, 22);
  context.fillStyle = accent;
  context.fillRect(-boxWidth / 2, -10, boxWidth, 20);
  context.fillStyle = "rgba(255, 255, 255, 0.35)";
  context.fillRect(-boxWidth / 2, -10, boxWidth, 2);
  context.drawImage(label, Math.round(-label.width / 2), Math.round(-label.height / 2));
  context.restore();
}

/** 地球与月亮：月亮沿倾斜轨道绕行，在地球后方时被挡住；地球按弹出比例缩放。 */
function drawGlobe(context: CanvasRenderingContext2D, t: number, pop: number): void {
  const angle = t / 700;
  const moon = { x: earth.x + Math.cos(angle) * 50 * pop, y: earth.y + Math.sin(angle) * 9 * pop - Math.cos(angle) * 6 * pop };
  context.fillStyle = "rgba(159, 246, 242, 0.35)";
  for (let step = 0; step < 48; step += 2) {
    const a = (step / 48) * Math.PI * 2;
    context.fillRect(Math.round(earth.x + Math.cos(a) * 50 * pop), Math.round(earth.y + Math.sin(a) * 9 * pop - Math.cos(a) * 6 * pop), 1, 1);
  }
  const behind = Math.sin(angle) < 0;
  if (behind) drawMoon(context, moon.x, moon.y);
  drawScaled(context, globeSprite(t / 1_400), earth.x, earth.y, pop);
  if (!behind) drawMoon(context, moon.x, moon.y);
}

/** 4×4 的像素月亮，带一点暗面。 */
function drawMoon(context: CanvasRenderingContext2D, x: number, y: number): void {
  context.fillStyle = "#d8dce8";
  context.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
  context.fillStyle = "#8a90a6";
  context.fillRect(Math.round(x) + 1, Math.round(y) - 1, 1, 3);
}

/** 地球各地表在四档光照下的颜色：夜面、暗、亮、高光。 */
const ocean = ["#0b1d4a", "#123a8c", "#1f63c9", "#3d8ff0"].map(rgb);
const land = ["#0d2a16", "#1f6a2c", "#36a043", "#6fd35a"].map(rgb);
const desert = ["#2e2410", "#7a5f2a", "#c9a24a", "#ecd27a"].map(rgb);
const ice = ["#4a5670", "#9fb0cc", "#dfe8f5", "#ffffff"].map(rgb);
const city = rgb("#ffd28a");
const atmosphere = rgb("#7fd8ff");
let globe: HTMLCanvasElement | null = null;

/**
 * 逐像素生成自转的地球：球面经纬度采样可循环的值噪声得到大陆、沙漠、极冠与云层，按四档光照着色，
 * 夜面陆地点缀城市灯光，边缘一圈大气辉光。
 *
 * @param rotation - 自转角度（弧度）。
 * @returns 复用的地球贴图。
 */
function globeSprite(rotation: number): HTMLCanvasElement {
  const radius = earth.radius;
  const size = radius * 2 + 4;
  globe ??= canvas(size, size);
  const context = globe.getContext("2d")!;
  const image = context.createImageData(size, size);
  const light = normalize(-0.55, 0.45, 0.7);
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const dx = (px + 0.5 - size / 2) / radius;
      const dy = (py + 0.5 - size / 2) / radius;
      const distance = dx * dx + dy * dy;
      const offset = (py * size + px) * 4;
      if (distance > 1) {
        if (distance < (1 + 2 / radius) ** 2 && dx * light[0] - dy * light[1] > -0.4) paint(image.data, offset, atmosphere, 110);
        continue;
      }
      const dz = Math.sqrt(1 - distance);
      const latitude = Math.asin(-dy);
      const longitude = Math.atan2(dx, dz) + rotation;
      const shade = dx * light[0] - dy * light[1] + dz * light[2];
      const band = shade > 0.6 ? 3 : shade > 0.2 ? 2 : shade > -0.15 ? 1 : 0;
      const u = (((longitude / (Math.PI * 2)) % 1) + 1) % 1;
      const v = (latitude + Math.PI / 2) / Math.PI;
      const ground = 0.65 * valueNoise(u * 8, v * 5, 8) + 0.35 * valueNoise(u * 16, v * 10, 16);
      const polar = Math.abs(latitude) > 1.2;
      let color = polar ? ice[band]! : ground > 0.53 ? (valueNoise(u * 12 + 3, v * 7, 12) > 0.62 ? desert[band]! : land[band]!) : ocean[band]!;
      if (band === 0 && ground > 0.53 && !polar && hash(px * 7 + py, Math.floor(u * 64)) > 0.9) color = city;
      paint(image.data, offset, color, 255);
      const cloud = valueNoise(u * 10 + rotation * 0.4, v * 8, 10);
      if (cloud > 0.64 && band > 0) paint(image.data, offset, ice[band]!, 255);
      if (distance > 0.86 && band >= 2) paint(image.data, offset, atmosphere, 255);
    }
  }
  context.putImageData(image, 0, 0);
  return globe;
}

/** 二维值噪声，横向按周期循环，保证经度首尾相接。 */
function valueNoise(x: number, y: number, period: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const wrap = (value: number) => ((value % period) + period) % period;
  const corner = (cx: number, cy: number) => hash(wrap(cx) * 97 + 13, cy * 57 + 7);
  const top = corner(ix, iy) + (corner(ix + 1, iy) - corner(ix, iy)) * sx;
  const bottom = corner(ix, iy + 1) + (corner(ix + 1, iy + 1) - corner(ix, iy + 1)) * sx;
  return top + (bottom - top) * sy;
}

function normalize(x: number, y: number, z: number): [number, number, number] {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

function rgb(color: string): [number, number, number] {
  const value = Number.parseInt(color.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function paint(data: Uint8ClampedArray, offset: number, color: readonly number[], alpha: number): void {
  data[offset] = color[0]!;
  data[offset + 1] = color[1]!;
  data[offset + 2] = color[2]!;
  data[offset + 3] = alpha;
}

/** 本期标题：深色横幅从中间展开（两端主色燕尾），标题放大砸入，带红青色差、闪白、光环与火花，之后高光扫过。 */
function drawTitle(context: CanvasRenderingContext2D, title: string, t: number, at: OpeningMoments, accent: string): void {
  if (t < at.slam) return;
  const style = { font: "sans" as const, size: 18, weight: 900, outline: cyberColors.ink, outlineWidth: 2 };
  const main = cyberText(title, { ...style, color: cyberColors.white });
  const fit = Math.min(1.6, 430 / main.width);
  const open = easeOutCubic(progress(t, at.slam, 220));
  const half = ((main.width * fit) / 2 + 22) * open;
  context.fillStyle = cyberColors.ink;
  context.fillRect(240 - half - 2, titleY - 19, half * 2 + 4, 38);
  context.fillStyle = "rgba(20, 12, 38, 0.95)";
  context.fillRect(240 - half, titleY - 17, half * 2, 34);
  context.fillStyle = accent;
  context.fillRect(240 - half, titleY - 17, half * 2, 2);
  context.fillRect(240 - half, titleY + 15, half * 2, 2);
  if (open >= 1) {
    for (const side of [-1, 1]) {
      const x = 240 + side * (half + 2);
      context.beginPath();
      context.moveTo(x, titleY - 13); context.lineTo(x + side * 14, titleY - 13); context.lineTo(x + side * 8, titleY);
      context.lineTo(x + side * 14, titleY + 13); context.lineTo(x, titleY + 13);
      context.fill();
    }
  }
  const pop = easeOutBack(progress(t, at.slam, 280));
  const scale = fit * (2 - pop);
  const split = Math.round(6 * (1 - progress(t, at.slam, 340)));
  if (split > 0) {
    const alpha = context.globalAlpha;
    context.globalAlpha = alpha * 0.7;
    drawScaled(context, cyberText(title, { ...style, color: cyberColors.magenta }), 240 - split, titleY, scale);
    drawScaled(context, cyberText(title, { ...style, color: cyberColors.cyan }), 240 + split, titleY, scale);
    context.globalAlpha = alpha;
  }
  drawScaled(context, main, 240, titleY, scale);
  const sweep = progress(t, at.sweep, 700);
  if (sweep > 0 && sweep < 1) {
    const width = (main.width * fit) / 2;
    context.save();
    context.beginPath();
    context.rect(240 - width, titleY - 17, width * 2, 34);
    context.clip();
    context.globalCompositeOperation = "lighter";
    context.fillStyle = "rgba(255, 255, 255, 0.4)";
    const x = 240 - width - 30 + (width * 2 + 60) * sweep;
    context.beginPath();
    context.moveTo(x, titleY - 20); context.lineTo(x + 14, titleY - 20); context.lineTo(x - 4, titleY + 20); context.lineTo(x - 18, titleY + 20);
    context.fill();
    context.restore();
  }
  const flash = 1 - progress(t, at.slam, 220);
  if (flash > 0) {
    const alpha = context.globalAlpha;
    context.globalAlpha = alpha * flash * 0.55;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 480, 270);
    context.globalAlpha = alpha;
    const ring = progress(t, at.slam, 450);
    context.strokeStyle = `rgba(255, 210, 138, ${1 - ring})`;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(240, titleY, 20 + ring * 200, 0, Math.PI * 2);
    context.stroke();
  }
  drawSparks(context, t, at.slam, 240, titleY, 23);
  drawSparks(context, t, at.slam + 60, 120, titleY, 29);
  drawSparks(context, t, at.slam + 60, 360, titleY, 31);
}

/** 底部滚动条：左侧主色“本期”标签，右侧本期概要与关卡从右滑入，放不下时继续缓慢滚动。 */
function drawTicker(context: CanvasRenderingContext2D, items: readonly string[], t: number, at: OpeningMoments, accent: string): void {
  if (!items.length || t < at.chapters) return;
  const rise = easeOutCubic(progress(t, at.chapters, 260));
  const top = Math.round(tickerTop + (1 - rise) * 20);
  context.fillStyle = "rgba(5, 7, 15, 0.88)";
  context.fillRect(0, top, 480, 18);
  context.fillStyle = accent;
  context.fillRect(0, top, 480, 1);
  const tag = cyberText("▶ 本期", { font: "sans", size: 12, weight: 900, color: cyberColors.ink, outline: null });
  context.fillRect(0, top, tag.width + 14, 18);
  context.drawImage(tag, 7, top + Math.round((18 - tag.height) / 2));
  const text = cyberText(items.join("  ★  "), { font: "sans", size: 12, weight: 700, color: cyberColors.white, outline: null });
  const start = tag.width + 22;
  const slide = easeOutCubic(progress(t, at.chapters + 120, 500));
  const overflow = Math.max(0, start + text.width + 12 - 480);
  const drift = Math.min(overflow, Math.max(0, t - at.chapters - 900) * 0.05);
  context.save();
  context.beginPath();
  context.rect(tag.width + 14, top, 480, 18);
  context.clip();
  context.drawImage(text, Math.round(start + (1 - slide) * 480 - drift), top + Math.round((18 - text.height) / 2));
  context.restore();
}
