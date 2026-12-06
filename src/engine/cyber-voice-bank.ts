import type { CyberDirectorPlan, CyberLineVoice, CyberVoiceBankEntry } from "@foundation/contracts";

/** 配音库最多保留的条数，超出时丢弃最早的。 */
const maxEntries = 600;

/**
 * 台词原文归一化：去掉首尾空白与全部空白字符，使排版差异不影响匹配。
 *
 * @param text - 台词原文。
 * @returns 用于匹配的键。
 */
function normalize(text: string): string {
  return text.replace(/\s+/gu, "");
}

/**
 * 把上一次运行已合成的配音并入配音库：同一（模型，原文）只保留最新一条，总数封顶。
 *
 * @param bank - 已有配音库；没有时为 undefined。
 * @param plan - 上一次运行的导演方案；没有方案时只保留旧库。
 * @param voices - 上一次运行的逐句配音，键为句序号。
 * @param modelId - 上一次运行使用的配音模型。
 * @returns 新的配音库。
 */
export function mergeVoiceBank(bank: readonly CyberVoiceBankEntry[] | undefined, plan: CyberDirectorPlan | null,
  voices: Readonly<Record<string, CyberLineVoice>>, modelId: string): CyberVoiceBankEntry[] {
  const fresh = (plan?.lines ?? []).flatMap((line, index): CyberVoiceBankEntry[] => {
    const voice = voices[String(index)];
    return voice ? [{ text: line.text, modelId, assetId: voice.assetId, durationMs: voice.durationMs }] : [];
  });
  const merged = new Map<string, CyberVoiceBankEntry>();
  for (const entry of [...(bank ?? []), ...fresh]) {
    merged.delete(`${entry.modelId}\n${normalize(entry.text)}`);
    merged.set(`${entry.modelId}\n${normalize(entry.text)}`, entry);
  }
  return [...merged.values()].slice(-maxEntries);
}

/**
 * 用配音库为新方案里的句子填充已有配音：配音模型相同且台词原文一致才复用；已有配音的句子不覆盖。
 *
 * @param bank - 配音库。
 * @param plan - 新的导演方案。
 * @param voices - 新方案当前已有的逐句配音。
 * @param modelId - 本次使用的配音模型。
 * @returns 补全后的逐句配音（新对象）；没有任何可复用时与输入内容相同。
 */
export function reuseBankedVoices(bank: readonly CyberVoiceBankEntry[] | undefined, plan: CyberDirectorPlan,
  voices: Readonly<Record<string, CyberLineVoice>>, modelId: string): Record<string, CyberLineVoice> {
  const byText = new Map((bank ?? []).filter((entry) => entry.modelId === modelId).map((entry) => [normalize(entry.text), entry] as const));
  const next: Record<string, CyberLineVoice> = { ...voices };
  plan.lines.forEach((line, index) => {
    const hit = next[String(index)] ? undefined : byText.get(normalize(line.text));
    if (hit) next[String(index)] = { assetId: hit.assetId, durationMs: hit.durationMs };
  });
  return next;
}

/**
 * 列出配音库里某个配音模型已合成的台词原文，交给大纲步骤，让没改的部分沿用同样的断句与措辞。
 *
 * @param bank - 配音库。
 * @param modelId - 本次使用的配音模型。
 * @returns 台词原文，按入库先后排列，最多 400 句。
 */
export function bankedLineTexts(bank: readonly CyberVoiceBankEntry[] | undefined, modelId: string): string[] {
  return (bank ?? []).filter((entry) => entry.modelId === modelId).map((entry) => entry.text).slice(-400);
}
