import type { CyberPlanDecor, CyberPlanProp } from "@foundation/contracts";

/** 每个地点陈设件数的安全上限（只防异常输出，不是设计限制）。 */
const maxDecor = 30;
const positions = ["left", "center-left", "center", "center-right", "right"];
const distances = ["near", "mid", "far"];
const sizes = ["small", "medium", "large"];

/**
 * 读取地点的陈设：每件陈设变成一个以“地点-陈设”命名的道具（走同一套生图与抠图），地点只保留引用与摆放。
 *
 * @param value - 未信任的陈设数组。
 * @param locationId - 所属地点编号。
 * @param identifier - 编号规范化函数。
 * @returns 摆放引用与新增的道具。
 */
export function readLocationDecor(value: unknown, locationId: string,
  identifier: (value: unknown, fallback: string) => string): { decor: CyberPlanDecor[]; props: CyberPlanProp[] } {
  const decor: CyberPlanDecor[] = [];
  const props: CyberPlanProp[] = [];
  for (const [index, item] of (Array.isArray(value) ? value.slice(0, maxDecor) : []).entries()) {
    if (!item || typeof item !== "object") continue;
    const fields = item as Record<string, unknown>;
    const prompt = typeof fields.prompt === "string" ? [...fields.prompt.trim()].slice(0, 600).join("") : "";
    if (!prompt) continue;
    const propId = `${locationId}-${identifier(fields.id, `decor-${index + 1}`)}`.slice(0, 40);
    if (props.some((prop) => prop.id === propId)) continue;
    const name = typeof fields.name === "string" && fields.name.trim() ? [...fields.name.trim()].slice(0, 12).join("") : `陈设${index + 1}`;
    props.push({ id: propId, name, prompt });
    decor.push({ propId, position: pick(fields.position, positions, "left"), distance: pick(fields.distance, distances, "far"),
      size: pick(fields.size, sizes, "medium") });
  }
  return { decor, props };
}

/** 在候选值中选择，否则用默认值。 */
function pick(value: unknown, options: readonly string[], fallback: string): string {
  return typeof value === "string" && options.includes(value) ? value : fallback;
}
