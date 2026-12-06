import type { PixelUiKit } from "@foundation/contracts";

/** 8×8 像素图标：a 主色、b 高光、c 描边，点为透明。 */
const bitmaps: Record<string, { rows: string[]; main: string; light: string }> = {
  coin: { main: "#ffc94d", light: "#fff4cf", rows: ["..cccc..", ".caaaac.", "caabbaac", "cabaaaac", "cabaaaac", "caaaaaac", ".caaaac.", "..cccc.."] },
  heart: { main: "#ff4d6d", light: "#ffc0cc", rows: [".cc..cc.", "cabccaac", "caaaaaac", "caaaaaac", ".caaaac.", "..caac..", "...cc...", "........"] },
  trophy: { main: "#ffc94d", light: "#fff4cf", rows: ["cccccccc", "caabaaac", "ccaaaacc", ".caaaac.", "..caac..", "..caac..", ".caaaac.", ".cccccc."] },
  star: { main: "#ffc94d", light: "#fff4cf", rows: ["...cc...", "..caac..", "cccaaccc", "caabaaac", ".caaaac.", ".caacaac", ".cc..cc.", "........"] },
  sword: { main: "#c8d4e8", light: "#ffffff", rows: ["......cc", ".....cbc", "....cbc.", "...cac..", "c.cac...", "cacc....", ".cac....", "cc.c...."] },
  lock: { main: "#8ea2c4", light: "#d8e4f8", rows: ["..cccc..", ".c....c.", ".c....c.", "cccccccc", "cabaaaac", "caaccaac", "caaccaac", "cccccccc"] },
  key: { main: "#ffc94d", light: "#fff4cf", rows: [".cccc...", "cabaac..", "ca..ac..", "caaaac..", ".cca....", "..ca....", "..caac..", "..cc.c.."] },
  shield: { main: "#3aa0d0", light: "#bfe8ff", rows: ["cccccccc", "caaaaaac", "cabaaaac", "caabaaac", ".caaaac.", ".caaaac.", "..caac..", "...cc..."] },
  question: { main: "#36d1d1", light: "#9ff6f2", rows: ["..cccc..", ".caaaac.", ".cc..ac.", "....cac.", "...cac..", "...ca...", "........", "...ca..."] },
  clock: { main: "#9ff6f2", light: "#ffffff", rows: ["..cccc..", ".caaaac.", "caabaaac", "cabcaaac", "caaacaac", "caaaaaac", ".caaaac.", "..cccc.."] },
  bag: { main: "#b9803a", light: "#e6b970", rows: ["..cccc..", "...cc...", ".caaaac.", "caaaaaac", "cabaaaac", "caaaaaac", "caaaaaac", ".cccccc."] },
};

/**
 * 解析图标名：先经界面库的图标对应表，找不到的名字用问号图标。
 *
 * @param kit - 界面库。
 * @param name - 导演写的图标名。
 * @returns 内置图标名。
 */
export function iconName(kit: PixelUiKit, name: string): string {
  const mapped = kit.icons[name] ?? name;
  return bitmaps[mapped] ? mapped : "question";
}

/**
 * 绘制 8×8 像素图标，按整数倍放大保持粗像素。
 *
 * @param context - 屏幕坐标上下文。
 * @param kit - 界面库，提供描边色。
 * @param name - 图标名。
 * @param x - 左边界。
 * @param y - 顶边界。
 * @param unit - 每个像素的边长，整数。
 * @returns 不返回值。
 */
export function drawUiIcon(context: CanvasRenderingContext2D, kit: PixelUiKit, name: string, x: number, y: number, unit = 2): void {
  const bitmap = bitmaps[iconName(kit, name)]!;
  const colors: Record<string, string> = { a: bitmap.main, b: bitmap.light, c: kit.palette.shadow };
  bitmap.rows.forEach((row, rowIndex) => {
    for (let column = 0; column < row.length; column += 1) {
      const color = colors[row[column]!];
      if (!color) continue;
      context.fillStyle = color;
      context.fillRect(x + column * unit, y + rowIndex * unit, unit, unit);
    }
  });
}
