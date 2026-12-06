import type { ExplainerEpisode, PixelEpisode } from "@foundation/contracts";
import { cyberFinanceSample } from "./cyber-sample.js";

/** 财经样片：同一套组件讲利率，柱状图数值为示意，发布前须按出处核实。 */
const financeSample: PixelEpisode = {
  version: 1,
  title: "降息如何影响房贷",
  durationMs: 6_000,
  palette: { sky: "#2f5a78", floor: "#3a3f55", panel: "#1d2a44", accent: "#5fb8b0", keyword: "#f7c548" },
  character: {
    hairStyle: "short", outfit: "suit", accessory: "glasses",
    hairColor: "#2a2230", skinColor: "#f2c9a0", outfitColor: "#2c3a6e", trimColor: "#d9583f",
  },
  background: { assetId: null },
  speech: [{ startMs: 200, endMs: 2_700 }, { startMs: 3_000, endMs: 5_700 }],
  subtitles: [
    { startMs: 0, endMs: 2_900, text: "利率下调，房贷月供就会减少", keywords: ["月供"] },
    { startMs: 2_900, endMs: 6_000, text: "看看近几年五年期LPR的变化", keywords: ["LPR"] },
  ],
  beats: [
    { id: "card", startMs: 300, endMs: 2_900, component: "card",
      data: { title: "降息", lines: ["LPR 报价下调", "房贷利率随之下降", "月供压力减轻"] } },
    { id: "chart", startMs: 2_900, endMs: 6_000, component: "bar-chart",
      data: {
        title: "五年期LPR（年末）", unit: "%",
        bars: [
          { label: "2019", value: 4.8 }, { label: "2020", value: 4.65 }, { label: "2021", value: 4.65 },
          { label: "2022", value: 4.3 }, { label: "2023", value: 4.2 }, { label: "2024", value: 3.6 },
        ],
        source: "示意，发布前须核实",
      } },
  ],
};

/** 历史样片：同一骨架换古装外观与暖色调。 */
const historySample: PixelEpisode = {
  version: 1,
  title: "商鞅变法",
  durationMs: 6_000,
  palette: { sky: "#6e3a24", floor: "#7a4b2a", panel: "#2c1a12", accent: "#d6a565", keyword: "#f7c548" },
  character: {
    hairStyle: "topknot", outfit: "robe", accessory: "none",
    hairColor: "#1b1416", skinColor: "#eebd92", outfitColor: "#6e2234", trimColor: "#f7c548",
  },
  background: { assetId: null },
  speech: [{ startMs: 200, endMs: 2_800 }, { startMs: 3_100, endMs: 5_700 }],
  subtitles: [
    { startMs: 0, endMs: 3_000, text: "商鞅变法让秦国走向强盛", keywords: ["商鞅变法"] },
    { startMs: 3_000, endMs: 6_000, text: "核心是奖励耕战，废除世卿世禄", keywords: ["奖励耕战"] },
  ],
  beats: [
    { id: "who", startMs: 300, endMs: 3_000, component: "card",
      data: { title: "商鞅变法", lines: ["时间：公元前356年起", "地点：秦国", "主持：商鞅"] } },
    { id: "how", startMs: 3_000, endMs: 6_000, component: "card",
      data: { title: "主要措施", lines: ["奖励耕战", "废除世卿世禄", "推行县制", "统一度量衡"] } },
  ],
};

/** 内置示例规格：开发样片导出与工作台“载入示例”共用。 */
export const pixelSampleEpisodes: Record<string, PixelEpisode> = {
  finance: financeSample,
  history: historySample,
};

/** 工作台“载入示例”可选的全部示例：名称、按钮文字与规格。 */
export const explainerSampleEpisodes: { key: string; label: string; episode: ExplainerEpisode }[] = [
  { key: "cyber", label: "赛博财经", episode: cyberFinanceSample },
  { key: "finance", label: "经典财经", episode: financeSample },
  { key: "history", label: "经典历史", episode: historySample },
];
