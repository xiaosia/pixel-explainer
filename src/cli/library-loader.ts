import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type {
  LibraryCharacter,
  PixelAtmosphere,
  PixelEffect,
  PixelSound,
  PixelUiKit,
} from "@foundation/contracts";
import {
  builtinAtmospheres,
  builtinSounds,
  builtinUiKits,
  readLibraryCharacter,
  readPixelAtmosphere,
  readPixelEffect,
  readPixelSound,
  readPixelUiKit,
} from "@foundation/pixel-explainer";

export interface LoadedPixelLibrary {
  rootDir: string;
  characters: Map<string, LibraryCharacter>;
  characterAtlasDataUrls: Record<string, string>;
  effects: PixelEffect[];
  sounds: PixelSound[];
  atmospheres: PixelAtmosphere[];
  uiKits: PixelUiKit[];
  issues: string[];
}

function readSubfoldersJson(
  dir: string,
  filename: string,
): Array<{ id: string; folder: string; raw: unknown }> {
  if (!existsSync(dir)) return [];
  const entries: Array<{ id: string; folder: string; raw: unknown }> = [];
  for (const dirent of readdirSync(dir, { withFileTypes: true })) {
    if (!dirent.isDirectory()) continue;
    const folder = path.join(dir, dirent.name);
    const jsonPath = path.join(folder, filename);
    if (!existsSync(jsonPath)) continue;
    try {
      const raw = JSON.parse(readFileSync(jsonPath, "utf8")) as unknown;
      entries.push({ id: dirent.name, folder, raw });
    } catch {
      // skip invalid json
    }
  }
  return entries;
}

/**
 * 加载本地 pixel-library 资源库目录：
 * - characters/<id>/character.json (+ atlas.png)
 * - effects/<id>/effect.json
 * - sounds/<id>/sound.json
 * - atmospheres/<id>/atmosphere.json
 * - ui-kits/<id>/kit.json
 */
export function loadPixelLibrary(libraryDir?: string): LoadedPixelLibrary {
  const rootDir = libraryDir ? path.resolve(libraryDir) : "";
  const characters = new Map<string, LibraryCharacter>();
  const characterAtlasDataUrls: Record<string, string> = {};
  const effects: PixelEffect[] = [];
  const soundMap = new Map<string, PixelSound>(builtinSounds.map((s) => [s.id, s]));
  const atmoMap = new Map<string, PixelAtmosphere>(builtinAtmospheres.map((a) => [a.id, a]));
  const kitMap = new Map<string, PixelUiKit>(builtinUiKits.map((k) => [k.id, k]));
  const issues: string[] = [];

  if (!rootDir || !existsSync(rootDir)) {
    return {
      rootDir,
      characters,
      characterAtlasDataUrls,
      effects,
      sounds: [...soundMap.values()],
      atmospheres: [...atmoMap.values()],
      uiKits: [...kitMap.values()],
      issues,
    };
  }

  // 1. 角色库
  for (const { id, folder, raw } of readSubfoldersJson(path.join(rootDir, "characters"), "character.json")) {
    try {
      const obj = raw as Record<string, unknown>;
      const body = (obj.body ?? {}) as Record<string, unknown>;
      let patchedBody = body;
      if (body.kind === "sprite") {
        const atlasFile = typeof body.atlas === "string" ? body.atlas : "atlas.png";
        const atlasPath = path.join(folder, atlasFile);
        if (!existsSync(atlasPath)) {
          issues.push(`角色 ${id} 缺少图集文件 ${atlasFile}`);
          continue;
        }
        const assetId = `lib-char-atlas-${id}`;
        characterAtlasDataUrls[assetId] = `data:image/png;base64,${readFileSync(atlasPath).toString("base64")}`;
        patchedBody = { ...body, atlasAssetId: assetId };
      }
      const figure = { height: obj.height ?? 1, body: patchedBody };
      const char = readLibraryCharacter({
        id: obj.id ?? id,
        name: obj.name ?? id,
        description: obj.description ?? "",
        figure,
        createdAt: obj.createdAt ?? new Date().toISOString(),
        updatedAt: obj.updatedAt ?? new Date().toISOString(),
      });
      characters.set(char.id, char);
    } catch (err) {
      issues.push(`角色 ${id} 读取失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 2. 特效库
  for (const { id, raw } of readSubfoldersJson(path.join(rootDir, "effects"), "effect.json")) {
    try {
      const eff = readPixelEffect(raw);
      if (eff.enabled !== false) effects.push(eff);
    } catch (err) {
      issues.push(`特效 ${id} 读取失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 3. 音效库（覆盖同名内置）
  for (const { id, raw } of readSubfoldersJson(path.join(rootDir, "sounds"), "sound.json")) {
    try {
      const s = readPixelSound(raw);
      soundMap.set(s.id, s);
    } catch (err) {
      issues.push(`音效 ${id} 读取失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 4. 光效库（覆盖同名内置，并把 textures/ 下的本地贴图内联为 layer.src data URL）
  for (const { id, folder, raw } of readSubfoldersJson(path.join(rootDir, "atmospheres"), "atmosphere.json")) {
    try {
      const a = readPixelAtmosphere(raw);
      const hydratedLayers = a.layers.map((layer) => {
        if (layer.kind !== "texture" || !layer.image || layer.src) return layer;
        const texPath = path.join(folder, "textures", layer.image);
        if (!existsSync(texPath)) {
          issues.push(`光效 ${id} 缺少贴图 textures/${layer.image}`);
          return layer;
        }
        const ext = path.extname(layer.image).toLowerCase();
        const mime = ext === ".webp" ? "image/webp" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "image/png";
        const dataUrl = `data:${mime};base64,${readFileSync(texPath).toString("base64")}`;
        return { ...layer, src: dataUrl };
      });
      atmoMap.set(a.id, { ...a, layers: hydratedLayers });
    } catch (err) {
      issues.push(`光效 ${id} 读取失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // 5. 界面库（覆盖同名内置）
  for (const { id, raw } of readSubfoldersJson(path.join(rootDir, "ui-kits"), "kit.json")) {
    try {
      const k = readPixelUiKit(raw);
      kitMap.set(k.id, k);
    } catch (err) {
      issues.push(`界面库 ${id} 读取失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return {
    rootDir,
    characters,
    characterAtlasDataUrls,
    effects,
    sounds: [...soundMap.values()],
    atmospheres: [...atmoMap.values()],
    uiKits: [...kitMap.values()],
    issues,
  };
}

/**
 * 初始化一个空的本地资源库目录结构（含 README 说明）。
 */
export function initPixelLibraryDir(libraryDir: string): string {
  const root = path.resolve(libraryDir);
  for (const sub of ["characters", "effects", "sounds", "atmospheres", "ui-kits"]) {
    mkdirSync(path.join(root, sub), { recursive: true });
  }
  const readme = path.join(root, "README.md");
  if (!existsSync(readme)) {
    writeFileSync(
      readme,
      `# pixel-library 本地资源库\n\n- \`characters/<id>/character.json\` (+ \`atlas.png\`): 自定义图片角色或代码角色\n- \`effects/<id>/effect.json\`: 自定义像素特效\n- \`sounds/<id>/sound.json\`: 自定义 ZzFX 音效\n- \`atmospheres/<id>/atmosphere.json\`: 自定义场景光效\n- \`ui-kits/<id>/kit.json\`: 自定义游戏界面皮肤\n`,
      "utf8",
    );
  }
  return root;
}
