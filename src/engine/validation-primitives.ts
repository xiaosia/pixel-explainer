/**
 * 读取普通对象。
 *
 * @param value - 未信任的输入值。
 * @param label - 出错时展示给用户的字段名。
 * @returns 可按键读取的对象。
 * @throws {Error} 值为空、数组或非对象时抛出。
 */
export function readRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label}必须是对象。`);
  return value as Record<string, unknown>;
}

/**
 * 读取去除首尾空白的非空文本。
 *
 * @param value - 未信任的文本值。
 * @param label - 出错时展示给用户的字段名。
 * @param maxLength - 允许的最大字符数。
 * @returns 去除首尾空白后的文本。
 * @throws {Error} 值不是字符串、为空或超长时抛出。
 */
export function readText(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label}不能为空。`);
  const text = value.trim();
  if ([...text].length > maxLength) throw new Error(`${label}不能超过 ${maxLength} 个字符。`);
  return text;
}

/**
 * 读取数组并限制长度。
 *
 * @param value - 未信任的数组值。
 * @param label - 出错时展示给用户的字段名。
 * @param min - 最少元素数。
 * @param max - 最多元素数。
 * @returns 原数组。
 * @throws {Error} 值不是数组或长度越界时抛出。
 */
export function readList(value: unknown, label: string, min: number, max: number): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    throw new Error(`${label}必须包含 ${min} 到 ${max} 项。`);
  }
  return value;
}

/**
 * 读取位于单期时长内的毫秒区间。
 *
 * @param record - 包含 startMs 与 endMs 的对象。
 * @param durationMs - 单期总时长。
 * @param label - 出错时展示给用户的字段名。
 * @returns 合法的起止毫秒。
 * @throws {Error} 时间不是整数、越界或结束不晚于开始时抛出。
 */
export function readSpan(record: Record<string, unknown>, durationMs: number,
  label: string): { startMs: number; endMs: number } {
  const { startMs, endMs } = record;
  if (!Number.isSafeInteger(startMs) || !Number.isSafeInteger(endMs)) throw new Error(`${label}时间必须是整数毫秒。`);
  const start = startMs as number;
  const end = endMs as number;
  if (start < 0 || end <= start || end > durationMs) throw new Error(`${label}时间必须位于 0 到总时长之间且结束晚于开始。`);
  return { startMs: start, endMs: end };
}

/**
 * 读取位于单期时长内的时间点。
 *
 * @param value - 未信任的毫秒值。
 * @param durationMs - 单期总时长。
 * @param label - 出错时展示给用户的字段名。
 * @returns 合法的整数毫秒。
 * @throws {Error} 不是整数或越界时抛出。
 */
export function readTime(value: unknown, durationMs: number, label: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0 || (value as number) > durationMs) {
    throw new Error(`${label}必须是 0 到总时长之间的整数毫秒。`);
  }
  return value as number;
}

/**
 * 读取限定范围内的有限数值。
 *
 * @param value - 未信任的数值。
 * @param min - 最小值。
 * @param max - 最大值。
 * @param label - 出错时展示给用户的字段名。
 * @returns 合法数值。
 * @throws {Error} 不是有限数或越界时抛出。
 */
export function readNumber(value: unknown, min: number, max: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${label}必须是 ${min} 到 ${max} 之间的数值。`);
  }
  return value;
}

/**
 * 读取有限枚举值。
 *
 * @param value - 未信任的枚举值。
 * @param options - 允许的取值。
 * @param label - 出错时展示给用户的字段名。
 * @returns 命中的枚举值。
 * @throws {Error} 值不在允许列表内时抛出。
 */
export function readChoice<T extends string>(value: unknown, options: readonly T[], label: string): T {
  if (typeof value === "string" && (options as readonly string[]).includes(value)) return value as T;
  throw new Error(`${label}只能是 ${options.join("、")}。`);
}
