/** 道具类型：sprite 是普通物件，carrier 是承载文字或数字的道具（黑板、日历格、展柜、价签等）。 */
export type CyberPropKind = "sprite" | "carrier";

/** 道具的一种状态：同一个物件的一种样子，如木棍、发光、神剑；图片为空时沿用道具本身的图片。 */
export interface CyberPropState {
  id: string;
  name: string;
  prompt: string;
  assetId: string | null;
}

/** 承载道具上的槽位类型：text 文字、number 可滚动的数字、grid 逐格填充的格子（日历、柱子、勾选）。 */
export type CyberSlotKind = "text" | "number" | "grid";

/** 承载道具上留给代码写内容的槽位；rect 为相对道具图的 [x, y, 宽, 高]，取值 0–1。 */
export interface CyberPropSlot {
  id: string;
  kind: CyberSlotKind;
  rect: [number, number, number, number];
}

/** 状态切换的过渡：crossfade 叠化、flash 闪光变身、break 破碎、glow 点亮。 */
export type CyberStateFx = "crossfade" | "flash" | "break" | "glow";

/** 道具退场方式。 */
export type CyberPropExit = "fade" | "drop" | "none";

/** 道具在 atMs 切换到另一种状态。 */
export interface CyberPropStateChange {
  atMs: number;
  stateId: string;
  fx: CyberStateFx;
}

/**
 * 槽位在 atMs 的新内容：text 槽用 text；number 槽从 from 滚动到 to；grid 槽填到 cells 格。
 * 不用的字段为空串或 null。
 */
export interface CyberSlotChange {
  atMs: number;
  slotId: string;
  text: string;
  from: number | null;
  to: number | null;
  cells: number | null;
  decimals: number;
  prefix: string;
  suffix: string;
}

/** 道具节拍在显示期间的状态与槽位变化，以及退场方式；都缺省时与旧版道具节拍完全一致。 */
export interface CyberPropTimeline {
  exit?: CyberPropExit;
  stateChanges?: CyberPropStateChange[];
  slotChanges?: CyberSlotChange[];
}

/** 道具表里的状态与槽位定义；都缺省时是只有一张图的普通道具。 */
export interface CyberPropKit {
  kind?: CyberPropKind;
  states?: CyberPropState[];
  slots?: CyberPropSlot[];
}
