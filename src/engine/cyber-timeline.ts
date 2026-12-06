import { defaultOpeningOptions, defaultOpeningTemplate, type CyberBeat, type CyberEpisode, type PixelOpening, type SoundCue } from "@foundation/contracts";
import { librarySoundCues } from "./cyber-library-sounds.js";
import { openingTemplateById, resolveOpening } from "./opening-input.js";

/** 揭示三阶段的蓄势与展开时长：卡片在开始后 revealAnticipateMs + revealUnfoldMs 才完全出现，道具在蓄势后进场。 */
export const revealAnticipateMs = 220;
export const revealUnfoldMs = 320;
const revealedMs = revealAnticipateMs + revealUnfoldMs;

/** 硬币从出现到落地的时长。 */
export const coinFallMs = 450;

/** 成就出现后芯片开始飞入与落槽的时间。 */
export const chipFlyDelayMs = 800;
export const chipFlyMs = 400;

/** 片头内部时间点（相对片头开始，按 3.2 秒片头给出）：读取条、标题砸入、一句话承诺、关卡逐个弹出与退场。 */
const openingBase = { load: 250, slam: 1_000, tagline: 1_400, chapters: 1_750, sweep: 2_000 } as const;
/** 片头退场时长与关卡弹出间隔。 */
export const openingExitMs = 350;
export const openingChapterStepMs = 130;

/** 片头各时间点。 */
export type OpeningMoments = Record<keyof typeof openingBase | "exit", number>;

/**
 * 按片头时长换算内部时间点：退场固定在最后 350 毫秒，其余按比例伸缩。
 *
 * @param durationMs - 片头时长。
 * @returns 相对片头开始的时间点。
 */
export function openingMoments(durationMs: number): OpeningMoments {
  const factor = (durationMs - openingExitMs) / 2_850;
  const scaled = Object.fromEntries(Object.entries(openingBase).map(([key, value]) => [key, Math.round(value * factor)]));
  return { ...scaled, exit: durationMs - openingExitMs } as OpeningMoments;
}

/**
 * 片头与署名使用的完整设置：片头节拍指定的内置模板（没有片头时用默认模板）、规格里的片头设置与频道名。
 *
 * @param episode - 赛博规格（预览与导出时已注入项目当前的片头设置）。
 * @returns 完整片头设置。
 */
export function episodeOpening(episode: CyberEpisode): PixelOpening {
  const beat = episode.beats.find((item) => item.kind === "opening");
  const template = (beat?.kind === "opening" ? openingTemplateById(beat.template) : null) ?? defaultOpeningTemplate;
  return resolveOpening(template, episode.opening ?? defaultOpeningOptions, episode.channel);
}

/** 警报闪烁的节拍与最长时长。 */
export const alertStepMs = 150;
export const alertMaxMs = 800;

type GrowthChart = Extract<CyberBeat, { kind: "growth-chart" }>;

/**
 * 增长图第 index 项开始出现的时间：冲高起点之前快速逐个出现，之后逐个冲高。
 *
 * @param beat - 增长图节拍。
 * @param index - 数值序号（从 0 开始）。
 * @returns 出现时间。
 */
export function chartItemStart(beat: GrowthChart, index: number): number {
  return index < beat.surgeFrom ? beat.startMs + 100 + index * beat.revealStepMs
    : beat.surgeStartMs + (index - beat.surgeFrom) * beat.surgeStepMs;
}

/**
 * 计算全片的冲击时间点：画面在这些时刻震动与闪白，音效在这些时刻落重音。
 *
 * @param episode - 赛博规格。
 * @returns 升序冲击时间。
 */
export function cyberImpacts(episode: CyberEpisode): number[] {
  const hits = episode.beats.flatMap((beat): number[] => {
    if (beat.kind === "coin-drop") return [beat.atMs + coinFallMs];
    if (beat.kind === "stamp" || beat.kind === "achievement") return [beat.atMs];
    if (beat.kind === "growth-chart") return [beat.highlight?.atMs, beat.finalStamp?.atMs].filter((time): time is number => time != null);
    if (beat.kind === "prop" && beat.morphTo) return [beat.morphTo.atMs];
    if (beat.kind === "title-card") return [beat.atMs];
    if (beat.kind === "opening") return [beat.startMs + openingMoments(beat.endMs - beat.startMs).slam];
    if (beat.kind === "compare" && beat.verdictAtMs !== null) return [beat.verdictAtMs];
    if (beat.kind === "big-number") return [beat.startMs + beat.countMs];
    return [];
  });
  return hits.sort((left, right) => left - right);
}

/**
 * 截至某时刻已落入芯片槽的成就数。
 *
 * @param episode - 赛博规格。
 * @param timeMs - 当前时间。
 * @returns 已收集数量。
 */
export function collectedChips(episode: CyberEpisode, timeMs: number): number {
  return episode.beats.filter((beat) => beat.kind === "achievement" && beat.collect
    && timeMs >= beat.atMs + chipFlyDelayMs + chipFlyMs).length;
}

/** 转场音效之间至少间隔这么久；同类音效相隔太近时只保留前一个。 */
const transitionGapMs = 3_000;
const sameKindGapMs = 110;

/**
 * 从规格推导音效时间表：故障转场配故障声，横移、推进、圆形展开配轻柔的“呼”声，硬切与叠化不出声，
 * 且转场音效至少间隔 3 秒；其余为落地、裂变、逐日出现、冲高、印章、警报、点击与成就音效。
 * 全部音效乘以渲染风格中的音效音量，音量为 0 时没有音效。
 *
 * @param episode - 赛博规格。
 * @returns 按时间排序的音效节拍。
 */
export function cyberSoundCues(episode: CyberEpisode): SoundCue[] {
  const volume = episode.style?.sfxVolume ?? 0.6;
  if (volume <= 0) return [];
  const cues: SoundCue[] = [];
  let lastTransition = -transitionGapMs;
  for (const scene of episode.scenes.slice(1)) {
    if (scene.transition === "cut" || scene.transition === "dissolve" || scene.startMs - lastTransition < transitionGapMs) continue;
    cues.push({ kind: scene.transition === "glitch" ? "glitch" : "whoosh", atMs: scene.startMs, pitch: 0 });
    lastTransition = scene.startMs;
  }
  const template = episodeOpening(episode);
  for (const beat of episode.beats) cues.push(...beatCues(beat, template));
  cues.push(...librarySoundCues(episode));
  for (const hit of cyberImpacts(episode)) cues.push({ kind: "impact", atMs: hit, pitch: 0 });
  const lastByKind = new Map<string, number>();
  return cues.filter((cue) => cue.atMs >= 0 && cue.atMs <= episode.durationMs).sort((left, right) => left.atMs - right.atMs)
    .filter((cue) => {
      const group = cue.group ?? cue.kind;
      const last = lastByKind.get(group);
      if (last !== undefined && cue.atMs - last < sameKindGapMs) return false;
      lastByKind.set(group, cue.atMs);
      return true;
    }).map((cue) => ({ ...cue, gain: volume }));
}

/**
 * 单个节拍的音效（冲击重音另行统一添加）。
 *
 * @param beat - 节拍。
 * @param template - 片头使用的开头模板。
 * @returns 音效节拍。
 */
function beatCues(beat: CyberBeat, template: PixelOpening): SoundCue[] {
  switch (beat.kind) {
    case "coin-drop": return [{ kind: "pop", atMs: beat.atMs + coinFallMs + 100, pitch: 988 }];
    case "coin-split": return Array.from({ length: beat.generations }, (_, generation) =>
      ({ kind: "pop", atMs: beat.startMs + generation * beat.stepMs, pitch: 660 * 2 ** (generation / 6) }));
    case "growth-chart": return beat.values.map((_, index) => index < beat.surgeFrom
      ? { kind: "tick", atMs: chartItemStart(beat, index), pitch: 0 }
      : { kind: "pop", atMs: chartItemStart(beat, index), pitch: 523 * 2 ** ((index - beat.surgeFrom) / 4) });
    case "alert": return Array.from({ length: Math.ceil(Math.min(beat.endMs - beat.startMs, alertMaxMs) / alertStepMs / 2) },
      (_, step) => ({ kind: "alert", atMs: beat.startMs + step * alertStepMs * 2, pitch: step % 2 ? 660 : 880 }));
    case "terminal": return [{ kind: "click", atMs: beat.clickAtMs, pitch: 0 }];
    case "prop": return [{ kind: "pop", atMs: beat.startMs + revealAnticipateMs, pitch: beat.enter === "drop" ? 392 : 784 }];
    case "checklist": return beat.items.map((item, index) => ({ kind: "pop", atMs: item.atMs, pitch: 660 * 2 ** (index / 5) }));
    case "metaphor": return [...beat.items.map((item, index) => ({ kind: "pop" as const, atMs: item.atMs, pitch: 587 * 2 ** (index / 6) })),
      ...(beat.verdictAtMs !== null ? [{ kind: "chime" as const, atMs: beat.verdictAtMs, pitch: 0 }] : [])];
    case "quote": return [{ kind: "chime", atMs: beat.startMs + revealedMs, pitch: 0 }];
    case "compare": return [{ kind: "pop", atMs: beat.startMs + revealedMs, pitch: 523 }, { kind: "pop", atMs: beat.startMs + revealedMs + 150, pitch: 659 }];
    case "big-number": return Array.from({ length: Math.floor(beat.countMs / 180) }, (_, step) => ({ kind: "tick", atMs: beat.startMs + step * 180, pitch: 0 }));
    case "achievement": return [{ kind: "chime", atMs: beat.atMs + revealedMs, pitch: 0 },
      ...(beat.collect ? [{ kind: "chime" as const, atMs: beat.atMs + chipFlyDelayMs + chipFlyMs, pitch: 0 }] : [])];
    case "opening": return openingCues(beat, template);
    case "fx": return [{ kind: "whoosh", atMs: beat.startMs, pitch: 0 }];
    default: return [];
  }
}

/**
 * 片头音效：开场“呼”声，游戏开机与终端风格在打字时有轻微滴答，标题落下的重音另行统一添加；
 * 一句话承诺叮咚一声，关卡逐个弹出时依次升调，退场再“呼”一声。
 *
 * @returns 音效节拍。
 */
function openingCues(beat: Extract<CyberBeat, { kind: "opening" }>, template: PixelOpening): SoundCue[] {
  const at = openingMoments(beat.endMs - beat.startMs);
  const typing = template.look === "minimal" ? 0 : template.look === "terminal" ? 8 : 5;
  return [{ kind: "whoosh", atMs: beat.startMs + at.load, pitch: 0 },
    ...Array.from({ length: typing }, (_, step) => ({ kind: "tick" as const, atMs: beat.startMs + at.load + 120 + step * 120, pitch: 0 })),
    ...(template.showTagline && beat.tagline ? [{ kind: "chime" as const, atMs: beat.startMs + at.tagline, pitch: 0 }] : []),
    ...(template.showChapters ? beat.chapters.map((_, index) => ({ kind: "pop" as const,
      atMs: beat.startMs + at.chapters + index * openingChapterStepMs, pitch: 523 * 2 ** (index / 6) })) : []),
    { kind: "whoosh", atMs: beat.startMs + at.exit + 200, pitch: 0 }];
}
