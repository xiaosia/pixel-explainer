import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { imageActionPrompts, imageCharacterPrompt } from "./image-prompts.js";
import { editImage, type ImageEditRequest } from "./openai-image.js";
import { checkSpritePng } from "./png-check.js";

export interface SpriteSheetOptions {
  ref: string;
  look: string;
  out?: string;
  idle?: string;
  actions?: string;
  model?: string;
  quality?: string;
  fidelity?: string;
  concurrency?: number;
  force?: boolean;
  dryRun?: boolean;
}

export async function runSpriteSheetGenerator(options: SpriteSheetOptions): Promise<void> {
  const reference = resolve(options.ref);
  const look = options.look.trim();
  if (!existsSync(reference) || !look) {
    throw new Error('用法：sprite-sheet --ref <参考图路径> --look "<英文角色外形>" [--out 目录] [--actions idle,walk] [--force] [--dry-run]');
  }
  const outDir = resolve(options.out ?? join(dirname(reference), "sprites"));
  const wanted = options.actions?.split(",").map((s) => s.trim()).filter(Boolean);
  const unknown = wanted?.filter((a) => !imageActionPrompts.some((i) => i.action === a)) ?? [];
  if (unknown.length) {
    throw new Error(`未知动作：${unknown.join("、")}。可选：${imageActionPrompts.map((i) => i.action).join(", ")}`);
  }
  const actions = imageActionPrompts.filter((item) => !wanted || wanted.includes(item.action));
  const apiKey = process.env.IMAGE_API_KEY || process.env.OPENAI_API_KEY || "";
  if (!apiKey && !options.dryRun) {
    throw new Error("缺少环境变量 IMAGE_API_KEY 或 OPENAI_API_KEY（如需仅导出提示词请加 --dry-run）。");
  }

  const base: Omit<ImageEditRequest, "prompt" | "images"> = {
    baseUrl: process.env.IMAGE_BASE_URL || process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
    apiKey,
    model: options.model || process.env.PIXEL_SPRITE_MODEL || "gpt-image-1",
    quality: options.quality || "high",
    fidelity: options.fidelity || "high",
  };

  await mkdir(outDir, { recursive: true });
  const failures: string[] = [];

  const generateOne = async (action: string, images: string[]) => {
    const item = imageActionPrompts.find((entry) => entry.action === action)!;
    const target = join(outDir, `${action}.png`);
    const prompt = imageCharacterPrompt(look, item);
    await writeFile(join(outDir, `${action}.prompt.txt`), prompt, "utf8");
    if (existsSync(target) && !options.force) {
      console.log(`跳过 ${action}：已存在（--force 覆盖）`);
      return;
    }
    if (options.dryRun) {
      console.log(`[dry-run] ${action}：参考图 ${images.length} 张，提示词已写入`);
      return;
    }
    console.log(`生成 ${action}（${item.label}）...`);
    try {
      const bytes = await editImage({ ...base, prompt, images });
      await writeFile(target, bytes);
      const problems = checkSpritePng(bytes);
      console.log(problems.length ? `⚠ ${action}：${problems.join("；")}` : `✓ ${action}`);
    } catch (error) {
      failures.push(action);
      console.log(`✗ ${action}：${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const idlePath = options.idle ? resolve(options.idle) : join(outDir, "idle.png");
  const idleWanted = actions.some((i) => i.action === "idle");
  if (!options.idle && (idleWanted || !existsSync(idlePath))) {
    await generateOne("idle", [reference]);
  }
  if (!existsSync(idlePath) && !options.dryRun) {
    throw new Error("待机图没有生成成功，其余动作需要它作为参考，已停止。");
  }

  const rest = actions.filter((i) => i.action !== "idle");
  const queue = [...rest];
  const conc = Math.max(1, Math.min(options.concurrency ?? 3, queue.length || 1));
  await Promise.all(
    Array.from({ length: conc }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) {
        await generateOne(item.action, [reference, idlePath]);
      }
    }),
  );

  console.log(`\n动作图集完成：${outDir}`);
  if (failures.length) {
    throw new Error(`失败 ${failures.length} 个动作：${failures.join("、")}（可用 --actions 单独重试）`);
  }
}
