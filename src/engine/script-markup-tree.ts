/** 标记里的一个元素：标签名、属性、子节点与所在行号（从 1 开始）。布尔属性的值为 true。 */
export interface MarkupElement {
  tag: string;
  attrs: Record<string, string | true>;
  children: MarkupNode[];
  line: number;
}

/** 标记里的一段文字。 */
export interface MarkupText {
  text: string;
  line: number;
}

/** 元素或文字。 */
export type MarkupNode = MarkupElement | MarkupText;

/** 一条解析错误：行号与原因，可以直接复制给外部 AI 修正。 */
export interface MarkupIssue {
  line: number;
  message: string;
}

const tokenPattern = /<!--[\s\S]*?-->|<\/\s*([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[\w-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>/]+))?)*)\s*(\/?)>/gu;
const attrPattern = /([\w-]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>/]+))?/gu;
const entities: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": "\"", "&#39;": "'", "&nbsp;": " " };

/**
 * 判断文案是不是分镜标记：去掉可能的代码围栏后以 <episode 开头。
 *
 * @param script - 文案原文。
 * @returns 是分镜标记时为 true。
 */
export function isScriptMarkup(script: string): boolean {
  return /^\s*(?:```[\w-]*\s*)?<episode[\s>]/u.test(script);
}

/**
 * 判断节点是不是元素。
 *
 * @param node - 节点。
 * @returns 是元素时为 true。
 */
export function isElement(node: MarkupNode): node is MarkupElement {
  return "tag" in node;
}

/**
 * 把标记文本解析成元素树：容忍代码围栏、注释与大小写；标签不配对时记错误并按就近原则闭合。
 *
 * @param source - 标记原文。
 * @returns 根元素（<episode>，找不到时为 null）与错误清单。
 */
export function parseMarkupTree(source: string): { root: MarkupElement | null; issues: MarkupIssue[] } {
  const issues: MarkupIssue[] = [];
  const document: MarkupElement = { tag: "#document", attrs: {}, children: [], line: 1 };
  const stack: MarkupElement[] = [document];
  const lineAt = lineCounter(source);
  let cursor = 0;
  for (const match of source.matchAll(tokenPattern)) {
    const index = match.index ?? 0;
    pushText(stack.at(-1)!, source.slice(cursor, index), lineAt(cursor));
    cursor = index + match[0].length;
    if (match[0].startsWith("<!--")) continue;
    const line = lineAt(index);
    if (match[1]) { closeElement(stack, match[1].toLowerCase(), line, issues); continue; }
    const element: MarkupElement = { tag: match[2]!.toLowerCase(), attrs: readAttrs(match[3] ?? ""), children: [], line };
    stack.at(-1)!.children.push(element);
    if (!match[4]) stack.push(element);
  }
  pushText(stack.at(-1)!, source.slice(cursor), lineAt(cursor));
  for (const open of stack.slice(1).reverse()) issues.push({ line: open.line, message: `<${open.tag}> 没有闭合，缺少 </${open.tag}>。` });
  const root = document.children.find((node): node is MarkupElement => isElement(node) && node.tag === "episode") ?? null;
  if (!root) issues.push({ line: 1, message: "找不到 <episode> 根标签。" });
  return { root, issues };
}

/**
 * 处理闭合标签：与栈顶匹配时出栈；匹配更深的祖先时报告中间未闭合的标签并一并闭合；完全不匹配时报错并忽略。
 *
 * @param stack - 打开中的元素栈。
 * @param tag - 闭合标签名。
 * @param line - 闭合标签所在行。
 * @param issues - 错误清单。
 * @returns 不返回值。
 */
function closeElement(stack: MarkupElement[], tag: string, line: number, issues: MarkupIssue[]): void {
  const depth = stack.map((element) => element.tag).lastIndexOf(tag);
  if (depth < 1) { issues.push({ line, message: `多余的 </${tag}>，前面没有对应的 <${tag}>。` }); return; }
  for (const open of stack.slice(depth + 1)) issues.push({ line: open.line, message: `<${open.tag}> 没有闭合，在第 ${line} 行 </${tag}> 之前缺少 </${open.tag}>。` });
  stack.length = depth;
}

/**
 * 解析属性串：属性名转小写，值去掉引号并还原实体；没有值的属性记为 true。
 *
 * @param source - 标签里的属性部分。
 * @returns 属性表。
 */
function readAttrs(source: string): Record<string, string | true> {
  const attrs: Record<string, string | true> = {};
  for (const match of source.matchAll(attrPattern)) {
    const raw = match[2];
    attrs[match[1]!.toLowerCase()] = raw === undefined ? true : decode(raw.replace(/^["']|["']$/gu, ""));
  }
  return attrs;
}

/**
 * 追加文字节点；纯空白文字只在已有文字之间保留为一个空格。
 *
 * @param parent - 父元素。
 * @param raw - 原始文字。
 * @param line - 文字开始的行号。
 * @returns 不返回值。
 */
function pushText(parent: MarkupElement, raw: string, line: number): void {
  if (!raw) return;
  const text = decode(raw.replace(/```[\w-]*/gu, ""));
  if (text.trim() || parent.children.length) parent.children.push({ text, line });
}

/**
 * 还原常见 HTML 实体。
 *
 * @param value - 原文。
 * @returns 还原后的文字。
 */
function decode(value: string): string {
  return value.replace(/&(?:lt|gt|amp|quot|#39|nbsp);/gu, (entity) => entities[entity] ?? entity);
}

/**
 * 生成按字符位置查行号的函数。
 *
 * @param source - 原文。
 * @returns 输入字符下标、返回 1 起行号的函数。
 */
function lineCounter(source: string): (index: number) => number {
  const breaks: number[] = [];
  for (let index = source.indexOf("\n"); index >= 0; index = source.indexOf("\n", index + 1)) breaks.push(index);
  return (index) => {
    let low = 0;
    let high = breaks.length;
    while (low < high) { const middle = (low + high) >> 1; if (breaks[middle]! < index) low = middle + 1; else high = middle; }
    return low + 1;
  };
}
