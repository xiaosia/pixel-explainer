import type { CyberPlanProp, CyberPropSlot } from "@foundation/contracts";

type Identifier = (value: unknown, fallback: string) => string;

const slotKinds = ["text", "number", "grid"] as const;

/**
 * 宽松读取方案里道具的类型、状态与槽位：状态编号去重，槽位区域限制在 0–1 内且不超出道具图，数量与文字截断；
 * 不合格的项直接丢弃，不让一个字段把整个方案拒掉。
 *
 * @param fields - 道具字段。
 * @param identifier - 编号规范化函数，与道具编号用同一套规则。
 * @returns 可展开进方案道具的类型、状态与槽位；都没写时为空对象。
 */
export function readPlanKit(fields: Record<string, unknown>, identifier: Identifier): Pick<CyberPlanProp, "kind" | "states" | "slots"> {
  const kit: Pick<CyberPlanProp, "kind" | "states" | "slots"> = {};
  if (fields.kind === "carrier" || fields.kind === "sprite") kit.kind = fields.kind;
  const text = (value: unknown, max: number) => typeof value === "string" ? [...value.trim()].slice(0, max).join("") : "";
  if (Array.isArray(fields.states)) {
    const seen = new Set<string>();
    kit.states = fields.states.slice(0, 6).flatMap((item, index) => {
      if (!item || typeof item !== "object") return [];
      const state = item as Record<string, unknown>;
      const id = identifier(state.id, `state-${index + 1}`);
      if (seen.has(id)) return [];
      seen.add(id);
      return [{ id, name: text(state.name, 12) || `状态${index + 1}`, prompt: text(state.prompt, 600) }];
    });
    if (!kit.states.length) delete kit.states;
  }
  if (Array.isArray(fields.slots)) {
    const seen = new Set<string>();
    kit.slots = fields.slots.slice(0, 8).flatMap((item, index): CyberPropSlot[] => {
      if (!item || typeof item !== "object") return [];
      const slot = item as Record<string, unknown>;
      const id = identifier(slot.id, `slot-${index + 1}`);
      const kind = slotKinds.find((name) => name === slot.kind);
      const rect = Array.isArray(slot.rect) && slot.rect.length === 4 ? slot.rect.map((part) => Math.min(1, Math.max(0, Number(part) || 0))) : null;
      if (seen.has(id) || !kind || !rect) return [];
      const [x, y] = [rect[0]!, rect[1]!];
      const width = Math.min(rect[2]!, 1 - x);
      const height = Math.min(rect[3]!, 1 - y);
      if (width <= 0.02 || height <= 0.02) return [];
      seen.add(id);
      return [{ id, kind, rect: [x, y, width, height] }];
    });
    if (!kit.slots.length) delete kit.slots;
  }
  return kit;
}
