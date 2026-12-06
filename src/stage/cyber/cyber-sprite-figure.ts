import type { CyberActorBeat, LibrarySpriteAction, LibrarySpriteBody } from "@foundation/contracts";
import { libraryActionsOf, resolveLibraryAction } from "@foundation/pixel-explainer";
import { actorActivity } from "./cyber-actor-activity";
import { rigHeight } from "./cyber-actor-rig";
import { lightSprite, type ActorRim } from "./cyber-actor-sprite";
import type { ActorState } from "./cyber-actor-state";
import type { ActorFigure } from "./cyber-figure";
import { canvas } from "./cyber-palette";
import { pixelateFrame } from "./cyber-sprite-pixelate";

/** 已解码的图集：舞台载入的资产位图，或编辑时刚拼好的画布。 */
export type Atlas = HTMLImageElement | HTMLCanvasElement | ImageBitmap;

const atlases = new Map<string, Atlas>();
const frames = new Map<string, HTMLCanvasElement>();

/**
 * 把图集地址解码为独立位图。图集动辄几千像素见方，HTMLImageElement.decode() 在其他窗口占用较多图片内存时
 * 会直接以 EncodingError 拒绝，createImageBitmap 不受该解码缓存限制。
 *
 * @param source - data URL 或 blob URL。
 * @returns 已解码的位图。
 * @throws {Error} 地址不可读或图片无法解码时抛出。
 */
export async function decodeAtlas(source: string): Promise<ImageBitmap> {
  const response = await fetch(source);
  if (!response.ok) throw new Error(`图集读取失败（${response.status}）。`);
  return createImageBitmap(await response.blob());
}

/**
 * 登记已解码的角色图集，供舞台按资产编号取用（图集内容不变，可在多个舞台间共享）。
 *
 * @param assetId - 图集资产编号。
 * @param image - 已解码图片或画布。
 * @returns 不返回值。
 */
export function registerAtlas(assetId: string, image: Atlas): void {
  atlases.set(assetId, image);
}

/**
 * 取得已登记的图集。
 *
 * @param assetId - 图集资产编号。
 * @returns 图集；未登记时返回 null。
 */
export function atlasImage(assetId: string): Atlas | null {
  return atlases.get(assetId) ?? null;
}

/**
 * 图片角色在某一时刻的贴图：按动作退回规则选出动作行，按开始时间算出帧号，加场景光。
 * 图集尚未登记时返回 null，由调用方改用骨架。
 *
 * @param body - 图片角色。
 * @param beat - 角色节拍。
 * @param state - 角色状态。
 * @param timeMs - 全片时间。
 * @param rim - 轮廓光。
 * @param size - 尺寸（已乘相对身高与进场缩放）。
 * @returns 贴图与锚点。
 */
export function spriteFigure(body: LibrarySpriteBody, beat: CyberActorBeat, state: ActorState, timeMs: number, rim: ActorRim,
  size: number): ActorFigure | null {
  const atlas = atlases.get(body.atlasAssetId);
  if (!atlas) return null;
  const activity = actorActivity(beat, state, timeMs);
  const action = resolveLibraryAction(libraryActionsOf(body), activity.action);
  const row = pickRow(body, action, state.facing);
  if (!row) return null;
  const elapsed = Math.max(0, timeMs - activity.sinceMs);
  const step = Math.floor(elapsed / row.frameMs);
  const index = row.mode === "loop" ? step % row.frames : Math.min(step, row.frames - 1);
  const artHeight = Math.max(8, Math.round(rigHeight * size));
  const ratio = artHeight / body.bodyHeight;
  const image = frameImage(atlas, body, row, index, row.facing === "left" ? { color: rim.color, side: (-rim.side) as 1 | -1 } : rim, ratio);
  const at = (x: number, y: number) => [Math.round(x * ratio) + 1, Math.round(y * ratio) + 1] as const;
  const center = body.cellWidth / 2;
  const top = body.footY - body.bodyHeight;
  return { image, foot: at(center, body.footY), hand: at(center + body.cellWidth * 0.3, body.footY - body.bodyHeight * 0.45),
    head: at(center + body.cellWidth * 0.15, top + body.bodyHeight * 0.2), crown: at(0, top)[1], scale: 1, smooth: false, mirrored: row.facing === "left" };
}

/**
 * 选择动作行：同名动作有左右两行时取与当前朝向一致的一行，否则取任意一行（绘制时翻转）。
 *
 * @returns 动作行。
 */
function pickRow(body: LibrarySpriteBody, action: string, facing: 1 | -1): LibrarySpriteAction | undefined {
  const rows = body.actions.filter((item) => item.action === action);
  return rows.find((item) => (item.facing === "right") === (facing === 1)) ?? rows[0];
}

/**
 * 裁出一帧、压成每格一个舞台逻辑像素的粗像素画（带深色描边），再加场景光（轮廓光照射侧已换算到原图朝向）。
 * 同一帧、同一光照、同一尺寸只生成一次。
 *
 * @param ratio - 每个原图像素对应的美术像素数。
 * @returns 像素帧贴图，四周各留 1 格描边。
 */
function frameImage(atlas: Atlas, body: LibrarySpriteBody, row: LibrarySpriteAction, index: number, rim: ActorRim, ratio: number): HTMLCanvasElement {
  const key = JSON.stringify([body.atlasAssetId, row.row, index, rim, ratio]);
  const cached = frames.get(key);
  if (cached) return cached;
  const cell = canvas(body.cellWidth, body.cellHeight);
  cell.getContext("2d")!.drawImage(atlas, index * body.cellWidth, row.row * body.cellHeight, body.cellWidth, body.cellHeight, 0, 0, body.cellWidth, body.cellHeight);
  const image = pixelateFrame(cell, ratio);
  lightSprite(image.getContext("2d", { willReadFrequently: true })!, image.width, image.height, rim);
  frames.set(key, image);
  return image;
}
