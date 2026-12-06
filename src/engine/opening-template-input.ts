import type { PixelOpeningTemplate } from "@foundation/contracts";
import { readChoice, readList, readRecord, readText } from "./validation-primitives.js";

/**
 * 校验可编辑的片头模板组合，编号保留 none 给无片头选项。
 * @param value - 不可信的模板描述。
 * @returns 规范化模板。
 * @throws {Error} 编号、名称、风格或主色无效时抛出。
 */
export function readOpeningTemplate(value: unknown): PixelOpeningTemplate {
  const record = readRecord(value, "开头模板");
  const id = readText(record.id, "模板编号", 64);
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/u.test(id) || id === "none") throw new Error("模板编号只能用小写字母、数字和连字符，不能为 none。");
  return { id, name: readText(record.name, "模板名称", 40),
    look: readChoice(record.look, ["arcade", "minimal", "terminal", "tv"] as const, "片头风格"),
    accent: readChoice(record.accent, ["cyan", "magenta", "gold", "green"] as const, "片头主色") };
}

/**
 * 校验自定义模板集合，拒绝重复编号或过量条目。
 * @param value - 可选模板集合，旧设置缺省为空。
 * @returns 校验后的模板列表。
 * @throws {Error} 集合结构、模板或编号唯一性无效时抛出。
 */
export function readOpeningTemplates(value: unknown): PixelOpeningTemplate[] {
  const templates = readList(value ?? [], "自定义开头模板", 0, 200).map(readOpeningTemplate);
  if (new Set(templates.map((item) => item.id)).size !== templates.length) throw new Error("自定义开头模板编号重复。");
  return templates;
}
