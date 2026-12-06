import { atmosphereTones, textureBlends, type AtmosphereLayer, type AtmosphereLayerKind, type PixelAtmosphere } from "@foundation/contracts";
import { libraryIdPattern } from "./effect-input.js";
import { readLibraryMeta } from "./library-meta-input.js";
import { readChoice, readList, readNumber, readRecord, readText } from "./validation-primitives.js";

type Fields = Record<string, unknown>;

/** 图层数量上限：再多画面就糊了，也拖慢导出。 */
const maxLayers = 8;

/**
 * 校验场景的氛围光效编号：none 或符合库编号规则的字符串；是否存在由绘制时查找，找不到就没有光效。
 *
 * @param value - 未信任的编号，缺省按 none。
 * @param label - 出错时展示给用户的字段名。
 * @returns 光效编号。
 * @throws {Error} 编号不是符合规则的字符串时抛出。
 */
export function readAmbience(value: unknown, label: string): string {
  const id = readText(value ?? "none", label, 64);
  if (id !== "none" && !libraryIdPattern.test(id)) throw new Error(`${label}只能是 none 或小写字母、数字和 - 组成的光效编号。`);
  return id;
}

/** 各图层类型的读取函数。强度与数量都有上限，保证再夸张的光效也不会盖住字幕和卡片。 */
const layerReaders: Record<AtmosphereLayerKind, (record: Fields, path: string) => AtmosphereLayer> = {
  rain: (record, path) => ({ kind: "rain", strength: strength(record, path, 0.1, 1) }),
  motes: (record, path) => ({ kind: "motes", strength: strength(record, path, 0, 1) }),
  snow: (record, path) => ({ kind: "snow", count: count(record, path), tone: tone(record, path) }),
  dust: (record, path) => ({ kind: "dust", count: count(record, path), tone: tone(record, path) }),
  fireflies: (record, path) => ({ kind: "fireflies", count: count(record, path), tone: tone(record, path) }),
  embers: (record, path) => ({ kind: "embers", count: count(record, path), tone: tone(record, path) }),
  digital: (record, path) => ({ kind: "digital", count: count(record, path), tone: tone(record, path) }),
  rays: (record, path) => ({ kind: "rays", count: Math.round(readNumber(record.count, 1, 8, `${path}.count`)), tone: tone(record, path), strength: strength(record, path, 0, 1) }),
  fog: (record, path) => ({ kind: "fog", tone: tone(record, path), strength: strength(record, path, 0, 0.8) }),
  flicker: (record, path) => ({ kind: "flicker", tone: tone(record, path), strength: strength(record, path, 0, 0.5), rate: readNumber(record.rate, 1, 20, `${path}.rate`) }),
  grade: (record, path) => ({ kind: "grade", tone: tone(record, path), strength: strength(record, path, 0, 0.7) }),
  scanlines: (record, path) => ({ kind: "scanlines", strength: strength(record, path, 0, 0.6) }),
  grain: (record, path) => ({ kind: "grain", strength: strength(record, path, 0, 0.8) }),
  vignette: (record, path) => ({ kind: "vignette", strength: strength(record, path, 0, 0.8) }),
  texture: (record, path) => readTexture(record, path),
};

/** 贴图文件名：小写字母、数字和 -，扩展名 webp 或 png。 */
const textureFilePattern = /^[a-z0-9][a-z0-9-]{0,39}\.(webp|png)$/u;
/** 随光效带给舞台的图片 data URL 上限，防止规格被撑大。 */
const maxTextureSource = 1_500_000;

/**
 * 读取贴图图层。强度最多 0.9、摆动最多 40 像素；图片没有时 image 为空，舞台不画这一层。
 *
 * @param record - 图层字段。
 * @param path - 字段路径。
 * @returns 贴图图层。
 * @throws {Error} 字段不符合规范时抛出。
 */
function readTexture(record: Fields, path: string): AtmosphereLayer {
  const image = record.image === null || record.image === undefined || record.image === "" ? null : readText(record.image, `${path}.image`, 44);
  if (image !== null && !textureFilePattern.test(image)) throw new Error(`${path}.image 必须是小写字母、数字和 - 组成的 .webp 或 .png 文件名。`);
  const prompt = typeof record.prompt === "string" ? record.prompt.trim().slice(0, 400) : "";
  if (!image && !prompt) throw new Error(`${path} 需要 image（已有图片）或 prompt（用来生成图片的描述）。`);
  const src = typeof record.src === "string" && /^data:image\/(webp|png);base64,/u.test(record.src) && record.src.length <= maxTextureSource ? record.src : undefined;
  return { kind: "texture", image, prompt, blend: readChoice(record.blend ?? "screen", textureBlends, `${path}.blend`),
    place: readChoice(record.place ?? "behind", ["behind", "over"] as const, `${path}.place`), strength: strength(record, path, 0, 0.9),
    scale: readNumber(record.scale ?? 1.2, 1, 2.5, `${path}.scale`), swayX: readNumber(record.swayX ?? 12, 0, 40, `${path}.swayX`),
    swayY: readNumber(record.swayY ?? 6, 0, 40, `${path}.swayY`), ...(src ? { src } : {}) };
}

/**
 * 读取图层的强度字段。
 *
 * @param record - 图层字段。
 * @param path - 字段路径。
 * @param min - 允许的最小值。
 * @param max - 允许的最大值。
 * @returns 强度。
 * @throws {Error} 不是数字或越界时抛出。
 */
function strength(record: Fields, path: string, min: number, max: number): number {
  return readNumber(record.strength, min, max, `${path}.strength`);
}

/**
 * 读取粒子数量：1 到 120 的整数。
 *
 * @param record - 图层字段。
 * @param path - 字段路径。
 * @returns 数量。
 * @throws {Error} 不是数字或越界时抛出。
 */
function count(record: Fields, path: string): number {
  return Math.round(readNumber(record.count, 1, 120, `${path}.count`));
}

/**
 * 读取图层的色调。
 *
 * @param record - 图层字段。
 * @param path - 字段路径。
 * @returns 色调名。
 * @throws {Error} 不在色调表里时抛出。
 */
function tone(record: Fields, path: string): (typeof atmosphereTones)[number] {
  return readChoice(record.tone, atmosphereTones, `${path}.tone`);
}

/**
 * 校验一份 atmosphere.json。错误信息带字段路径，可以直接复制给大模型修正。
 *
 * @param value - 未信任的 JSON 值。
 * @returns 补全缺省值后的光效。
 * @throws {Error} 任何字段不符合 pixel-atmosphere/v1 规范时抛出。
 */
export function readPixelAtmosphere(value: unknown): PixelAtmosphere {
  const record = readRecord(value, "光效");
  if (record.format !== "pixel-atmosphere/v1") throw new Error("format 必须是 \"pixel-atmosphere/v1\"。");
  const id = readText(record.id, "id", 64);
  if (!libraryIdPattern.test(id)) throw new Error("id 只能用小写字母、数字和 -，且以字母或数字开头。");
  const layers = readList(record.layers, "layers", 1, maxLayers).map((item, index) => {
    const path = `layers[${index}]`;
    const fields = readRecord(item, path);
    const kind = readChoice(fields.kind, Object.keys(layerReaders) as AtmosphereLayerKind[], `${path}.kind`);
    return layerReaders[kind](fields, path);
  });
  return {
    format: "pixel-atmosphere/v1", id, name: readText(record.name, "name", 20),
    description: typeof record.description === "string" ? record.description.trim().slice(0, 200) : "",
    enabled: record.enabled !== false, layers, meta: readLibraryMeta(record.meta, new Date(0).toISOString()),
  };
}
