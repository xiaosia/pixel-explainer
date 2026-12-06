import type { CyberBeat, CyberEpisode, CyberUiBeat } from "@foundation/contracts";

/** 示例里的界面组件节拍：只写与默认值不同的字段。 */
const ui = (fields: Pick<CyberUiBeat, "id" | "startMs" | "endMs" | "component"> & Partial<CyberUiBeat>): CyberBeat =>
  ({ kind: "ui", anchor: "center", title: "", text: "", icon: "", tone: "cyan", level: 0, items: [], values: [], choice: null, ...fields });

const pixelPrompt = "Pixel art background, 16-bit retro game style with coarse visible pixels, limited palette, deep navy and teal shadows, "
  + "magenta and cyan neon, warm orange accents, playful video game atmosphere, no people, no characters, no readable text, "
  + "keep the bottom quarter darker for subtitles.";

/** 赛博财经示例：复利为什么前期看不见。背景资产为空时使用兜底背景。 */
export const cyberFinanceSample: CyberEpisode = {
  version: 2,
  theme: "cyber",
  title: "复利",
  channel: "像素财经",
  durationMs: 11_600,
  chapters: ["一分钱实验", "看不见的增长", "别按下卖出"],
  props: [],
  cast: [],
  scenes: [
    { id: "street", startMs: 0, endMs: 3_600, chapter: 0, backgroundAssetId: null, ambience: "rain", decor: [], transition: "cut", shot: "wide", focus: null, illustrated: false,
      backgroundPrompt: `${pixelPrompt} Cyberpunk financial district at night in heavy rain, giant holographic stock chart on a skyscraper, wet street reflecting neon, empty street.`,
      camera: [{ atMs: 0, zoom: 1, x: 240, y: 135 }, { atMs: 1_900, zoom: 1.14, x: 240, y: 118 },
        { atMs: 2_500, zoom: 1.02, x: 240, y: 128 }, { atMs: 3_600, zoom: 1.06, x: 240, y: 128 }] },
    { id: "trading", startMs: 3_600, endMs: 7_500, chapter: 1, backgroundAssetId: null, ambience: "none", decor: [], transition: "dissolve", shot: "wide", focus: null, illustrated: false,
      backgroundPrompt: `${pixelPrompt} Futuristic stock trading floor at night, rows of empty desks with glowing monitors, huge holographic display wall, one-point perspective.`,
      camera: [{ atMs: 3_600, zoom: 1.4, x: 120, y: 170 }, { atMs: 4_900, zoom: 1.4, x: 330, y: 170 },
        { atMs: 5_150, zoom: 1.7, x: 370, y: 180 }, { atMs: 5_900, zoom: 1.7, x: 370, y: 180 }, { atMs: 6_900, zoom: 1.05, x: 300, y: 130 }] },
    { id: "core", startMs: 7_500, endMs: 11_600, chapter: 2, backgroundAssetId: null, ambience: "particles", decor: [], transition: "dissolve", shot: "wide", focus: null, illustrated: false,
      backgroundPrompt: `${pixelPrompt} Data center vault, server racks with blinking lights on both sides, glowing spherical reactor core in a glass ring at the center, symmetrical composition.`,
      camera: [{ atMs: 7_500, zoom: 1.08, x: 240, y: 130 }, { atMs: 9_500, zoom: 1.02, x: 240, y: 130 }, { atMs: 10_600, zoom: 1.4, x: 240, y: 112, ease: "punch", shake: 3 }] },
  ],
  beats: [
    { id: "drop", kind: "coin-drop", atMs: 250, endMs: 2_000, label: "¥0.01" },
    { id: "split", kind: "coin-split", startMs: 2_000, endMs: 3_600, generations: 6, stepMs: 260, label: "第 {step} 天 · ×{count}" },
    { id: "chart", kind: "growth-chart", startMs: 3_600, endMs: 7_500, values: Array.from({ length: 30 }, (_, day) => 2 ** day / 100),
      revealStepMs: 48, surgeFrom: 25, surgeStartMs: 6_000, surgeStepMs: 180, counterLabel: "DAY", counterPrefix: "¥",
      highlight: { index: 24, atMs: 5_150, text: "1/32" }, finalStamp: { index: 29, atMs: 7_000, text: "×32" } },
    { id: "alert", kind: "alert", startMs: 7_500, endMs: 8_300 },
    ui({ id: "bar-1", startMs: 0, endMs: 2_000, component: "chapter-bar" }),
    ui({ id: "wallet", startMs: 250, endMs: 3_600, component: "counter", anchor: "top-right", title: "本金", icon: "coin",
      values: [{ atMs: 250, from: 0, to: 0.01, decimals: 2, prefix: "¥", suffix: "" }, { atMs: 2_400, from: null, to: 0.64, decimals: 2, prefix: "¥", suffix: "" }] }),
    ui({ id: "bar-2", startMs: 3_600, endMs: 5_600, component: "chapter-bar" }),
    ui({ id: "skill-1", startMs: 4_000, endMs: 7_000, component: "skill-card", anchor: "side-left", text: "技能一", title: "耐心", icon: "shield", level: 2,
      items: [{ text: "前25天不看", atMs: 4_300 }, { text: "只看最后5天", atMs: 5_300 }] }),
    ui({ id: "float-1", startMs: 6_000, endMs: 7_100, component: "float-text", anchor: "top-right", text: "×32", tone: "green" }),
    ui({ id: "bar-3", startMs: 7_500, endMs: 9_500, component: "chapter-bar" }),
    ui({ id: "choice-1", startMs: 7_600, endMs: 9_800, component: "choice", anchor: "center", title: "账户回撤 -8%，现在卖出？",
      items: [{ text: "卖出", atMs: 7_900 }, { text: "继续持有", atMs: 8_100 }], choice: { pick: 1, atMs: 9_000 } }),
    ui({ id: "get-1", startMs: 9_900, endMs: 11_600, component: "item-get", anchor: "top-left", title: "复利之剑", icon: "sword", tone: "green" }),
    ui({ id: "unlock-1", startMs: 10_000, endMs: 11_500, component: "unlock", anchor: "top-right", title: "熬过第 25 天", text: "成就解锁", icon: "trophy" }),
  ],
  subtitles: [
    { startMs: 0, endMs: 2_000, text: "先放进 1 分钱", keywords: ["1 分钱"] },
    { startMs: 2_000, endMs: 3_600, text: "每天，翻一倍", keywords: ["翻一倍"] },
    { startMs: 3_600, endMs: 6_000, text: "前25天，几乎看不见", keywords: ["前25天"] },
    { startMs: 6_000, endMs: 7_500, text: "最后5天，翻了32倍", keywords: ["32倍"] },
    { startMs: 7_500, endMs: 9_600, text: "回撤时，你会按下卖出吗？", keywords: ["卖出"] },
    { startMs: 9_600, endMs: 11_600, text: "熬过前25天，才看得见复利", keywords: ["前25天", "复利"] },
  ],
  narration: [],
};
