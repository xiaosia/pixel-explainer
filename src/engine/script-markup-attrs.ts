import { isElement, type MarkupElement } from "./script-markup-tree.js";

/** 不写进节拍字段的属性：编号、指向与结束标记由解析器自己处理。 */
const reservedAttrs = new Set(["id", "of", "use"]);

/** 始终按文字读取的属性：写成纯数字（如 text="0"）也不转成数值。 */
const textAttrs = new Set(["text", "title", "label", "kicker", "source", "tagline", "name", "prompt", "headline", "prefix", "suffix",
  "counter-label", "counter-prefix", "question", "icon"]);

/**
 * 读取字符串属性。
 *
 * @param element - 元素。
 * @param name - 属性名（小写）。
 * @returns 去掉首尾空白的值；没写或是布尔属性时为空串。
 */
export function attr(element: MarkupElement, name: string): string {
  const value = element.attrs[name];
  return typeof value === "string" ? value.trim() : "";
}

/**
 * 读取编号属性并规范成小写。
 *
 * @param element - 元素。
 * @param name - 属性名。
 * @returns 小写编号；没写时为空串。
 */
export function idAttr(element: MarkupElement, name: string): string {
  return attr(element, name).toLowerCase();
}

/**
 * 元素里的全部文字（含子元素里的文字），空白压成一个空格。
 *
 * @param element - 元素。
 * @returns 文字。
 */
export function textContent(element: MarkupElement): string {
  return element.children.map((node) => isElement(node) ? textContent(node) : node.text).join("").replace(/\s+/gu, " ").trim();
}

/**
 * 元素的子元素。
 *
 * @param element - 元素。
 * @param tag - 只要这个标签名的子元素；省略时返回全部。
 * @returns 子元素列表。
 */
export function childElements(element: MarkupElement, tag?: string): MarkupElement[] {
  return element.children.filter((node): node is MarkupElement => isElement(node) && (!tag || node.tag === tag));
}

/**
 * 把属性值转换成方案字段值：数字串转数字，true/false 转布尔，空格分隔的数字串转数字数组。
 *
 * @param value - 属性值。
 * @returns 方案字段值。
 */
export function fieldValue(value: string | true): unknown {
  if (value === true || value === "true") return true;
  if (value === "false") return false;
  const trimmed = value.trim().replace(/,(?=\d{3}\b)/gu, "");
  if (/^-?\d+(?:\.\d+)?$/u.test(trimmed)) return Number(trimmed);
  if (/^-?\d+(?:\.\d+)?(?:[\s,]+-?\d+(?:\.\d+)?)+$/u.test(trimmed)) return trimmed.split(/[\s,]+/u).map(Number);
  return value.trim();
}

/**
 * 把元素属性转成方案字段：属性名从连字符转驼峰（hair-color → hairColor），跳过保留属性与指定属性。
 *
 * @param element - 元素。
 * @param skip - 额外跳过的属性名。
 * @returns 字段表。
 */
export function attrFields(element: MarkupElement, skip: readonly string[] = []): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(element.attrs)) {
    if (reservedAttrs.has(name) || skip.includes(name)) continue;
    const key = name.replace(/-([a-z])/gu, (_, letter: string) => letter.toUpperCase());
    fields[key] = textAttrs.has(name) ? (value === true ? "" : value.trim()) : fieldValue(value);
  }
  return fields;
}
