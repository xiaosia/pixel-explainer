import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  defaultOpeningOptions,
  defaultOpeningTemplate,
  type CyberEpisode,
  type CyberLineVoice,
  type CyberPlanAssets,
} from "@foundation/contracts";
import {
  compileCyberPlan,
  parseScriptMarkup,
  readCyberEpisode,
  readExplainerEpisode,
} from "@foundation/pixel-explainer";
import { loadPixelLibrary, type LoadedPixelLibrary } from "./library-loader.js";
import { probeAudioDurationMs } from "./raw-frame-encoder.js";
import type { NarrationTrackClip } from "./sound-synth.js";

export interface CompileOptions {
  imagesDir?: string;
  voicesDir?: string;
  libraryDir?: string;
  uiKitId?: string;
  noOpening?: boolean;
  signature?: string;
}

export interface CompiledEpisodeBundle {
  episode: CyberEpisode;
  images: Record<string, string>;
  narrationClips: NarrationTrackClip[];
  library: LoadedPixelLibrary;
  warnings: string[];
}

const IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const AUDIO_EXTS = new Set([".wav", ".mp3", ".m4a", ".ogg", ".flac"]);

function mimeForExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case ".png": return "image/png";
    case ".jpg":
    case ".jpeg": return "image/jpeg";
    case ".webp": return "image/webp";
    default: return "application/octet-stream";
  }
}

/**
 * 扫描图片目录，返回 assetId -> dataURL 映射（同时建立去掉 bg-/prop- 前缀的别名）。
 */
export function loadImagesFromDir(imagesDir?: string): Record<string, string> {
  if (!imagesDir || !existsSync(imagesDir)) return {};
  const result: Record<string, string> = {};
  for (const name of readdirSync(imagesDir)) {
    const ext = path.extname(name).toLowerCase();
    if (!IMAGE_EXTS.has(ext)) continue;
    const base = path.basename(name, ext);
    const full = path.join(imagesDir, name);
    const dataUrl = `data:${mimeForExt(ext)};base64,${readFileSync(full).toString("base64")}`;
    result[base] = dataUrl;
    if (base.startsWith("bg-")) result[base.slice(3)] = dataUrl;
    if (base.startsWith("prop-")) result[base.slice(5)] = dataUrl;
  }
  return result;
}

/**
 * 按行号（优先 1-based：01/1/line-01/line-1；仅当目录存在 0/00 文件时才回退 0-based）匹配配音文件。
 */
function findVoiceFile(voicesDir: string, lineIndex: number): string | null {
  const byBase = new Map<string, string>();
  for (const f of readdirSync(voicesDir)) {
    const ext = path.extname(f).toLowerCase();
    if (!AUDIO_EXTS.has(ext)) continue;
    byBase.set(path.basename(f, ext).toLowerCase(), path.join(voicesDir, f));
  }

  const oneBased = lineIndex + 1;
  const p2 = String(oneBased).padStart(2, "0");
  const p3 = String(oneBased).padStart(3, "0");
  const candidates = [
    p2,
    p3,
    String(oneBased),
    `line-${p2}`,
    `line-${oneBased}`,
    `line_${p2}`,
    `line_${oneBased}`,
  ];
  for (const key of candidates) {
    const hit = byBase.get(key);
    if (hit) return hit;
  }

  // 仅当目录明确使用 0-based 命名（存在 0 或 00）时才尝试 0-based
  if (byBase.has("0") || byBase.has("00")) {
    const z2 = String(lineIndex).padStart(2, "0");
    return byBase.get(z2) ?? byBase.get(String(lineIndex)) ?? null;
  }
  return null;
}

function estimateLineDurationMs(text: string): number {
  const clean = text.replace(/\s+/g, "");
  return Math.max(1_400, Math.min(12_000, Math.round(clean.length * 220 + 450)));
}

/**
 * 将分镜标记源码编译为可渲染的 CyberEpisode、图片映射（含角色库图集）与人声轨列表。
 */
export function compileMarkupToBundle(source: string, options: CompileOptions = {}): CompiledEpisodeBundle {
  const library = loadPixelLibrary(options.libraryDir);
  const parsed = parseScriptMarkup(source, { effects: library.effects });
  if (!parsed.plan) {
    const details = parsed.issues.map((i) => `  第 ${i.line} 行：${i.message}`).join("\n");
    throw new Error(`分镜标记校验失败：\n${details}`);
  }

  const plan = parsed.plan;
  const images: Record<string, string> = {
    ...library.characterAtlasDataUrls,
    ...loadImagesFromDir(options.imagesDir),
  };

  const locationAssets: Record<string, string> = {};
  for (const loc of plan.locations) {
    if (images[loc.id]) locationAssets[loc.id] = loc.id;
    else if (images[`bg-${loc.id}`]) locationAssets[loc.id] = `bg-${loc.id}`;
  }

  const propAssets: Record<string, string> = {};
  for (const prop of plan.props) {
    if (images[prop.id]) propAssets[prop.id] = prop.id;
    else if (images[`prop-${prop.id}`]) propAssets[prop.id] = `prop-${prop.id}`;
    for (const st of prop.states ?? []) {
      const stateKey = `${prop.id}-${st.id}`;
      if (images[stateKey]) propAssets[stateKey] = stateKey;
      else if (images[`prop-${stateKey}`]) propAssets[stateKey] = `prop-${stateKey}`;
    }
  }

  const assets: CyberPlanAssets = {
    locations: locationAssets,
    props: propAssets,
    effects: parsed.effects,
  };

  const voiceFileByAssetId = new Map<string, string>();
  const voices: CyberLineVoice[] = plan.lines.map((line, index) => {
    const file = options.voicesDir && existsSync(options.voicesDir) ? findVoiceFile(options.voicesDir, index) : null;
    if (file) {
      const assetId = `voice-${index + 1}`;
      voiceFileByAssetId.set(assetId, file);
      return { durationMs: probeAudioDurationMs(file), assetId };
    }
    return { durationMs: estimateLineDurationMs(line.text), assetId: "" };
  });

  const openingTemplate = options.noOpening ? null : defaultOpeningTemplate;
  const openingOptions = {
    ...defaultOpeningOptions,
    ...(options.signature !== undefined ? { signature: options.signature } : {}),
  };

  const compiled = compileCyberPlan(plan, voices, assets, undefined, library.characters, {
    template: openingTemplate,
    options: openingOptions,
  });

  let episode = compiled.episode;

  // 注入本地/内置音效库、特效库、光效库、自定义界面库（与原桌面端导出行为保持一致）
  const patches: Record<string, unknown> = {
    sounds: library.sounds,
    effects: library.effects,
  };
  if (options.uiKitId) {
    const kit = library.uiKits.find((k) => k.id === options.uiKitId);
    if (!kit) {
      throw new Error(`未找到界面库 "${options.uiKitId}"，可选：${library.uiKits.map((k) => k.id).join(", ")}`);
    }
    patches.uiKit = kit;
  }
  const usedAmbience = new Set(episode.scenes.map((s) => s.ambience).filter((a) => a && a !== "none"));
  const customAtmospheres = library.atmospheres.filter((a) => usedAmbience.has(a.id));
  if (customAtmospheres.length > 0) patches.atmospheres = customAtmospheres;

  episode = readCyberEpisode({ ...episode, ...patches });

  const narrationClips: NarrationTrackClip[] = [];
  for (const clip of episode.narration) {
    const filePath = voiceFileByAssetId.get(clip.assetId);
    if (filePath) narrationClips.push({ filePath, startMs: clip.startMs });
  }

  return {
    episode,
    images,
    narrationClips,
    library,
    warnings: [...library.issues, ...compiled.warnings],
  };
}

/**
 * 读取已有 Episode JSON 并结合图片目录组装渲染包。
 */
export function loadJsonToBundle(jsonText: string, imagesDir?: string, libraryDir?: string): {
  episode: ReturnType<typeof readExplainerEpisode>;
  images: Record<string, string>;
} {
  const library = loadPixelLibrary(libraryDir);
  const raw = JSON.parse(jsonText) as unknown;
  const episode = readExplainerEpisode(raw);
  const images = { ...library.characterAtlasDataUrls, ...loadImagesFromDir(imagesDir) };
  return { episode, images };
}
