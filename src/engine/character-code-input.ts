import type { LibraryAccessory, LibraryArmShape, LibraryCodeSource, LibraryPixels, LibraryPoint } from "@foundation/contracts";
import { readList, readNumber, readRecord } from "./validation-primitives.js";

type Fields = Record<string, unknown>;

/** 单个零件网格的最大边长。 */
const maximumSide = 64;
const colorPattern = /^#[0-9a-f]{6}$/iu;
const eyeKinds = ["open", "closed", "happy", "sad", "angry", "shock"] as const;
const mouthKinds = ["closed", "open", "smile", "frown"] as const;

/**
 * 校验代码角色（pixel-character/v1）。错误信息写明字段路径与原因，可以直接复制给 AI 让它修正。
 *
 * @param value - 未信任的角色 JSON。
 * @returns 代码角色。
 * @throws {Error} 格式、色板、网格或连接点不合法时抛出。
 */
export function readCodeSource(value: unknown): LibraryCodeSource {
  const record = readRecord(value, "角色 JSON");
  if (record.format !== "pixel-character/v1") throw new Error("format 必须是 \"pixel-character/v1\"。");
  const palette = readPalette(record.palette);
  const grid = (input: unknown, path: string) => readPixels(input, path, palette);
  const body = readRecord(record.body, "body");
  const bodyPixels = grid(body.pixels, "body.pixels");
  const head = readRecord(record.head, "head");
  const headPixels = grid(head.pixels, "head.pixels");
  const arm = readRecord(record.arm, "arm");
  const leg = readRecord(record.leg, "leg");
  const legPixels = grid(leg.pixels, "leg.pixels");
  const eyes = readRecord(record.eyes, "eyes");
  const mouth = readRecord(record.mouth, "mouth");
  return {
    format: "pixel-character/v1",
    palette,
    body: { pixels: bodyPixels, neck: readPoint(body.neck, "body.neck", bodyPixels), shoulder: readPoint(body.shoulder, "body.shoulder", bodyPixels),
      hip: readPoint(body.hip, "body.hip", bodyPixels), depth: Math.round(readNumber(body.depth ?? 2, 0, 12, "body.depth")) },
    head: { pixels: headPixels, neck: readPoint(head.neck, "head.neck", headPixels), eyes: readPoint(head.eyes, "head.eyes", headPixels),
      mouth: readPoint(head.mouth, "head.mouth", headPixels) },
    arm: { down: readArm(arm.down, "arm.down", palette),
      ...(arm.up == null ? {} : { up: readArm(arm.up, "arm.up", palette) }),
      ...(arm.forward == null ? {} : { forward: readArm(arm.forward, "arm.forward", palette) }) },
    leg: { pixels: legPixels, hip: readPoint(leg.hip, "leg.hip", legPixels) },
    eyes: readVariants(eyes, eyeKinds, ["open", "closed"], "eyes", palette) as LibraryCodeSource["eyes"],
    mouth: readVariants(mouth, mouthKinds, ["closed", "open"], "mouth", palette) as LibraryCodeSource["mouth"],
    accessories: readList(record.accessories ?? [], "accessories", 0, 12).map((item, index) => readAccessory(item, `accessories[${index}]`, palette)),
  };
}

/** 校验色板：键为单个可见字符（不能是 "."），值为 #rrggbb。 */
function readPalette(value: unknown): Record<string, string> {
  const record = readRecord(value, "palette");
  const entries = Object.entries(record);
  if (!entries.length || entries.length > 48) throw new Error("palette 需要 1 到 48 种颜色。");
  for (const [key, color] of entries) {
    if ([...key].length !== 1 || key === "." || /\s/u.test(key)) throw new Error(`palette 的键 "${key}" 必须是单个字符，且不能是 "." 或空格。`);
    if (typeof color !== "string" || !colorPattern.test(color)) throw new Error(`palette.${key} 必须是 #rrggbb 格式的颜色。`);
  }
  return Object.fromEntries(entries.map(([key, color]) => [key, (color as string).toLowerCase()]));
}

/**
 * 校验字符画网格：行数与每行宽度在 1–64 之间，各行等宽，字符都在色板中或为 "."。
 *
 * @returns 网格。
 */
function readPixels(value: unknown, path: string, palette: Record<string, string>): LibraryPixels {
  if (!Array.isArray(value) || !value.length || value.length > maximumSide) throw new Error(`${path} 必须是 1 到 ${maximumSide} 行的字符串数组。`);
  const width = typeof value[0] === "string" ? [...value[0]].length : 0;
  if (width < 1 || width > maximumSide) throw new Error(`${path} 每行宽度必须在 1 到 ${maximumSide} 之间。`);
  value.forEach((row, index) => {
    if (typeof row !== "string") throw new Error(`${path}[${index}] 必须是字符串。`);
    const chars = [...row];
    if (chars.length !== width) throw new Error(`${path}[${index}] 宽度是 ${chars.length}，必须和第一行一样是 ${width}。`);
    const unknown = chars.find((char) => char !== "." && !(char in palette));
    if (unknown) throw new Error(`${path}[${index}] 使用了色板中没有的字符 "${unknown}"。`);
  });
  if (!value.some((row: string) => /[^.]/u.test(row))) throw new Error(`${path} 不能全是透明。`);
  return value as string[];
}

/** 校验连接点：两个整数，落在网格范围内（允许等于宽高，表示边缘）。 */
function readPoint(value: unknown, path: string, pixels: LibraryPixels): LibraryPoint {
  const width = [...pixels[0]!].length;
  if (!Array.isArray(value) || value.length !== 2 || !value.every((item) => Number.isInteger(item))) throw new Error(`${path} 必须是两个整数 [x, y]。`);
  const [x, y] = value as [number, number];
  if (x < 0 || y < 0 || x > width || y > pixels.length) throw new Error(`${path} = [${x}, ${y}] 超出网格范围（宽 ${width}，高 ${pixels.length}）。`);
  return [x, y];
}

/** 校验手臂造型。 */
function readArm(value: unknown, path: string, palette: Record<string, string>): LibraryArmShape {
  const record = readRecord(value, path);
  const pixels = readPixels(record.pixels, `${path}.pixels`, palette);
  return { pixels, shoulder: readPoint(record.shoulder, `${path}.shoulder`, pixels), hand: readPoint(record.hand, `${path}.hand`, pixels) };
}

/** 校验眼睛或嘴的表情变体：必填项缺失时报错，未知键报错。 */
function readVariants(record: Fields, kinds: readonly string[], required: readonly string[], path: string, palette: Record<string, string>) {
  const extra = Object.keys(record).find((key) => !kinds.includes(key));
  if (extra) throw new Error(`${path}.${extra} 不是支持的表情，可用：${kinds.join("、")}。`);
  for (const key of required) if (record[key] == null) throw new Error(`${path}.${key} 必须提供。`);
  return Object.fromEntries(Object.entries(record).filter(([, item]) => item != null)
    .map(([key, item]) => [key, readPixels(item, `${path}.${key}`, palette)]));
}

/** 校验配饰。 */
function readAccessory(value: unknown, path: string, palette: Record<string, string>): LibraryAccessory {
  const record = readRecord(value, path);
  if (record.on !== "head" && record.on !== "body") throw new Error(`${path}.on 只能是 "head" 或 "body"。`);
  const at = record.at;
  if (!Array.isArray(at) || at.length !== 2 || !at.every((item) => Number.isInteger(item) && Math.abs(item) <= maximumSide)) {
    throw new Error(`${path}.at 必须是两个整数 [x, y]（可以为负数，表示超出所挂零件）。`);
  }
  return { on: record.on, at: [at[0], at[1]], front: record.front === true, pixels: readPixels(record.pixels, `${path}.pixels`, palette) };
}
