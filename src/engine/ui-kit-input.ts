import { cyberUiComponents, cyberUiVariants, pixelUiShapes, pixelUiSkins, pixelUiSurfaces, pixelUiTitles, type PixelUiKit, type PixelUiPalette } from "@foundation/contracts";
import { readChoice, readList, readRecord, readText } from "./validation-primitives.js";

const paletteKeys = ["fill", "inner", "border", "light", "shadow", "accent", "good", "bad", "text", "dim"] as const;
const hexColor = /^#[0-9a-fA-F]{6}$/u;

/**
 * 读取十六进制颜色（#rrggbb）。
 *
 * @param value - 未信任的颜色值。
 * @param label - 出错时展示的字段名。
 * @returns 小写的颜色文本。
 * @throws {Error} 不是 #rrggbb 格式时抛出。
 */
function readColor(value: unknown, label: string): string {
  if (typeof value !== "string" || !hexColor.test(value)) throw new Error(`${label}必须是 #rrggbb 格式的颜色。`);
  return value.toLowerCase();
}

/**
 * 读取配色：十个颜色字段都必须存在。
 *
 * @param value - 未信任的配色对象。
 * @returns 配色。
 * @throws {Error} 缺少字段或颜色格式错误时抛出。
 */
function readPalette(value: unknown): PixelUiPalette {
  const record = readRecord(value, "界面库配色");
  return Object.fromEntries(paletteKeys.map((key) => [key, readColor(record[key], `配色 ${key}`)])) as unknown as PixelUiPalette;
}

/**
 * 读取边框参数：粗细、凸起、四角装饰、外发光强度（上限 0.6，避免大面积发白），以及外形、质感与标题样式（缺省为方块、纯色、标签页）。
 *
 * @param value - 未信任的边框对象。
 * @returns 边框参数。
 * @throws {Error} 字段不合法时抛出。
 */
function readFrame(value: unknown): PixelUiKit["frame"] {
  const record = readRecord(value, "界面库边框");
  const border = Number(record.border);
  if (![1, 2, 3].includes(border)) throw new Error("边框粗细只能是 1、2、3。");
  const glow = Number(record.glow ?? 0);
  if (!Number.isFinite(glow) || glow < 0 || glow > 0.6) throw new Error("外发光强度必须是 0 到 0.6 之间的数值。");
  return { border: border as 1 | 2 | 3, bevel: record.bevel !== false, corner: readChoice(record.corner ?? "rivet", ["rivet", "notch", "none"] as const, "四角装饰"), glow,
    shape: readChoice(record.shape ?? "block", pixelUiShapes, "窗口外形"), surface: readChoice(record.surface ?? "solid", pixelUiSurfaces, "窗口质感"),
    title: readChoice(record.title ?? "tab", pixelUiTitles, "标题样式") };
}

/**
 * 校验界面库（kit.json 的内容，也用于规格里嵌入的界面库快照）：配色、边框参数、字体、动效档位、组件变体与图标对应。
 * 组件变体只保留已实现的版式，未知版式直接丢弃、按默认版式画，避免旧界面库因此读不出来。
 *
 * @param value - 未信任的界面库。
 * @returns 规范化的界面库。
 * @throws {Error} 编号不合法、配色缺失、变体指向未知组件或字段超长时抛出。
 */
export function readPixelUiKit(value: unknown): PixelUiKit {
  const record = readRecord(value, "界面库");
  const id = readText(record.id, "界面库编号", 64);
  if (!/^[a-z0-9-]+$/u.test(id)) throw new Error("界面库编号只能用小写字母、数字和 -。");
  const variants = readRecord(record.variants ?? {}, "界面库版式变体");
  const icons = readRecord(record.icons ?? {}, "界面库图标对应");
  for (const key of Object.keys(variants)) if (!(cyberUiComponents as readonly string[]).includes(key)) throw new Error(`版式变体指向了未知组件 ${key}。`);
  return {
    id, name: readText(record.name, "界面库名称", 24),
    description: typeof record.description === "string" ? record.description.trim().slice(0, 200) : "",
    tags: readList(record.tags ?? [], "界面库标签", 0, 12).map((tag, index) => readText(tag, `第 ${index + 1} 个标签`, 12)),
    palette: readPalette(record.palette), frame: readFrame(record.frame), skin: readChoice(record.skin ?? "pixel", pixelUiSkins, "界面库皮肤"),
    font: readChoice(record.font ?? "sans", ["sans", "mono"] as const, "界面库字体"),
    motion: readChoice(record.motion ?? "snappy", ["snappy", "bouncy", "soft"] as const, "界面库动效"),
    variants: Object.fromEntries(Object.entries(variants).map(([key, name]) => [key, readText(name, `组件 ${key} 的变体`, 24)])
      .filter(([key, name]) => (cyberUiVariants as Record<string, readonly string[]>)[key]?.includes(name))),
    icons: Object.fromEntries(Object.entries(icons).map(([key, name]) => [readText(key, "图标名", 24), readText(name, `图标 ${key} 的对应`, 24)])),
  };
}
