import { libraryActions, type LibraryCharacter, type LibraryCharacterBody, type LibraryCharacterSaveInput, type LibraryFigure,
  type LibrarySpriteAction } from "@foundation/contracts";
import { readCodeSource } from "./character-code-input.js";
import { readCharacterLook } from "./character-look-input.js";
import { readChoice, readList, readNumber, readRecord, readText } from "./validation-primitives.js";

/** 规整图集单格的最大边长与最多动作行数。 */
const maximumCell = 512;
const maximumRows = 40;
/** 规整图集 PNG 的大小上限。 */

/**
 * 校验舞台角色外观：外观数据与相对身高。
 *
 * @param value - 未信任的外观。
 * @param label - 出错时的名称。
 * @returns 外观。
 * @throws {Error} 字段不合法时抛出。
 */
export function readLibraryFigure(value: unknown, label = "角色外观"): LibraryFigure {
  const record = readRecord(value, label);
  return { body: readBody(record.body, `${label}数据`), height: readNumber(record.height ?? 1, 0.4, 2, `${label}相对身高`) };
}

/**
 * 校验已保存的角色记录。
 *
 * @param value - 未信任的记录。
 * @returns 角色。
 * @throws {Error} 字段不合法时抛出。
 */
export function readLibraryCharacter(value: unknown): LibraryCharacter {
  const record = readRecord(value, "角色");
  return { id: readText(record.id, "角色编号", 80), name: readText(record.name, "角色名字", 12),
    description: readDescription(record.description), figure: readLibraryFigure(record.figure),
    createdAt: readText(record.createdAt, "创建时间", 40), updatedAt: readText(record.updatedAt, "更新时间", 40) };
}

/**
 * 校验保存角色的请求。图片角色新建时必须带图集 PNG；修改时可沿用已有图集。
 *
 * @param value - 未信任的请求。
 * @returns 请求。
 * @throws {Error} 字段不合法或缺少图集时抛出。
 */
export function readCharacterSaveInput(value: unknown): LibraryCharacterSaveInput {
  const record = readRecord(value, "保存角色请求");
  const atlasPng = record.atlasPng == null ? null : record.atlasPng;
  if (atlasPng !== null && (!(atlasPng instanceof Uint8Array) || !atlasPng.length)) {
    throw new Error("角色图集必须是 PNG。");
  }
  const figure = readRecord(record.figure, "角色外观");
  const body = readRecord(figure.body, "角色外观数据");
  const pending = body.kind === "sprite" && atlasPng ? { ...figure, body: { ...body, atlasAssetId: "pending" } } : figure;
  return { id: record.id == null ? null : readText(record.id, "角色编号", 80), name: readText(record.name, "角色名字", 12),
    description: readDescription(record.description), figure: readLibraryFigure(pending), atlasPng };
}

/** 角色描述：可以为空，最多 300 字。 */
function readDescription(value: unknown): string {
  if (value == null || value === "") return "";
  return readText(value, "角色描述", 300);
}

/**
 * 校验外观数据：图片角色检查图集格子与动作行，代码角色检查字符画格式，骨架角色检查外观参数。
 *
 * @returns 外观数据。
 */
function readBody(value: unknown, label: string): LibraryCharacterBody {
  const record = readRecord(value, label);
  if (record.kind === "code") return { kind: "code", source: readCodeSource(record.source) };
  if (record.kind === "rig") return { kind: "rig", look: readCharacterLook(record.look, `${label}骨架外观`) };
  if (record.kind !== "sprite") throw new Error(`${label}类型只能是图片、代码或骨架。`);
  const cellWidth = Math.round(readNumber(record.cellWidth, 8, maximumCell, `${label}格宽`));
  const cellHeight = Math.round(readNumber(record.cellHeight, 8, maximumCell, `${label}格高`));
  const actions = readList(record.actions, `${label}动作`, 1, maximumRows).map((item, index) => readSpriteAction(item, `${label}第 ${index + 1} 个动作`));
  if (!actions.some((action) => action.action === "idle")) throw new Error("图片角色至少需要一个待机动作。");
  if (new Set(actions.map((action) => action.row)).size !== actions.length) throw new Error(`${label}的动作行重复。`);
  if (new Set(actions.map((action) => `${action.action}:${action.facing}`)).size !== actions.length) throw new Error(`${label}有同名同朝向的动作。`);
  return { kind: "sprite", atlasAssetId: readText(record.atlasAssetId, `${label}图集`, 80), cellWidth, cellHeight,
    footY: Math.round(readNumber(record.footY, 1, cellHeight, `${label}脚底线`)),
    bodyHeight: Math.round(readNumber(record.bodyHeight, 4, cellHeight, `${label}身高`)), actions };
}

/** 校验图集中的一个动作行。 */
function readSpriteAction(value: unknown, label: string): LibrarySpriteAction {
  const record = readRecord(value, label);
  return { action: readChoice(record.action, libraryActions, `${label}名称`), row: Math.round(readNumber(record.row, 0, maximumRows - 1, `${label}行号`)),
    frames: Math.round(readNumber(record.frames, 1, 32, `${label}帧数`)), frameMs: Math.round(readNumber(record.frameMs ?? 120, 40, 1_000, `${label}每帧时长`)),
    mode: readChoice(record.mode ?? "loop", ["loop", "once"] as const, `${label}播放方式`),
    facing: readChoice(record.facing ?? "right", ["left", "right"] as const, `${label}朝向`) };
}
