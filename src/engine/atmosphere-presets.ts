import type { AtmosphereLayer, PixelAtmosphere } from "@foundation/contracts";

/** 内置光效的来源信息：随程序发布。 */
const meta = { author: "内置", license: "随程序发布", version: 1, tags: ["内置"], createdAt: "2026-10-13T00:00:00.000Z" } as const;

/**
 * 构造一个内置光效。
 *
 * @param id - 光效编号。
 * @param name - 中文名。
 * @param description - 一句话说明，会写进导演的光效目录，要写清适合什么情绪和场景。
 * @param layers - 图层，先画的在人物后面，后画的盖在整个画面上。
 * @returns 内置光效。
 */
function preset(id: string, name: string, description: string, layers: AtmosphereLayer[]): PixelAtmosphere {
  return { format: "pixel-atmosphere/v1", id, name, description, enabled: true, layers, meta: { ...meta, tags: [...meta.tags] }, source: "builtin" };
}

/**
 * 内置光效库。rain 与 particles 保持旧版画法，旧项目画面不变；其余是新增的情绪化光效，
 * 调色强度默认柔和，想要电影感的强对比可以在光效里把 grade 的强度调高。
 */
export const builtinAtmospheres: readonly PixelAtmosphere[] = [
  preset("rain", "雨夜", "冷色的细雨，适合街头、深夜、孤独、焦虑的场景", [{ kind: "rain", strength: 1 }]),
  preset("particles", "数据粒子", "缓缓上升的青金色数据微粒，适合数据中心、交易、科技感的场景", [{ kind: "motes", strength: 1 }]),
  preset("neon-rain", "霓虹雨夜", "洋红青色的霓虹闪烁加冷色细雨，适合赛博都市、夜晚的转折与冲突", [
    { kind: "rain", strength: 1 }, { kind: "grade", tone: "cold", strength: 0.35 }, { kind: "flicker", tone: "magenta", strength: 0.2, rate: 5 }, { kind: "vignette", strength: 0.35 }]),
  preset("warm-study", "暖光书房", "暖黄的飘尘与斜射的灯光，适合读书、思考、温馨平静的场景", [
    { kind: "dust", count: 70, tone: "warm" }, { kind: "rays", count: 3, tone: "warm", strength: 0.5 }, { kind: "grade", tone: "warm", strength: 0.3 }, { kind: "vignette", strength: 0.3 }]),
  preset("vault-gold", "金库金光", "金色的光线与上升的火星，适合财富、收获、成功的时刻", [
    { kind: "rays", count: 4, tone: "gold", strength: 0.6 }, { kind: "embers", count: 36, tone: "gold" }, { kind: "grade", tone: "gold", strength: 0.5 }, { kind: "vignette", strength: 0.3 }]),
  preset("tense-cold", "冷色紧张", "冷蓝的薄雾、细微闪烁与扫描线，适合危机、对抗、不安的段落", [
    { kind: "fog", tone: "cold", strength: 0.5 }, { kind: "grade", tone: "cold", strength: 0.4 }, { kind: "flicker", tone: "cold", strength: 0.12, rate: 3 }, { kind: "scanlines", strength: 0.25 }, { kind: "vignette", strength: 0.45 }]),
  preset("dusk-glow", "黄昏尘光", "粉紫的暮光、橙色斜光柱与飘尘，适合回忆、转折、平静下来的时刻", [
    { kind: "rays", count: 3, tone: "orange", strength: 0.55 }, { kind: "dust", count: 50, tone: "pink" }, { kind: "grade", tone: "pink", strength: 0.3 }, { kind: "vignette", strength: 0.3 }]),
  preset("digital-rain", "数字雨", "绿色的数字雨加扫描线与颗粒，适合代码、数据、算法与黑客感的内容", [
    { kind: "digital", count: 26, tone: "green" }, { kind: "grade", tone: "green", strength: 0.2 }, { kind: "scanlines", strength: 0.3 }, { kind: "grain", strength: 0.3 }]),
  preset("snow-night", "雪夜", "安静飘落的雪与冷色调，适合冬天、沉淀、冷静的叙述", [
    { kind: "snow", count: 80, tone: "ice" }, { kind: "grade", tone: "cold", strength: 0.3 }, { kind: "vignette", strength: 0.35 }]),
  preset("fireflies", "萤火夜", "漂浮的萤火虫与青绿的薄雾，适合希望、成长、梦境般的段落", [
    { kind: "fog", tone: "green", strength: 0.3 }, { kind: "fireflies", count: 22, tone: "gold" }, { kind: "grade", tone: "cold", strength: 0.25 }, { kind: "vignette", strength: 0.3 }]),
  preset("retro-crt", "复古屏幕", "扫描线、胶片颗粒与轻微闪烁，适合回顾历史、复古游戏机的感觉", [
    { kind: "scanlines", strength: 0.35 }, { kind: "grain", strength: 0.4 }, { kind: "flicker", tone: "white", strength: 0.06, rate: 8 }, { kind: "vignette", strength: 0.4 }]),
];

/**
 * 光效目录：每行一个“编号：名称，说明”，交给导演在为地点选光效时参考。
 *
 * @param extra - 额外可用的光效（例如音效库式的本地光效）；缺省只列内置。
 * @returns 多行文本。
 */
export function atmosphereCatalog(extra: readonly PixelAtmosphere[] = []): string {
  const all = [...builtinAtmospheres, ...extra.filter((item) => !builtinAtmospheres.some((builtin) => builtin.id === item.id))];
  return all.filter((item) => item.enabled).map((item) => `- ${item.id}：${item.name}，${item.description}`).join("\n");
}
