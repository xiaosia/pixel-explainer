import { defaultOpeningOptions, defaultOpeningTemplate, noOpeningTemplateId, pixelOpeningTemplates, type CyberEpisode, type PixelOpening,
  type PixelOpeningLibrary, type PixelOpeningOptions, type PixelOpeningTemplate } from "@foundation/contracts";
import { readChoice, readNumber, readRecord } from "./validation-primitives.js";
import { readOpeningTemplates } from "./opening-template-input.js";

/**
 * 校验片头设置；缺少的字段用 base 补齐。
 *
 * @param value - 未信任的片头设置。
 * @param base - 缺省值。
 * @returns 片头设置。
 * @throws {Error} 字段不合法时抛出。
 */
export function readOpeningOptions(value: unknown, base: PixelOpeningOptions = defaultOpeningOptions): PixelOpeningOptions {
  const record = readRecord(value ?? {}, "片头设置");
  return {
    showChannel: flag(record.showChannel, base.showChannel),
    loading: optionalText(record.loading ?? base.loading, "读取文字", 16) || base.loading || defaultOpeningOptions.loading,
    durationMs: Math.round(readNumber(record.durationMs ?? base.durationMs, 2_000, 6_000, "片头时长")),
    showTagline: flag(record.showTagline, base.showTagline), showChapters: flag(record.showChapters, base.showChapters),
    showSummary: flag(record.showSummary, base.showSummary),
    credit: readChoice(record.credit ?? base.credit, ["both", "channel", "title", "custom", "none"] as const, "右上角署名"),
    creditText: optionalText(record.creditText ?? base.creditText, "自定义署名", 24),
  };
}

/**
 * 校验全局开头模板设置。旧版设置保存的是可编辑模板列表（含频道名、读取文字等），
 * 按其默认模板的风格与主色换成内置模板，文字与显示设置转为项目片头设置的默认值。
 *
 * @param value - 未信任的设置。
 * @param legacy - 更早版本渲染风格中的频道名与署名。
 * @returns 开头模板设置。
 * @throws {Error} 字段不合法时抛出。
 */
export function readOpeningLibrary(value: unknown, legacy: Record<string, unknown> = {}): PixelOpeningLibrary {
  if (value == null) {
    return { defaultId: defaultOpeningTemplate.id,
      defaults: readOpeningOptions({ ...(typeof legacy.channel === "string" ? { showChannel: legacy.channel.trim() !== "" } : {}),
        ...(legacy.credit ? { credit: legacy.credit } : {}) }) };
  }
  const record = readRecord(value, "开头模板设置");
  if (Array.isArray(record.templates)) {
    const templates = record.templates.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object");
    const old = templates.find((item) => item.id === record.defaultId) ?? templates[0] ?? {};
    const channel = typeof old.channel === "string" ? old.channel.trim() : "";
    return { defaultId: openingTemplateById(`${String(old.look)}-${String(old.accent)}`)?.id ?? defaultOpeningTemplate.id,
      defaults: readOpeningOptions({ ...old, showChannel: channel !== "" }) };
  }
  const customTemplates = readOpeningTemplates(record.customTemplates);
  return { defaultId: openingTemplateById(record.defaultId, customTemplates)?.id ?? defaultOpeningTemplate.id,
    defaults: readOpeningOptions(record.defaults), ...(customTemplates.length ? { customTemplates } : {}) };
}

/**
 * 按编号取开头模板，自定义同名项优先。
 *
 * @param id - 模板编号。
 * @param custom - 保存的自定义模板。
 * @returns 模板；不存在时返回 null。
 */
export function openingTemplateById(id: unknown, custom: readonly PixelOpeningTemplate[] = []): PixelOpeningTemplate | null {
  return custom.find((item) => item.id === id) ?? pixelOpeningTemplates.find((item) => item.id === id) ?? null;
}

/**
 * 合并内置与自定义模板，供软件列表和 MCP 使用同一份目录。
 * @param library - 已校验的全局片头设置。
 * @returns 去重后的模板列表，自定义同名项覆盖内置项。
 */
export function openingTemplates(library: PixelOpeningLibrary): PixelOpeningTemplate[] {
  return [...new Map([...pixelOpeningTemplates, ...(library.customTemplates ?? [])].map((item) => [item.id, item])).values()];
}

/**
 * 按项目选择取模板：空字符串或找不到时用默认模板，"none" 返回 null。
 *
 * @param library - 全局开头模板设置。
 * @param templateId - 项目选择的模板编号。
 * @returns 模板或 null。
 */
export function pickOpeningTemplate(library: PixelOpeningLibrary, templateId: string): PixelOpeningTemplate | null {
  if (templateId === noOpeningTemplateId) return null;
  return openingTemplateById(templateId, library.customTemplates) ?? openingTemplateById(library.defaultId, library.customTemplates) ?? defaultOpeningTemplate;
}

/**
 * 合成舞台使用的片头设置。
 *
 * @param template - 模板外观。
 * @param options - 项目片头设置。
 * @param channel - 项目频道名。
 * @returns 完整片头设置。
 */
export function resolveOpening(template: PixelOpeningTemplate, options: PixelOpeningOptions, channel: string): PixelOpening {
  return { ...template, ...options, channel };
}

/**
 * 把项目当前的频道名与片头设置套到规格上，让频道名、读取文字、显示内容与署名的修改不必重新编排即可在预览与导出中生效。
 *
 * @param episode - 赛博规格。
 * @param project - 项目的频道名与片头设置；为 null 时原样返回。
 * @param library - 全局开头模板设置，项目没有片头设置时取其默认值。
 * @returns 套用后的规格。
 */
export function withProjectOpening(episode: CyberEpisode, project: { channel: string; opening: PixelOpeningOptions | null } | null,
  library: PixelOpeningLibrary): CyberEpisode {
  if (!project) return episode;
  return { ...episode, channel: project.channel || episode.channel, opening: project.opening ?? library.defaults };
}

/** 可以为空的文字。 */
function optionalText(value: unknown, label: string, max: number): string {
  if (typeof value !== "string") throw new Error(`${label}必须是文字。`);
  const text = value.trim();
  if ([...text].length > max) throw new Error(`${label}不能超过 ${max} 个字。`);
  return text;
}

function flag(value: unknown, fallback: boolean): boolean {
  return value === undefined ? fallback : value === true;
}
