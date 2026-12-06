import type { PixelBarChartData, PixelBeat, PixelCardData } from "@foundation/contracts";
import { readList, readRecord, readSpan, readText } from "./validation-primitives.js";

type BeatDataReader = (value: unknown, label: string) => PixelBeat["data"];

/** 组件类型到数据校验器的映射；新增组件只需登记一项。 */
const beatReaders: Record<PixelBeat["component"], BeatDataReader> = {
  card: readCardData,
  "bar-chart": readBarChartData,
};

/**
 * 校验讲解组件事件列表。
 *
 * @param value - 未信任的事件数组。
 * @param durationMs - 单期总时长，事件必须落在其内。
 * @returns 按开始时间排序的事件。
 * @throws {Error} 组件未知、编号重复、时间越界或数据不合法时抛出。
 */
export function readPixelBeats(value: unknown, durationMs: number): PixelBeat[] {
  const ids = new Set<string>();
  const beats = readList(value, "讲解组件事件", 1, 40).map((item, index) => {
    const label = `第 ${index + 1} 个组件事件`;
    const record = readRecord(item, label);
    const id = readText(record.id, `${label}编号`, 40);
    if (ids.has(id)) throw new Error(`${label}编号重复。`);
    ids.add(id);
    const component = record.component as PixelBeat["component"];
    const reader = beatReaders[component];
    if (!reader) throw new Error(`${label}组件只能是 ${Object.keys(beatReaders).join("、")}。`);
    return { id, ...readSpan(record, durationMs, label), component, data: reader(record.data, label) } as PixelBeat;
  });
  return beats.sort((left, right) => left.startMs - right.startMs);
}

/**
 * 校验资料卡数据。
 *
 * @param value - 未信任的资料卡对象。
 * @param label - 出错时展示给用户的事件名。
 * @returns 标题与 1 到 4 行要点。
 * @throws {Error} 标题或要点为空、超长时抛出。
 */
function readCardData(value: unknown, label: string): PixelCardData {
  const record = readRecord(value, `${label}资料卡`);
  return {
    title: readText(record.title, `${label}资料卡标题`, 12),
    lines: readList(record.lines, `${label}资料卡要点`, 1, 4)
      .map((line, index) => readText(line, `${label}第 ${index + 1} 行要点`, 16)),
  };
}

/**
 * 校验柱状图数据，数值必须为有限非负数并写明出处。
 *
 * @param value - 未信任的柱状图对象。
 * @param label - 出错时展示给用户的事件名。
 * @returns 标题、单位、2 到 6 根柱子与数据出处。
 * @throws {Error} 柱子数量越界、数值无效或缺少出处时抛出。
 */
function readBarChartData(value: unknown, label: string): PixelBarChartData {
  const record = readRecord(value, `${label}柱状图`);
  const bars = readList(record.bars, `${label}柱子`, 2, 6).map((item, index) => {
    const bar = readRecord(item, `${label}第 ${index + 1} 根柱子`);
    if (typeof bar.value !== "number" || !Number.isFinite(bar.value) || bar.value < 0) {
      throw new Error(`${label}第 ${index + 1} 根柱子数值必须是非负有限数。`);
    }
    return { label: readText(bar.label, `${label}第 ${index + 1} 根柱子名称`, 6), value: bar.value };
  });
  if (!bars.some((bar) => bar.value > 0)) throw new Error(`${label}至少需要一根数值大于零的柱子。`);
  return {
    title: readText(record.title, `${label}柱状图标题`, 14),
    unit: readText(record.unit, `${label}柱状图单位`, 8),
    bars,
    source: readText(record.source, `${label}数据出处`, 30),
  };
}
