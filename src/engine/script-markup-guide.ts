import type { PixelEffect } from "@foundation/contracts";
import { markupGuideBasics, markupGuideBeats } from "./script-markup-guide-rules.js";
import { markupGuideEffects, markupGuideExample, markupGuideUi } from "./script-markup-guide-ui.js";

/** 库里一项的简介：编号、名字与描述。 */
export interface MarkupGuideEntry {
  id: string;
  name: string;
  description: string;
}

/** 拼写作说明用到的当前项目内容。 */
export interface MarkupGuideContext {
  characters: readonly MarkupGuideEntry[];
  effects: readonly PixelEffect[];
  atmospheres: readonly MarkupGuideEntry[];
  /** 文案面板里的补充资料。 */
  notes: string;
  /** 文案面板里已有的非标记文字（口播稿或主题），没有时为空串。 */
  script: string;
}

/**
 * 列出一组库条目。
 *
 * @param title - 小节标题。
 * @param entries - 条目。
 * @param empty - 没有条目时的说明。
 * @returns 一段文字。
 */
function catalog(title: string, entries: readonly MarkupGuideEntry[], empty: string): string {
  const lines = entries.map((entry) => `- ${entry.id}：${entry.name}${entry.description ? `，${entry.description.replace(/\s+/gu, " ").slice(0, 80)}` : ""}`);
  return `### ${title}\n${lines.length ? lines.join("\n") : empty}`;
}

/**
 * 拼出一份发给外部 AI 的完整写作说明：格式规则、全部取值、示例，以及当前的角色库、特效库、光效库清单、补充资料与主题。
 *
 * @param context - 当前项目的库内容、补充资料与文案。
 * @returns 可直接复制的说明全文。
 */
export function buildMarkupGuide(context: MarkupGuideContext): string {
  const moments = context.effects.filter((effect) => effect.target === "moment");
  const cards = context.effects.filter((effect) => effect.target !== "moment");
  const lists = [
    "## 可以引用的库（只能用这里列出的编号）",
    catalog("角色库（<character library=\"编号\">）", context.characters, "（角色库为空，角色全部用外观属性描述）"),
    catalog("关键时刻特效（<fx use=\"编号\"/>）", moments.map(({ id, name, description }) => ({ id, name, description })), "（没有，需要特效时用 <effect> 当场设计）"),
    catalog("卡片特效（quote、checklist、compare、big-number 的 use，后面括号里是用途）", cards.map(({ id, name, description, target }) => ({ id, name: `${name}（${target}）`, description })), "（没有）"),
    catalog("光效（<location ambience=\"编号\">）", context.atmospheres, "（只能写 none）"),
  ].join("\n\n");
  const notes = context.notes.trim() ? `## 补充资料（不配音；画面里出现的数字与文字必须取自这里，不许编造）\n${context.notes.trim()}` : "";
  const topic = context.script.trim() ? `## 本期口播稿（据此改写成标记，可以纠正错字、拆分长句，意思不变）\n${context.script.trim()}` : "## 本期主题\n（在这里写主题、时长或要点）";
  return [markupGuideBasics, markupGuideBeats, markupGuideUi, markupGuideEffects, markupGuideExample, lists, notes, topic]
    .map((part) => part.trim()).filter(Boolean).join("\n\n");
}
