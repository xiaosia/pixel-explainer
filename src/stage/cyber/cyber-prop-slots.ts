import type { CyberBeat, CyberPropSlot, CyberSlotChange } from "@foundation/contracts";
import { easeOutBack, progress } from "./cyber-motion";
import { cyberColors } from "./cyber-palette";
import { cyberText } from "./cyber-text";

type PropBeat = Extract<CyberBeat, { kind: "prop" }>;

/** 道具在舞台上的包围盒：中心与宽高。 */
export interface SlotBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 文字逐字打出的间隔、数字滚动时长、格子逐格填入的间隔（毫秒）。 */
const typeMs = 40;
const countMs = 800;
const cellMs = 90;
const gridColumns = 7;

/**
 * 在承载道具的槽位里画出当前内容：文字逐字打出，数字滚动到目标，格子逐格填满。
 * 槽位内容全部由代码实时绘制，所以数字准确、可滚动，不会画进图片里。
 *
 * @param context - 世界坐标上下文。
 * @param beat - 道具节拍，提供各槽位的变化时间线。
 * @param timeMs - 全片时间。
 * @param slots - 该道具定义的槽位。
 * @param box - 道具当前的包围盒。
 * @param alpha - 道具当前的透明度，槽位内容跟随淡入淡出。
 * @returns 不返回值。
 */
export function drawPropSlots(context: CanvasRenderingContext2D, beat: PropBeat, timeMs: number, slots: readonly CyberPropSlot[] | undefined,
  box: SlotBox, alpha: number): void {
  if (!slots?.length || !beat.slotChanges?.length || alpha <= 0) return;
  for (const slot of slots) {
    const changes = beat.slotChanges.filter((change) => change.slotId === slot.id);
    const index = changes.reduce((last, change, at) => change.atMs <= timeMs ? at : last, -1);
    if (index < 0) continue;
    const rect = { x: box.x - box.width / 2 + slot.rect[0] * box.width, y: box.y - box.height / 2 + slot.rect[1] * box.height,
      width: slot.rect[2] * box.width, height: slot.rect[3] * box.height };
    context.globalAlpha = alpha;
    if (slot.kind === "text") drawText(context, changes[index]!, timeMs, rect);
    else if (slot.kind === "number") drawNumber(context, changes, index, timeMs, rect);
    else drawGrid(context, changes, index, timeMs, rect);
    context.globalAlpha = 1;
  }
}

/** 槽位在舞台上的矩形。 */
type Rect = { x: number; y: number; width: number; height: number };

/**
 * 文字槽：逐字打出，字号取槽位高度的六成。
 *
 * @returns 不返回值。
 */
function drawText(context: CanvasRenderingContext2D, change: CyberSlotChange, timeMs: number, rect: Rect): void {
  const count = Math.min([...change.text].length, Math.floor((timeMs - change.atMs) / typeMs) + 1);
  const text = [...change.text].slice(0, count).join("");
  if (text) drawCentered(context, text, rect, "sans", cyberColors.white);
}

/**
 * 数字槽：从上一次的数字（没有则用起始数字或 0）滚动到目标，滚动用回弹缓出，落定时轻微放大。
 *
 * @returns 不返回值。
 */
function drawNumber(context: CanvasRenderingContext2D, changes: CyberSlotChange[], index: number, timeMs: number, rect: Rect): void {
  const change = changes[index]!;
  const before = changes.slice(0, index).reverse().find((item) => item.to != null)?.to ?? 0;
  const from = change.from ?? before;
  const to = change.to ?? from;
  const value = from + (to - from) * Math.min(1, easeOutBack(progress(timeMs, change.atMs, countMs)));
  const fixed = value.toFixed(change.decimals);
  const [whole, fraction] = fixed.split(".") as [string, string | undefined];
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/gu, ",");
  drawCentered(context, `${change.prefix}${grouped}${fraction ? `.${fraction}` : ""}${change.suffix}`, rect, "mono", cyberColors.gold);
}

/**
 * 格子槽：七列网格，已填入的格子是金色块，高度随序号增高，像日历里金币越堆越高；每格按间隔依次填入。
 *
 * @returns 不返回值。
 */
function drawGrid(context: CanvasRenderingContext2D, changes: CyberSlotChange[], index: number, timeMs: number, rect: Rect): void {
  const change = changes[index]!;
  const total = Math.max(28, ...changes.map((item) => item.cells ?? 0));
  const rows = Math.ceil(total / gridColumns);
  const cellWidth = rect.width / gridColumns;
  const cellHeight = rect.height / rows;
  const before = changes.slice(0, index).reverse().find((item) => item.cells != null)?.cells ?? 0;
  const filled = Math.min(change.cells ?? before, before + Math.max(0, Math.floor((timeMs - change.atMs) / cellMs) + 1));
  for (let cell = 0; cell < total; cell += 1) {
    const x = rect.x + (cell % gridColumns) * cellWidth;
    const y = rect.y + Math.floor(cell / gridColumns) * cellHeight;
    context.fillStyle = "#33415f";
    context.fillRect(Math.round(x + 1), Math.round(y + 1), Math.max(1, Math.round(cellWidth - 2)), 1);
    if (cell >= filled) continue;
    const height = Math.max(2, Math.round((cellHeight - 3) * (0.35 + 0.65 * cell / total)));
    context.fillStyle = cyberColors.gold;
    context.fillRect(Math.round(x + 2), Math.round(y + cellHeight - 2 - height), Math.max(1, Math.round(cellWidth - 4)), height);
    context.fillStyle = "#fff4cf";
    context.fillRect(Math.round(x + 2), Math.round(y + cellHeight - 2 - height), Math.max(1, Math.round(cellWidth - 4)), 1);
  }
}

/**
 * 把文字居中画进槽位矩形；文字比槽位宽时等比缩小。
 *
 * @returns 不返回值。
 */
function drawCentered(context: CanvasRenderingContext2D, text: string, rect: Rect, font: "sans" | "mono", color: string): void {
  const size = Math.max(8, Math.min(28, Math.round(rect.height * 0.6)));
  const sprite = cyberText(text, { font, size, color, outline: cyberColors.ink, outlineWidth: 2 });
  const fit = Math.min(1, rect.width / sprite.width);
  const width = sprite.width * fit;
  const height = sprite.height * fit;
  context.drawImage(sprite, rect.x + (rect.width - width) / 2, rect.y + (rect.height - height) / 2, width, height);
}
