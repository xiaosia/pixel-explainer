/**
 * Scale2x（EPX）放大：每个像素变成 2×2，并按上下左右邻居把斜边补成平滑台阶，适合像素画放大后保持锐利又不发锯齿。
 *
 * @param source - 原像素。
 * @returns 两倍尺寸的新像素。
 */
export function scale2x(source: ImageData): ImageData {
  const { width, height } = source;
  const input = new Uint32Array(source.data.buffer.slice(0));
  const output = new ImageData(width * 2, height * 2);
  const out = new Uint32Array(output.data.buffer);
  const at = (x: number, y: number) => input[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))]!;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = at(x, y);
      const a = at(x, y - 1);
      const b = at(x + 1, y);
      const c = at(x - 1, y);
      const d = at(x, y + 1);
      const row = y * 2 * width * 2;
      const column = x * 2;
      out[row + column] = c === a && c !== d && a !== b ? a : p;
      out[row + column + 1] = a === b && a !== c && b !== d ? b : p;
      out[row + width * 2 + column] = d === c && d !== b && c !== a ? c : p;
      out[row + width * 2 + column + 1] = b === d && b !== a && d !== c ? d : p;
    }
  }
  return output;
}

/**
 * 按色块自动加明暗：每个色块靠上的两行提亮，靠背光一侧的两列压暗，让平涂的部件有体积感。
 *
 * @param image - 原地修改的像素（已放大）。
 * @param backSide - 背光一侧：-1 左、1 右。
 * @returns 不返回值。
 */
export function bevel(image: ImageData, backSide: 1 | -1): void {
  const { width, height, data } = image;
  const original = new Uint32Array(data.buffer.slice(0));
  const same = (x: number, y: number, color: number) => x >= 0 && y >= 0 && x < width && y < height && original[y * width + x] === color;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const color = original[index]!;
      if (data[index * 4 + 3] === 0) continue;
      const top = !same(x, y - 2, color);
      const back = !same(x + backSide * 2, y, color);
      const factor = top && !back ? 1.14 : back && !top ? 0.8 : 1;
      if (factor === 1) continue;
      for (let channel = 0; channel < 3; channel += 1) data[index * 4 + channel] = Math.min(255, Math.round(data[index * 4 + channel]! * factor));
    }
  }
}

/**
 * 在眼睛的左上子像素点上白色高光，让角色有神。
 *
 * @param image - 原地修改的像素（已放大）。
 * @param eyes - 放大前眼睛的格子坐标。
 * @param offset - 放大前的绘制偏移（描边留出的 1 格）。
 * @returns 不返回值。
 */
export function eyeHighlights(image: ImageData, eyes: readonly (readonly [number, number])[], offset: number): void {
  for (const [x, y] of eyes) {
    const index = ((y + offset) * 2 * image.width + (x + offset) * 2) * 4;
    image.data.set([255, 255, 255, 255], index);
  }
}
