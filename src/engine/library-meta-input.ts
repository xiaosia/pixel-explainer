import type { LibraryMeta } from "@foundation/contracts";
import { readNumber, readRecord } from "./validation-primitives.js";

/**
 * 读取资源描述文件里的来源信息块；缺省补默认值，作者与许可证为空时写成未标注，方便以后汇总公共素材。
 *
 * @param value - 未信任的 meta 字段，可以缺省。
 * @param createdAt - 缺省时使用的创建时间（ISO 字符串）。
 * @returns 补全后的来源信息。
 * @throws {Error} meta 存在但不是对象，或字段类型不对时抛出。
 */
export function readLibraryMeta(value: unknown, createdAt: string): LibraryMeta {
  if (value === undefined || value === null) return { author: "", license: "", version: 1, tags: [], createdAt };
  const record = readRecord(value, "meta");
  const text = (field: unknown, limit: number) => typeof field === "string" ? field.trim().slice(0, limit) : "";
  const tags = Array.isArray(record.tags) ? record.tags.filter((tag): tag is string => typeof tag === "string")
    .map((tag) => tag.trim().slice(0, 20)).filter(Boolean).slice(0, 12) : [];
  return {
    author: text(record.author, 40), license: text(record.license, 60),
    version: record.version === undefined ? 1 : Math.round(readNumber(record.version, 1, 10_000, "meta.version")),
    tags, createdAt: text(record.createdAt, 40) || createdAt,
  };
}
