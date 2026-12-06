import type { LibraryMeta, LibrarySource } from "./pixel-sound.js";

/** 氛围光效可用的色调名：舞台色板里的霓虹色，加暖光与冷光两个调色用的色调。 */
export const atmosphereTones = ["cyan", "ice", "magenta", "pink", "orange", "gold", "green", "red", "white", "warm", "cold"] as const;

/** 氛围光效的色调。 */
export type AtmosphereTone = typeof atmosphereTones[number];

/**
 * 氛围光效的一个图层：先画的在人物后面（粒子、光线、雾），后画的盖在整个画面上（闪烁、调色、扫描线、颗粒、暗角）。
 * rain 与 motes 沿用旧版“雨”和“数据粒子”的画法，保证旧项目画面不变。
 */
export type AtmosphereLayer =
  | { kind: "rain"; strength: number }
  | { kind: "motes"; strength: number }
  | { kind: "snow"; count: number; tone: AtmosphereTone }
  | { kind: "dust"; count: number; tone: AtmosphereTone }
  | { kind: "fireflies"; count: number; tone: AtmosphereTone }
  | { kind: "embers"; count: number; tone: AtmosphereTone }
  | { kind: "digital"; count: number; tone: AtmosphereTone }
  | { kind: "rays"; count: number; tone: AtmosphereTone; strength: number }
  | { kind: "fog"; tone: AtmosphereTone; strength: number }
  | { kind: "flicker"; tone: AtmosphereTone; strength: number; rate: number }
  | { kind: "grade"; tone: AtmosphereTone; strength: number }
  | { kind: "scanlines"; strength: number }
  | { kind: "grain"; strength: number }
  | { kind: "vignette"; strength: number }
  | AtmosphereTextureLayer;

/** 贴图图层的混合方式：screen 与 add 提亮（光斑、光束、雾），soft-light 柔和叠色，normal 直接盖上。 */
export const textureBlends = ["screen", "add", "soft-light", "normal"] as const;

/**
 * 贴图图层：一张图片铺满画面并缓慢摆动，用来做生成式的光束、雾气、玻璃水汽、胶片灰尘等代码很难画的质感。
 * 图片保存在光效文件夹的 textures 里，image 是文件名；prompt 是生成这张图用的提示词，image 为空表示还没有图。
 * src 只在读取后随光效带给舞台（图片的 data URL），不写进描述文件。
 */
export interface AtmosphereTextureLayer {
  kind: "texture";
  image: string | null;
  prompt: string;
  blend: (typeof textureBlends)[number];
  /** behind 画在人物后面，over 盖在整个画面上。 */
  place: "behind" | "over";
  strength: number;
  /** 铺满画面后再放大的倍数，放大才有空间摆动。 */
  scale: number;
  swayX: number;
  swayY: number;
  src?: string;
}

/** 氛围光效图层类型。 */
export type AtmosphereLayerKind = AtmosphereLayer["kind"];

/** 一个氛围光效：若干图层的组合，每个场景（地点）选一个；预览与导出按图层顺序叠加绘制。 */
export interface PixelAtmosphere {
  format: "pixel-atmosphere/v1";
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  layers: AtmosphereLayer[];
  meta: LibraryMeta;
  /** 读取时标注的来源，不写进描述文件。 */
  source?: LibrarySource;
}

/** 光效库列表：内置光效与本地光效合并后的结果。 */
export interface PixelAtmosphereLibrary {
  atmospheres: PixelAtmosphere[];
  issues: { folder: string; message: string }[];
  folder: string;
}
