import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import type { CyberDirectorPlan } from "@foundation/contracts";

export type AssetGenMode = "code" | "auto" | "api";

export interface GenerateAssetsOptions {
  outDir: string;
  mode?: AssetGenMode;
  force?: boolean;
  model?: string;
}

export interface GenerateAssetsResult {
  generated: string[];
  skipped: string[];
  usedApiCount: number;
  usedCodeCount: number;
}

// ============================================================================
// 零依赖纯 Node RGBA PNG 编码器
// ============================================================================
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width: number, height: number, rgba: Uint8Array): Buffer {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw, { level: 6 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ============================================================================
// 确定性伪随机 & 像素画布工具
// ============================================================================
function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type RGBA = [number, number, number, number];

function hexToRgba(hex: string, alpha = 255): RGBA {
  const clean = hex.replace("#", "");
  const n = Number.parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, alpha];
}

function lerpColor(a: RGBA, b: RGBA, t: number): RGBA {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
    Math.round(a[3] + (b[3] - a[3]) * k),
  ];
}

class PixelCanvas {
  readonly data: Uint8Array;
  constructor(readonly width: number, readonly height: number) {
    this.data = new Uint8Array(width * height * 4);
  }

  setPixel(x: number, y: number, c: RGBA): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    const idx = (iy * this.width + ix) * 4;
    if (c[3] === 255 || this.data[idx + 3] === 0) {
      this.data[idx] = c[0];
      this.data[idx + 1] = c[1];
      this.data[idx + 2] = c[2];
      this.data[idx + 3] = c[3];
      return;
    }
    const sa = c[3] / 255;
    const da = this.data[idx + 3]! / 255;
    const oa = sa + da * (1 - sa);
    if (oa <= 0) return;
    this.data[idx] = Math.round((c[0] * sa + this.data[idx]! * da * (1 - sa)) / oa);
    this.data[idx + 1] = Math.round((c[1] * sa + this.data[idx + 1]! * da * (1 - sa)) / oa);
    this.data[idx + 2] = Math.round((c[2] * sa + this.data[idx + 2]! * da * (1 - sa)) / oa);
    this.data[idx + 3] = Math.round(oa * 255);
  }

  fillRect(x: number, y: number, w: number, h: number, c: RGBA): void {
    for (let yy = Math.floor(y); yy < Math.floor(y + h); yy++) {
      for (let xx = Math.floor(x); xx < Math.floor(x + w); xx++) this.setPixel(xx, yy, c);
    }
  }

  fillCircle(cx: number, cy: number, r: number, c: RGBA): void {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) this.setPixel(x, y, c);
      }
    }
  }

  addOutline(color: RGBA): void {
    const copy = new Uint8Array(this.data);
    const alphaAt = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
      return copy[(y * this.width + x) * 4 + 3]!;
    };
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (alphaAt(x, y) > 0) continue;
        if (alphaAt(x - 1, y) > 128 || alphaAt(x + 1, y) > 128 || alphaAt(x, y - 1) > 128 || alphaAt(x, y + 1) > 128) {
          this.setPixel(x, y, color);
        }
      }
    }
  }

  upscaleNearest(factor: number): PixelCanvas {
    const out = new PixelCanvas(this.width * factor, this.height * factor);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const s = (y * this.width + x) * 4;
        const c: RGBA = [this.data[s]!, this.data[s + 1]!, this.data[s + 2]!, this.data[s + 3]!];
        if (c[3] === 0) continue;
        out.fillRect(x * factor, y * factor, factor, factor, c);
      }
    }
    return out;
  }

  toPng(): Buffer {
    return encodePng(this.width, this.height, this.data);
  }
}

// ============================================================================
// 程序化 16-bit 像素场景背景生成（240x135 -> 480x270）
// ============================================================================
type BgTheme = "cyber" | "warm" | "vault" | "tech" | "dusk";

function detectBgTheme(id: string, ambience: string, prompt: string): BgTheme {
  const text = `${id} ${ambience} ${prompt}`.toLowerCase();
  if (/vault|gold|bank|money|finance|金库|财富|银行|交易所/.test(text)) return "vault";
  if (/warm|study|room|office|home|library|wood|书房|房间|办公室|卧室|咖啡/.test(text)) return "warm";
  if (/data|server|code|digital|matrix|lab|terminal|机房|代码|数据|实验室|黑客/.test(text)) return "tech";
  if (/dusk|sunset|street|park|snow|firefl|黄昏|街头|公园|雪|夜晚/.test(text)) return "dusk";
  return "cyber";
}

export function generateCodeBackgroundPng(id: string, ambience: string, prompt: string): Buffer {
  const W = 240;
  const H = 135;
  const floorY = 92; // 底部约 1/3 留空给角色站立
  const canvas = new PixelCanvas(W, H);
  const rand = mulberry32(hashSeed(`bg:${id}:${prompt}`));
  const theme = detectBgTheme(id, ambience, prompt);

  const palettes: Record<BgTheme, { top: RGBA; mid: RGBA; floor1: RGBA; floor2: RGBA; accent1: RGBA; accent2: RGBA; wall: RGBA }> = {
    cyber: {
      top: hexToRgba("#0a0e24"),
      mid: hexToRgba("#1d1942"),
      floor1: hexToRgba("#14182e"),
      floor2: hexToRgba("#0d1021"),
      accent1: hexToRgba("#00e5ff"),
      accent2: hexToRgba("#ff3cac"),
      wall: hexToRgba("#121530"),
    },
    warm: {
      top: hexToRgba("#1e1612"),
      mid: hexToRgba("#38271e"),
      floor1: hexToRgba("#4a3222"),
      floor2: hexToRgba("#302016"),
      accent1: hexToRgba("#ffbe5c"),
      accent2: hexToRgba("#f28b50"),
      wall: hexToRgba("#291c16"),
    },
    vault: {
      top: hexToRgba("#12100a"),
      mid: hexToRgba("#2b2312"),
      floor1: hexToRgba("#221b0e"),
      floor2: hexToRgba("#151109"),
      accent1: hexToRgba("#ffd54f"),
      accent2: hexToRgba("#ff9800"),
      wall: hexToRgba("#1e180d"),
    },
    tech: {
      top: hexToRgba("#071514"),
      mid: hexToRgba("#0e2b2a"),
      floor1: hexToRgba("#0b1f22"),
      floor2: hexToRgba("#071417"),
      accent1: hexToRgba("#39ff9e"),
      accent2: hexToRgba("#00d4ff"),
      wall: hexToRgba("#0b2022"),
    },
    dusk: {
      top: hexToRgba("#1c1533"),
      mid: hexToRgba("#633355"),
      floor1: hexToRgba("#252038"),
      floor2: hexToRgba("#171326"),
      accent1: hexToRgba("#ff9e64"),
      accent2: hexToRgba("#ffd166"),
      wall: hexToRgba("#2b1e3d"),
    },
  };

  const p = palettes[theme];

  // 1. 分级像素渐变背景（8 阶量化，保留复古像素带感）
  for (let y = 0; y < floorY; y++) {
    const step = Math.floor((y / floorY) * 8) / 8;
    const c = lerpColor(p.top, p.mid, step);
    canvas.fillRect(0, y, W, 1, c);
  }

  // 2. 主题特色中景元素
  if (theme === "warm") {
    // 室内墙面护墙板 + 窗户 + 书架剪影
    canvas.fillRect(0, floorY - 18, W, 18, hexToRgba("#3b281e"));
    canvas.fillRect(0, floorY - 19, W, 1, hexToRgba("#5c4030"));
    // 窗框
    const wx = 88;
    const wy = 18;
    canvas.fillRect(wx - 2, wy - 2, 64, 44, hexToRgba("#5c4030"));
    canvas.fillRect(wx, wy, 60, 40, hexToRgba("#162038"));
    canvas.fillCircle(wx + 44, wy + 12, 6, hexToRgba("#ffe9a6"));
    canvas.fillRect(wx + 29, wy, 2, 40, hexToRgba("#5c4030"));
    canvas.fillRect(wx, wy + 19, 60, 2, hexToRgba("#5c4030"));
    // 暖光光束
    for (let i = 0; i < 24; i++) {
      canvas.fillRect(wx - 6 + i, wy + 40 + i * 2, 66, 2, [255, 200, 110, 18]);
    }
  } else if (theme === "tech") {
    // 服务器机柜阵列 + 闪烁灯
    for (let x = 8; x < W - 16; x += 28) {
      const h = 58 + Math.floor(rand() * 18);
      canvas.fillRect(x, floorY - h, 22, h, hexToRgba("#0a191c"));
      canvas.fillRect(x + 1, floorY - h + 1, 20, h - 2, hexToRgba("#11292e"));
      for (let y = floorY - h + 5; y < floorY - 6; y += 6) {
        canvas.fillRect(x + 3, y, 16, 3, hexToRgba("#081316"));
        if (rand() > 0.35) canvas.fillRect(x + 4, y + 1, 2, 1, rand() > 0.3 ? p.accent1 : p.accent2);
        if (rand() > 0.5) canvas.fillRect(x + 8, y + 1, 6, 1, [57, 255, 158, 90]);
      }
    }
  } else if (theme === "vault") {
    // 金库立柱与拱门光晕
    canvas.fillCircle(W / 2, floorY - 26, 34, [255, 210, 80, 24]);
    canvas.fillCircle(W / 2, floorY - 26, 20, [255, 210, 80, 35]);
    for (let x = 14; x < W; x += 44) {
      canvas.fillRect(x, 10, 14, floorY - 10, hexToRgba("#2e2412"));
      canvas.fillRect(x + 2, 10, 3, floorY - 10, hexToRgba("#4d3c1c"));
      canvas.fillRect(x, floorY - 6, 14, 6, p.accent1);
    }
  } else {
    // 赛博 / 黄昏都市天际线 + 星星 + 霓虹窗格
    for (let i = 0; i < 28; i++) {
      canvas.setPixel(Math.floor(rand() * W), Math.floor(rand() * 44), [230, 240, 255, 180]);
    }
    // 远景建筑
    for (let x = 0; x < W; ) {
      const bw = 12 + Math.floor(rand() * 18);
      const bh = 28 + Math.floor(rand() * 44);
      canvas.fillRect(x, floorY - bh, bw - 1, bh, lerpColor(p.wall, p.mid, 0.35));
      x += bw;
    }
    // 近景建筑 + 像素窗户
    for (let x = 4; x < W - 8; ) {
      const bw = 18 + Math.floor(rand() * 20);
      const bh = 22 + Math.floor(rand() * 42);
      const bx = x;
      const by = floorY - bh;
      canvas.fillRect(bx, by, bw - 2, bh, p.wall);
      canvas.fillRect(bx, by, bw - 2, 1, rand() > 0.5 ? p.accent1 : p.accent2);
      for (let wy = by + 4; wy < floorY - 6; wy += 5) {
        for (let wx = bx + 3; wx < bx + bw - 5; wx += 4) {
          if (rand() > 0.45) {
            const wc = rand() > 0.75 ? p.accent2 : rand() > 0.4 ? p.accent1 : hexToRgba("#ffe9a6");
            canvas.fillRect(wx, wy, 2, 3, [wc[0], wc[1], wc[2], 190]);
          }
        }
      }
      x += bw + 4;
    }
  }

  // 3. 干净的像素透视地板（底部 1/3 留空给角色）
  for (let y = floorY; y < H; y++) {
    const t = (y - floorY) / (H - floorY);
    canvas.fillRect(0, y, W, 1, lerpColor(p.floor1, p.floor2, Math.floor(t * 5) / 5));
  }
  // 地平线高光
  canvas.fillRect(0, floorY, W, 1, [p.accent1[0], p.accent1[1], p.accent1[2], 160]);
  // 地板水平透视线
  for (const offset of [6, 14, 24, 36]) {
    if (floorY + offset < H) {
      canvas.fillRect(0, floorY + offset, W, 1, [p.accent1[0], p.accent1[1], p.accent1[2], 45]);
    }
  }

  return canvas.upscaleNearest(2).toPng();
}

// ============================================================================
// 程序化透明像素道具生成（32x32 -> 128x128 透明 PNG）
// ============================================================================
export function generateCodePropPng(id: string, name: string, prompt: string): Buffer {
  const S = 32;
  const c = new PixelCanvas(S, S);
  const text = `${id} ${name} ${prompt}`.toLowerCase();
  const ink = hexToRgba("#0d1018");

  if (/jar|piggy|存钱罐|罐|瓶/.test(text)) {
    const full = /full|装满|满|gold/.test(text);
    c.fillRect(10, 5, 12, 3, hexToRgba("#b87333"));
    c.fillRect(11, 8, 10, 2, hexToRgba("#d9f2ff", 180));
    c.fillRect(8, 10, 16, 17, hexToRgba("#a8e6ff", 160));
    c.fillRect(10, 12, 2, 13, hexToRgba("#ffffff", 180));
    if (full) {
      for (let y = 13; y <= 24; y += 3) {
        for (let x = 10; x <= 20; x += 3) c.fillCircle(x, y, 2, hexToRgba("#ffd54f"));
      }
      c.fillCircle(16, 14, 2, hexToRgba("#fff59d"));
    } else {
      c.fillCircle(14, 24, 2, hexToRgba("#ffd54f"));
      c.fillCircle(18, 24, 2, hexToRgba("#ffca28"));
    }
  } else if (/coin|gold|money|硬币|金币|钱/.test(text)) {
    c.fillCircle(16, 16, 11, hexToRgba("#f59e0b"));
    c.fillCircle(16, 16, 9, hexToRgba("#ffd54f"));
    c.fillRect(15, 11, 2, 10, hexToRgba("#d97706"));
    c.fillRect(13, 13, 6, 2, hexToRgba("#d97706"));
    c.fillRect(11, 10, 3, 2, hexToRgba("#fffbeb"));
  } else if (/desk|table|书桌|桌/.test(text)) {
    c.fillRect(4, 15, 24, 4, hexToRgba("#8d5524"));
    c.fillRect(4, 15, 24, 1, hexToRgba("#c68642"));
    c.fillRect(6, 19, 3, 10, hexToRgba("#6b3e1a"));
    c.fillRect(23, 19, 3, 10, hexToRgba("#6b3e1a"));
    // 桌上小台灯
    c.fillRect(20, 10, 6, 3, hexToRgba("#ffbe5c"));
    c.fillRect(22, 13, 2, 2, hexToRgba("#d1d5db"));
    c.fillRect(19, 13, 8, 2, hexToRgba("#ffe082", 110));
  } else if (/bookshelf|book|书架|书/.test(text)) {
    c.fillRect(6, 4, 20, 25, hexToRgba("#6b3e1a"));
    c.fillRect(8, 6, 16, 21, hexToRgba("#3b2312"));
    const bookColors = ["#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#a855f7"];
    for (const rowY of [7, 14, 21]) {
      c.fillRect(7, rowY + 5, 18, 1, hexToRgba("#8d5524"));
      for (let bx = 9, i = 0; bx < 22; bx += 3, i++) {
        c.fillRect(bx, rowY, 2, 5, hexToRgba(bookColors[(i + rowY) % bookColors.length]!));
      }
    }
  } else if (/computer|laptop|screen|code|ai|chip|电脑|屏幕|代码|芯片/.test(text)) {
    c.fillRect(5, 6, 22, 15, hexToRgba("#334155"));
    c.fillRect(7, 8, 18, 11, hexToRgba("#0f172a"));
    c.fillRect(9, 10, 8, 2, hexToRgba("#38bdf8"));
    c.fillRect(9, 13, 12, 2, hexToRgba("#4ade80"));
    c.fillRect(9, 16, 6, 1, hexToRgba("#f472b6"));
    c.fillRect(13, 21, 6, 3, hexToRgba("#475569"));
    c.fillRect(9, 24, 14, 2, hexToRgba("#64748b"));
  } else if (/chart|graph|stock|k线|图表|股票|曲线/.test(text)) {
    c.fillRect(5, 6, 22, 20, hexToRgba("#1e293b"));
    c.fillRect(7, 23, 18, 1, hexToRgba("#94a3b8"));
    c.fillRect(8, 19, 3, 4, hexToRgba("#38bdf8"));
    c.fillRect(12, 16, 3, 7, hexToRgba("#38bdf8"));
    c.fillRect(16, 13, 3, 10, hexToRgba("#22c55e"));
    c.fillRect(20, 9, 3, 14, hexToRgba("#facc15"));
  } else if (/rocket|火箭/.test(text)) {
    c.fillRect(13, 7, 6, 13, hexToRgba("#e2e8f0"));
    c.fillRect(14, 4, 4, 3, hexToRgba("#ef4444"));
    c.fillRect(10, 16, 3, 5, hexToRgba("#ef4444"));
    c.fillRect(19, 16, 3, 5, hexToRgba("#ef4444"));
    c.fillCircle(16, 12, 2, hexToRgba("#38bdf8"));
    c.fillRect(14, 20, 4, 5, hexToRgba("#f97316"));
    c.fillRect(15, 22, 2, 4, hexToRgba("#fde047"));
  } else {
    // 通用精致像素发光道具箱/能量核心
    const rand = mulberry32(hashSeed(`prop:${id}:${name}`));
    const accentChoices = ["#38bdf8", "#f472b6", "#facc15", "#4ade80", "#a78bfa", "#fb923c"];
    const main = hexToRgba(accentChoices[Math.floor(rand() * accentChoices.length)]!);
    const dark = lerpColor(main, hexToRgba("#0f172a"), 0.55);
    const light = lerpColor(main, hexToRgba("#ffffff"), 0.45);
    c.fillRect(7, 7, 18, 18, dark);
    c.fillRect(9, 9, 14, 14, main);
    c.fillRect(10, 10, 12, 2, light);
    c.fillCircle(16, 16, 4, light);
  }

  c.addOutline(ink);
  return c.upscaleNearest(4).toPng();
}

// ============================================================================
// 可选 OpenAI 兼容生图 API 调用
// ============================================================================
async function generateApiImage(prompt: string, isProp: boolean, modelOverride?: string): Promise<Buffer> {
  const apiKey = process.env.IMAGE_API_KEY || process.env.OPENAI_API_KEY || "";
  if (!apiKey) throw new Error("未设置环境变量 IMAGE_API_KEY 或 OPENAI_API_KEY。");
  const baseUrl = (process.env.IMAGE_BASE_URL || process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = modelOverride || process.env.IMAGE_MODEL || "gpt-image-1";

  const body: Record<string, unknown> = {
    model,
    prompt,
    size: isProp ? "1024x1024" : "1536x1024",
    n: 1,
  };
  if (isProp) body.background = "transparent";

  const res = await fetch(`${baseUrl}/images/generations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`生图接口错误 (${res.status})：${(await res.text()).slice(0, 300)}`);
  }
  const json = (await res.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
  const first = json.data?.[0];
  if (first?.b64_json) return Buffer.from(first.b64_json, "base64");
  if (first?.url) {
    const imgRes = await fetch(first.url);
    return Buffer.from(await imgRes.arrayBuffer());
  }
  throw new Error("生图接口未返回有效图片数据。");
}

/**
 * 道具后续状态图：以基础状态图为参考调用 /images/edits 重绘，确保多状态是同一个物件。
 */
async function editApiPropStateImage(baseImagePath: string, statePrompt: string, modelOverride?: string): Promise<Buffer> {
  const apiKey = process.env.IMAGE_API_KEY || process.env.OPENAI_API_KEY || "";
  if (!apiKey) throw new Error("未设置环境变量 IMAGE_API_KEY 或 OPENAI_API_KEY。");
  const baseUrl = (process.env.IMAGE_BASE_URL || process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = modelOverride || process.env.IMAGE_MODEL || "gpt-image-1";

  const form = new FormData();
  form.append("model", model);
  form.append(
    "prompt",
    `Keep the exact same pixel art game item, silhouette, angle and scale as the reference image, only apply this state change: ${statePrompt}. Transparent PNG background, no text.`,
  );
  form.append("size", "1024x1024");
  form.append("background", "transparent");
  const blob = new Blob([readFileSync(baseImagePath)], { type: "image/png" });
  form.append("image", blob, path.basename(baseImagePath));

  const res = await fetch(`${baseUrl}/images/edits`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!res.ok) {
    throw new Error(`参考图重绘接口错误 (${res.status})：${(await res.text()).slice(0, 300)}`);
  }
  const json = (await res.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
  const first = json.data?.[0];
  if (first?.b64_json) return Buffer.from(first.b64_json, "base64");
  if (first?.url) {
    const imgRes = await fetch(first.url);
    return Buffer.from(await imgRes.arrayBuffer());
  }
  throw new Error("参考图重绘接口未返回有效图片数据。");
}

/**
 * 为导演方案中的所有地点与道具（含状态图）批量生成 PNG 素材。
 * 默认 mode="code" 使用纯代码生成；mode="auto" 检测到 API Key 时调模型，否则代码生成；mode="api" 强制调模型。
 * API 模式下，道具的后续状态会以基础状态图为参考调用 /images/edits 重绘，保证同一物件外观一致。
 */
export async function generateAssetsForPlan(
  plan: CyberDirectorPlan,
  options: GenerateAssetsOptions,
): Promise<GenerateAssetsResult> {
  const mode: AssetGenMode = options.mode ?? "code";
  const hasApiKey = Boolean(process.env.IMAGE_API_KEY || process.env.OPENAI_API_KEY);
  const wantApi = mode === "api" || (mode === "auto" && hasApiKey);

  if (mode === "api" && !hasApiKey) {
    throw new Error("已指定 --mode api，但未设置 IMAGE_API_KEY 或 OPENAI_API_KEY。");
  }

  mkdirSync(options.outDir, { recursive: true });
  const generated: string[] = [];
  const skipped: string[] = [];
  let usedApiCount = 0;
  let usedCodeCount = 0;

  // 1. 生成地点背景
  for (const loc of plan.locations) {
    const file = path.join(options.outDir, `bg-${loc.id}.png`);
    if (existsSync(file) && !options.force) {
      skipped.push(path.basename(file));
      continue;
    }
    let bytes: Buffer;
    if (wantApi) {
      try {
        console.log(`[api] 生成场景背景 ${loc.id}...`);
        bytes = await generateApiImage(loc.prompt, false, options.model);
        usedApiCount++;
      } catch (err) {
        if (mode === "api") throw err;
        console.warn(`[warn] 场景 ${loc.id} API 生图失败，降级为代码生成：${err instanceof Error ? err.message : err}`);
        bytes = generateCodeBackgroundPng(loc.id, loc.ambience ?? "none", loc.prompt);
        usedCodeCount++;
      }
    } else {
      console.log(`[code] 程序化生成场景背景 ${loc.id}...`);
      bytes = generateCodeBackgroundPng(loc.id, loc.ambience ?? "none", loc.prompt);
      usedCodeCount++;
    }
    writeFileSync(file, bytes);
    generated.push(path.basename(file));
  }

  // 2. 生成道具及状态图（先出基础图，后续状态在 API 模式下基于基础图做图生图）
  for (const prop of plan.props) {
    const baseFile = path.join(options.outDir, `prop-${prop.id}.png`);
    if (existsSync(baseFile) && !options.force) {
      skipped.push(path.basename(baseFile));
    } else {
      let bytes: Buffer;
      if (wantApi) {
        try {
          console.log(`[api] 生成道具基础图 ${prop.id}...`);
          bytes = await generateApiImage(prop.prompt, true, options.model);
          usedApiCount++;
        } catch (err) {
          if (mode === "api") throw err;
          console.warn(`[warn] 道具 ${prop.id} API 生图失败，降级为代码生成：${err instanceof Error ? err.message : err}`);
          bytes = generateCodePropPng(prop.id, prop.name, prop.prompt);
          usedCodeCount++;
        }
      } else {
        console.log(`[code] 程序化生成道具 ${prop.id}...`);
        bytes = generateCodePropPng(prop.id, prop.name, prop.prompt);
        usedCodeCount++;
      }
      writeFileSync(baseFile, bytes);
      generated.push(path.basename(baseFile));
    }

    for (const st of prop.states ?? []) {
      const stateKey = `${prop.id}-${st.id}`;
      const stateFile = path.join(options.outDir, `prop-${stateKey}.png`);
      if (existsSync(stateFile) && !options.force) {
        skipped.push(path.basename(stateFile));
        continue;
      }
      let bytes: Buffer;
      if (wantApi && existsSync(baseFile)) {
        try {
          console.log(`[api-edit] 基于参考图重绘道具状态 ${stateKey}...`);
          bytes = await editApiPropStateImage(baseFile, st.prompt, options.model);
          usedApiCount++;
        } catch (err) {
          if (mode === "api") throw err;
          console.warn(`[warn] 道具状态 ${stateKey} 参考图重绘失败，降级为代码生成：${err instanceof Error ? err.message : err}`);
          bytes = generateCodePropPng(stateKey, `${prop.name}-${st.name}`, `${prop.prompt}, ${st.prompt}`);
          usedCodeCount++;
        }
      } else {
        console.log(`[code] 程序化生成道具状态 ${stateKey}...`);
        bytes = generateCodePropPng(stateKey, `${prop.name}-${st.name}`, `${prop.prompt}, ${st.prompt}`);
        usedCodeCount++;
      }
      writeFileSync(stateFile, bytes);
      generated.push(path.basename(stateFile));
    }
  }

  return { generated, skipped, usedApiCount, usedCodeCount };
}
