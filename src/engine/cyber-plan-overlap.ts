/** 已换算的节拍候选。 */
export interface BeatCandidate { index: number; candidate: Record<string, unknown> }

/** 同屏分组与优先级：每组同一时刻只保留一个，数字越小越优先。主元素组里游戏界面组件优先，轻量组放短促的提示类节拍。 */
const groups: { name: string; ranks: Record<string, number> }[] = [
  { name: "主元素", ranks: { ui: 0, "title-card": 1, quote: 1, checklist: 1, compare: 1, "big-number": 1, terminal: 1, achievement: 1, "growth-chart": 1, fx: 1, stamp: 2 } },
  { name: "轻量提示", ranks: { alert: 0, "coin-drop": 0, "coin-split": 0 } },
];

/** 被压缩后短于这个时长的节拍直接丢弃。 */
const minVisibleMs = 600;

/** 不算内容、只做氛围的整屏框：章节条与电影遮幅可以和任何元素同屏。 */
const frames = new Set(["chapter-bar", "letterbox"]);
const groupKind = (candidate: Record<string, unknown>) => candidate.kind === "ui" && frames.has(String(candidate.component)) ? "ui-frame" : String(candidate.kind);

const begin = (item: BeatCandidate) => Number(item.candidate.startMs ?? item.candidate.atMs);
const finish = (item: BeatCandidate) => Number(item.candidate.endMs);

/**
 * 让同屏元素不叠在一起：每组同一时刻只留一个。同优先级里后一个出现时前一个提前收起；
 * 低优先级与已保留的高优先级重叠时，开头被盖住就丢弃，尾部被盖住就提前收起；收起后不足 600ms 的节拍丢弃。
 *
 * @param items - 已换算的节拍候选。
 * @param warnings - 收集说明。
 * @returns 处理后的候选。
 */
export function separateOverlays(items: BeatCandidate[], warnings: string[]): BeatCandidate[] {
  const dropped = new Set<number>();
  const drop = (item: BeatCandidate, reason: string) => {
    dropped.add(item.index);
    warnings.push(`第 ${item.index + 1} 个节拍${reason}，已跳过。`);
  };
  for (const group of groups) {
    const members = items.filter((item) => group.ranks[groupKind(item.candidate)] !== undefined);
    const rankOf = (item: BeatCandidate) => group.ranks[groupKind(item.candidate)]!;
    const kept: BeatCandidate[] = [];
    for (const rank of [...new Set(members.map(rankOf))].sort((left, right) => left - right)) {
      const sameRank = members.filter((item) => rankOf(item) === rank).sort((left, right) => begin(left) - begin(right));
      sameRank.forEach((item, position) => {
        const next = sameRank[position + 1];
        if (next && finish(item) > begin(next)) item.candidate.endMs = begin(next);
      });
      for (const item of sameRank) {
        const covering = kept.find((other) => begin(other) <= begin(item) && finish(other) > begin(item));
        if (covering) { drop(item, `开头被同屏的更优先元素盖住（${group.name}）`); continue; }
        const next = kept.filter((other) => begin(other) > begin(item) && begin(other) < finish(item)).sort((left, right) => begin(left) - begin(right))[0];
        if (next) item.candidate.endMs = begin(next);
        if (finish(item) - begin(item) < minVisibleMs) { drop(item, `与同屏元素重叠且时间过短（${group.name}）`); continue; }
        kept.push(item);
      }
    }
  }
  const kept = items.filter((item) => !dropped.has(item.index));
  kept.forEach((item) => clampUiTimes(item.candidate));
  return kept;
}

/**
 * 界面组件被提前收起后，把它内部条目、数值、点击的时间夹回显示期间内，避免严格校验因时间越界而整条编译失败。
 *
 * @param candidate - 已处理重叠的节拍候选，会被原地修改。
 * @returns 不返回值。
 */
function clampUiTimes(candidate: Record<string, unknown>): void {
  if (candidate.kind !== "ui") return;
  const last = Number(candidate.endMs) - 1;
  const clamp = (part: unknown) => {
    const timed = part as { atMs?: number } | null;
    if (timed && typeof timed.atMs === "number" && timed.atMs > last) timed.atMs = last;
  };
  for (const key of ["items", "values"]) if (Array.isArray(candidate[key])) (candidate[key] as unknown[]).forEach(clamp);
  clamp(candidate.choice);
}
