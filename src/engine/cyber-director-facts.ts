/** 大纲里整理出的一条资料数据：编剧与特效设计取数做画面时引用。 */
export interface DirectorFact {
  id: string;
  kind: string;
  label: string;
  value: unknown;
  unit: string;
  source: string;
}

const maxFacts = 60;
const maxValueLength = 600;

/**
 * 宽松读取大纲里的 facts：丢弃缺编号或缺名称的项，截断过长的文字与数值。
 *
 * @param outline - 大纲对象；可为空。
 * @returns 资料数据列表，编号重复时保留第一条。
 */
export function readFacts(outline: Record<string, unknown> | undefined | null): DirectorFact[] {
  const raw = Array.isArray(outline?.facts) ? outline.facts : [];
  const seen = new Set<string>();
  const facts: DirectorFact[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const label = typeof record.label === "string" ? record.label.trim().slice(0, 60) : "";
    if (!id || !label || seen.has(id) || facts.length >= maxFacts) continue;
    seen.add(id);
    const value = JSON.stringify(record.value ?? "").length > maxValueLength ? String(JSON.stringify(record.value)).slice(0, maxValueLength) : record.value ?? "";
    facts.push({ id, kind: typeof record.kind === "string" ? record.kind : "number", label, value,
      unit: typeof record.unit === "string" ? record.unit.slice(0, 12) : "", source: typeof record.source === "string" ? record.source.slice(0, 60) : "" });
  }
  return facts;
}

/**
 * 取出大纲中被指定范围内口播句引用的资料数据。
 *
 * @param outline - 大纲对象；lines 的每一项可带 facts 编号数组。
 * @param from - 起始句序号（含）。
 * @param to - 结束句序号（含）。
 * @returns 这些句子引用到的资料数据，按编号去重；没有引用时为空数组。
 */
export function factsForLines(outline: Record<string, unknown> | undefined | null, from: number, to: number): DirectorFact[] {
  const lines = Array.isArray(outline?.lines) ? outline.lines : [];
  const wanted = new Set<string>();
  for (const line of lines.slice(Math.max(0, from), Math.max(0, to) + 1)) {
    const ids = line && typeof line === "object" ? (line as Record<string, unknown>).facts : null;
    if (Array.isArray(ids)) ids.forEach((id) => typeof id === "string" && wanted.add(id));
  }
  return readFacts(outline).filter((fact) => wanted.has(fact.id));
}
