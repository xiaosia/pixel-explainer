/** 生成结果的格式检查：读 PNG 头，确认尺寸为 3:2、带透明通道，供动作网格切图使用。 */

/**
 * 检查一张生成的 PNG 是否符合动作网格格式。
 *
 * @param bytes - PNG 字节。
 * @returns 问题列表；为空表示格式正确。
 */
export function checkSpritePng(bytes: Buffer): string[] {
  const signature = "89504e470d0a1a0a";
  if (bytes.length < 33 || bytes.subarray(0, 8).toString("hex") !== signature) return ["不是 PNG 文件"];
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  const colorType = bytes[25];
  const problems: string[] = [];
  if (Math.abs(width / height / 1.5 - 1) > 0.03) problems.push(`尺寸 ${width}×${height} 不是 3:2`);
  if (colorType !== 6 && colorType !== 4 && colorType !== 3) problems.push("没有透明通道，背景可能不是透明的");
  return problems;
}
