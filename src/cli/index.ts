#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cyberStageScale } from "@foundation/contracts";
import {
  buildMarkupGuide,
  cyberFinanceSample,
  cyberSoundCues,
  isScriptMarkup,
  parseScriptMarkup,
  readCyberEpisode,
  readExplainerEpisode,
} from "@foundation/pixel-explainer";
import { runSpriteSheetGenerator } from "../sprite-sheet/run-sprite-sheet.js";
import { generateAssetsForPlan, type AssetGenMode } from "./asset-generator.js";
import { compileMarkupToBundle, loadJsonToBundle } from "./compile-markup.js";
import { renderHeadlessVideo } from "./headless-stage.js";
import { initPixelLibraryDir, loadPixelLibrary } from "./library-loader.js";
import { resolveFfmpegBin } from "./raw-frame-encoder.js";
import { mixNarrationWithSoundTrack, writeSoundTrack, type NarrationTrackClip } from "./sound-synth.js";
import { generateVoicesForPlan, type VoiceProvider } from "./voice-generator.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultStageDir = path.resolve(__dirname, "stage");

interface ParsedArgs {
  command: string;
  positional: string[];
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const [command = "help", ...rest] = argv;
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i]!;
    if (arg === "-o" || arg === "--output") {
      flags.output = rest[++i] ?? "";
    } else if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = rest[i + 1];
        if (next && !next.startsWith("-")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else {
      positional.push(arg);
    }
  }
  return { command, positional, flags };
}

function strFlag(flags: Record<string, string | boolean>, key: string): string | undefined {
  const v = flags[key];
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

function resolveLibraryDir(flags: Record<string, string | boolean>): string | undefined {
  const explicit = strFlag(flags, "library");
  if (explicit) return explicit;
  const localDefault = path.resolve("pixel-library");
  return existsSync(localDefault) ? localDefault : undefined;
}

function printHelp(): void {
  console.log(`pixel-explainer — 独立像素讲解视频渲染 CLI

用法：
  pixel-explainer guide [--library <dir>]                输出完整分镜标记语法与可用资源库清单
  pixel-explainer validate <file> [--library <dir>]      校验分镜标记 (.markup/.md) 或规格 (.json)
  pixel-explainer library init|list|validate [--library <dir>]  初始化、查看或严格校验本地资源库（含特效 script 语法预检）
  pixel-explainer sprite-sheet --ref <img> --look "..."  基于参考图批量生成像素角色动作图集
  pixel-explainer generate-assets <markup> -o <dir>      生成场景背景与透明道具 PNG（默认纯代码生成）
  pixel-explainer generate-voices <markup> -o <dir>      批量生成逐句配音（腾讯云/阿里云/开源 Edge TTS/本地 TTS）
  pixel-explainer compile <markup> -o <out.json>         将分镜标记编译为可渲染规格 JSON
  pixel-explainer render <input> -o <out.mp4>            无头渲染并导出 1080p MP4（支持分镜标记或 JSON）
  pixel-explainer sample -o <out.mp4>                    导出内置赛博财经示例样片（用于验证环境）

常用选项：
  --library <dir>           本地资源库目录（默认检测 ./pixel-library，兼容原桌面端目录结构）
  --images <dir>            背景/道具图片目录（render 可加 --auto-assets 自动代码补齐缺失图片）
  --voices <dir>            逐句配音目录（render 可加 --auto-voices 自动生成并混音）
  --mode <code|auto|api>    generate-assets 模式：默认 code（纯代码）；auto 有 Key 调模型否则代码；api 强制模型
  --provider <auto|edge|tencent|aliyun|openai-tts>  generate-voices 配音引擎（默认 auto）
  --voice <name>            指定音色（如 zh-CN-YunxiNeural / 101001 / Cherry）
  --ui-kit <id>             指定界面皮肤（neon-cyber / paper-note / comic-panel / retro-desktop / retro-rpg / candy-pop / terminal-hud / mecha-tactical）
  --no-opening              不插入默认片头
  --signature <text>        片头右上角署名
  --fps <n>                 帧率（默认 30）
  --scale <n>               输出缩放倍数（赛博 960x540 默认 2 → 1920x1080）
  --skip-check              跳过渲染前确定性帧自检
`);
}

function cmdGuide(flags: Record<string, string | boolean>): void {
  const lib = loadPixelLibrary(resolveLibraryDir(flags));
  const guide = buildMarkupGuide({
    characters: [...lib.characters.values()].map((c) => ({ id: c.id, name: c.name, description: c.description })),
    effects: lib.effects,
    atmospheres: lib.atmospheres.map((a) => ({ id: a.id, name: a.name, description: a.description })),
    notes: "",
    script: "",
  });
  const uiKitList = lib.uiKits.map((k) => `- ${k.id}：${k.name}（${k.description}）`).join("\n");
  console.log(`${guide}\n\n## 可用界面库（可通过 --ui-kit 指定）\n${uiKitList}`);
}

function cmdLibrary(action: string, flags: Record<string, string | boolean>): void {
  const dir = strFlag(flags, "library") || "pixel-library";
  if (action === "init") {
    const root = initPixelLibraryDir(dir);
    console.log(`已初始化本地资源库：${root}`);
    return;
  }
  const lib = loadPixelLibrary(dir);
  if (action === "validate") {
    const errors = [...lib.issues];
    for (const eff of lib.effects) {
      if (eff.script) {
        try {
          // 语法预检：与渲染端签名 (ctx, fx) 一致
          new Function("ctx", "fx", eff.script);
        } catch (err) {
          errors.push(`特效 ${eff.id} 的 script 存在语法错误：${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }
    if (errors.length > 0) {
      console.error(`资源库校验失败（共 ${errors.length} 处问题）：`);
      for (const e of errors) console.error(`  - ${e}`);
      process.exitCode = 1;
      return;
    }
    console.log(
      `资源库校验通过：${lib.rootDir || "(仅内置资源)"} — 角色 ${lib.characters.size}、特效 ${lib.effects.length}、音效 ${lib.sounds.length}、光效 ${lib.atmospheres.length}、界面库 ${lib.uiKits.length}`,
    );
    return;
  }
  console.log(`资源库目录：${lib.rootDir || "(未创建，仅显示内置资源)"}`);
  console.log(`- 角色库 (${lib.characters.size})：${[...lib.characters.values()].map((c) => `${c.id}(${c.name})`).join("、") || "无"}`);
  console.log(`- 特效库 (${lib.effects.length})：${lib.effects.map((e) => `${e.id}(${e.name})`).join("、") || "无"}`);
  console.log(`- 音效库 (${lib.sounds.length})：${lib.sounds.map((s) => s.id).join("、")}`);
  console.log(`- 光效库 (${lib.atmospheres.length})：${lib.atmospheres.map((a) => a.id).join("、")}`);
  console.log(`- 界面库 (${lib.uiKits.length})：${lib.uiKits.map((k) => k.id).join("、")}`);
  if (lib.issues.length > 0) {
    console.warn("读取警告：");
    for (const issue of lib.issues) console.warn(`  - ${issue}`);
  }
}

function cmdValidate(filePath: string, flags: Record<string, string | boolean>): void {
  if (!filePath || !existsSync(filePath)) {
    throw new Error(`找不到文件：${filePath || "(未指定)"}`);
  }
  const text = readFileSync(filePath, "utf8");
  if (filePath.endsWith(".json") || (!isScriptMarkup(text) && text.trimStart().startsWith("{"))) {
    const ep = readExplainerEpisode(JSON.parse(text));
    console.log(`校验通过（Episode v${ep.version}）："${ep.title}"，时长 ${(ep.durationMs / 1000).toFixed(1)} 秒`);
    return;
  }
  const lib = loadPixelLibrary(resolveLibraryDir(flags));
  const res = parseScriptMarkup(text, { effects: lib.effects });
  if (!res.plan) {
    console.error("分镜标记校验失败：");
    for (const issue of res.issues) console.error(`  第 ${issue.line} 行：${issue.message}`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `校验通过（分镜标记）："${res.plan.title}"，${res.plan.chapters.length} 章、${res.plan.lines.length} 句口播、${res.plan.beats.length} 个节拍、${res.plan.locations.length} 个地点、${res.plan.props.length} 个道具`,
  );
}

async function cmdGenerateAssets(filePath: string, flags: Record<string, string | boolean>): Promise<void> {
  if (!filePath || !existsSync(filePath)) throw new Error(`找不到分镜标记文件：${filePath || "(未指定)"}`);
  const lib = loadPixelLibrary(resolveLibraryDir(flags));
  const parsed = parseScriptMarkup(readFileSync(filePath, "utf8"), { effects: lib.effects });
  if (!parsed.plan) {
    throw new Error(`分镜标记校验失败：\n${parsed.issues.map((i) => `  第 ${i.line} 行：${i.message}`).join("\n")}`);
  }
  const outDir = path.resolve(strFlag(flags, "output") || path.join(path.dirname(filePath), "assets", "images"));
  const mode = (strFlag(flags, "mode") || "code") as AssetGenMode;
  const res = await generateAssetsForPlan(parsed.plan, {
    outDir,
    mode,
    force: Boolean(flags.force),
    model: strFlag(flags, "model"),
  });
  console.log(
    `素材生成完成：${outDir}（新生成 ${res.generated.length} 张 [代码 ${res.usedCodeCount} / 模型 ${res.usedApiCount}]，跳过已存在 ${res.skipped.length} 张）`,
  );
}

async function cmdGenerateVoices(filePath: string, flags: Record<string, string | boolean>): Promise<void> {
  if (!filePath || !existsSync(filePath)) throw new Error(`找不到分镜标记文件：${filePath || "(未指定)"}`);
  const lib = loadPixelLibrary(resolveLibraryDir(flags));
  const parsed = parseScriptMarkup(readFileSync(filePath, "utf8"), { effects: lib.effects });
  if (!parsed.plan) {
    throw new Error(`分镜标记校验失败：\n${parsed.issues.map((i) => `  第 ${i.line} 行：${i.message}`).join("\n")}`);
  }
  const outDir = path.resolve(strFlag(flags, "output") || path.join(path.dirname(filePath), "assets", "voices"));
  const provider = (strFlag(flags, "provider") || "auto") as VoiceProvider;
  const speedStr = strFlag(flags, "speed");
  const res = await generateVoicesForPlan(parsed.plan, {
    outDir,
    provider,
    voice: strFlag(flags, "voice"),
    model: strFlag(flags, "model"),
    rate: strFlag(flags, "rate"),
    speed: speedStr ? Number.parseFloat(speedStr) : undefined,
    force: Boolean(flags.force),
  });
  console.log(
    `配音生成完成 [${res.provider}]：${outDir}（新生成 ${res.generated.length} 句，跳过已存在 ${res.skipped.length} 句）`,
  );
}

function cmdCompile(filePath: string, flags: Record<string, string | boolean>): void {
  if (!filePath || !existsSync(filePath)) throw new Error(`找不到分镜标记文件：${filePath || "(未指定)"}`);
  const outPath = strFlag(flags, "output") || filePath.replace(/\.[^.]+$/, ".episode.json");
  const bundle = compileMarkupToBundle(readFileSync(filePath, "utf8"), {
    imagesDir: strFlag(flags, "images"),
    voicesDir: strFlag(flags, "voices"),
    libraryDir: resolveLibraryDir(flags),
    uiKitId: strFlag(flags, "ui-kit"),
    noOpening: Boolean(flags["no-opening"]),
    signature: strFlag(flags, "signature"),
  });

  mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  writeFileSync(outPath, JSON.stringify(bundle.episode, null, 2), "utf8");
  console.log(`编译完成：${path.resolve(outPath)}（时长 ${(bundle.episode.durationMs / 1000).toFixed(1)} 秒，${bundle.episode.scenes.length} 个场景）`);
  if (bundle.warnings.length > 0) {
    console.warn("警告：");
    for (const w of bundle.warnings) console.warn(`  - ${w}`);
  }
}

async function renderBundleToMp4(
  episode: ReturnType<typeof readExplainerEpisode>,
  images: Record<string, string>,
  narrationClips: NarrationTrackClip[],
  outPath: string,
  flags: Record<string, string | boolean>,
): Promise<void> {
  const stageDir = strFlag(flags, "stage-dir") ? path.resolve(strFlag(flags, "stage-dir")!) : defaultStageDir;
  if (!existsSync(path.join(stageDir, "pixel-stage.html"))) {
    throw new Error(`找不到舞台构建目录 ${stageDir}，请先运行 pnpm run build。`);
  }

  const fps = strFlag(flags, "fps") ? Number.parseInt(strFlag(flags, "fps")!, 10) : 30;
  const defaultScale = episode.version === 2 ? 1920 / (480 * cyberStageScale) : 4;
  const scale = strFlag(flags, "scale") ? Number.parseFloat(strFlag(flags, "scale")!) : defaultScale;
  const skipCheck = Boolean(flags["skip-check"]);

  const resolvedOut = path.resolve(outPath);
  mkdirSync(path.dirname(resolvedOut), { recursive: true });

  const tmpBase = path.join(os.tmpdir(), `pixel-explainer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const sfxWav = `${tmpBase}-sfx.wav`;
  const mixedWav = `${tmpBase}-mix.wav`;
  let audioPath: string | null = null;

  try {
    if (episode.version === 2) {
      const cues = cyberSoundCues(episode);
      writeSoundTrack(sfxWav, episode.durationMs, cues);
      audioPath = sfxWav;
      if (narrationClips.length > 0) {
        mixNarrationWithSoundTrack(sfxWav, narrationClips, mixedWav, resolveFfmpegBin());
        audioPath = mixedWav;
      }
    }

    const started = Date.now();
    const controller = new AbortController();
    process.once("SIGINT", () => controller.abort());

    console.log(`开始渲染 "${episode.title}"（${(episode.durationMs / 1000).toFixed(1)}s @ ${fps}fps，人声 ${narrationClips.length} 句）...`);
    const size = await renderHeadlessVideo({
      stageDir,
      scene: episode,
      images,
      durationMs: episode.durationMs,
      fps,
      scale,
      audioPath,
      output: resolvedOut,
      skipDeterminismCheck: skipCheck,
      signal: controller.signal,
      onProgress: (progress, frame, total) => {
        console.log(`[render] ${Math.round(progress * 100)}% (${frame}/${total})`);
      },
    });
    const elapsed = ((Date.now() - started) / 1_000).toFixed(1);
    console.log(`导出完成：${resolvedOut}（${Math.round(size.width * scale)}x${Math.round(size.height * scale)}，耗时 ${elapsed} 秒）`);
  } finally {
    for (const f of [sfxWav, mixedWav]) {
      if (existsSync(f)) {
        try { unlinkSync(f); } catch { /* ignore */ }
      }
    }
  }
}

async function cmdRender(inputPath: string, flags: Record<string, string | boolean>): Promise<void> {
  if (!inputPath || !existsSync(inputPath)) throw new Error(`找不到输入文件：${inputPath || "(未指定)"}`);
  const outPath = strFlag(flags, "output") || inputPath.replace(/\.[^.]+$/, ".mp4");
  const text = readFileSync(inputPath, "utf8");
  const libraryDir = resolveLibraryDir(flags);
  const isJson = inputPath.endsWith(".json") || (!isScriptMarkup(text) && text.trimStart().startsWith("{"));

  if (isJson) {
    const { episode, images } = loadJsonToBundle(text, strFlag(flags, "images"), libraryDir);
    await renderBundleToMp4(episode, images, [], outPath, flags);
    return;
  }

  let imagesDir = strFlag(flags, "images");
  let voicesDir = strFlag(flags, "voices");

  // 支持 --auto-assets 与 --auto-voices 一键补齐素材和配音
  if (flags["auto-assets"] || flags["auto-voices"]) {
    const lib = loadPixelLibrary(libraryDir);
    const parsed = parseScriptMarkup(text, { effects: lib.effects });
    if (!parsed.plan) {
      throw new Error(`分镜标记校验失败：\n${parsed.issues.map((i) => `  第 ${i.line} 行：${i.message}`).join("\n")}`);
    }
    if (flags["auto-assets"]) {
      imagesDir = path.resolve(imagesDir || path.join(path.dirname(path.resolve(outPath)), "assets", "images"));
      await generateAssetsForPlan(parsed.plan, {
        outDir: imagesDir,
        mode: (strFlag(flags, "mode") || "code") as AssetGenMode,
        force: Boolean(flags.force),
        model: strFlag(flags, "model"),
      });
    }
    if (flags["auto-voices"]) {
      voicesDir = path.resolve(voicesDir || path.join(path.dirname(path.resolve(outPath)), "assets", "voices"));
      await generateVoicesForPlan(parsed.plan, {
        outDir: voicesDir,
        provider: (strFlag(flags, "provider") || "auto") as VoiceProvider,
        voice: strFlag(flags, "voice"),
        model: strFlag(flags, "voice-model"),
        rate: strFlag(flags, "rate"),
        force: Boolean(flags.force),
      });
    }
  }

  const bundle = compileMarkupToBundle(text, {
    imagesDir,
    voicesDir,
    libraryDir,
    uiKitId: strFlag(flags, "ui-kit"),
    noOpening: Boolean(flags["no-opening"]),
    signature: strFlag(flags, "signature"),
  });
  if (bundle.warnings.length > 0) {
    console.warn("编译警告：");
    for (const w of bundle.warnings) console.warn(`  - ${w}`);
  }
  await renderBundleToMp4(bundle.episode, bundle.images, bundle.narrationClips, outPath, flags);
}

async function cmdSample(flags: Record<string, string | boolean>): Promise<void> {
  const outPath = strFlag(flags, "output") || "output/cyber-sample.mp4";
  const episode = readCyberEpisode(cyberFinanceSample);
  await renderBundleToMp4(episode, {}, [], outPath, flags);
}

async function main(): Promise<void> {
  const { command, positional, flags } = parseArgs(process.argv.slice(2));
  switch (command) {
    case "guide":
      cmdGuide(flags);
      break;
    case "library":
      cmdLibrary(positional[0] || "list", flags);
      break;
    case "sprite-sheet":
      await runSpriteSheetGenerator({
        ref: strFlag(flags, "ref") || "",
        look: strFlag(flags, "look") || "",
        out: strFlag(flags, "out") || strFlag(flags, "output"),
        idle: strFlag(flags, "idle"),
        actions: strFlag(flags, "actions"),
        model: strFlag(flags, "model"),
        quality: strFlag(flags, "quality"),
        fidelity: strFlag(flags, "fidelity"),
        concurrency: strFlag(flags, "concurrency") ? Number(strFlag(flags, "concurrency")) : undefined,
        force: Boolean(flags.force),
        dryRun: Boolean(flags["dry-run"]),
      });
      break;
    case "validate":
      cmdValidate(positional[0] ?? "", flags);
      break;
    case "generate-assets":
      await cmdGenerateAssets(positional[0] ?? "", flags);
      break;
    case "generate-voices":
      await cmdGenerateVoices(positional[0] ?? "", flags);
      break;
    case "compile":
      cmdCompile(positional[0] ?? "", flags);
      break;
    case "render":
      await cmdRender(positional[0] ?? "", flags);
      break;
    case "sample":
      await cmdSample(flags);
      break;
    case "help":
    case "-h":
    case "--help":
      printHelp();
      break;
    default:
      console.error(`未知命令：${command}`);
      printHelp();
      process.exitCode = 1;
  }
}

main().catch((err: unknown) => {
  console.error("[pixel-explainer error]", err instanceof Error ? err.message : err);
  process.exit(1);
});
