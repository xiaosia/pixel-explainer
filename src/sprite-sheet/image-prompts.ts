/** 生图提示词：统一画风、排版与背景，组装某个动作的完整提示词（逐帧动作见 image-action-frames）。 */
export { imageActionPrompts } from "./image-action-frames";

/** 生图角色的风格块：所有角色固定使用。写死低分辨率网格、朝向与比例；朝向按画面右侧说明，避免模型理解成角色自己的右边。 */
const imageStyle = "Pixel art game sprite. True low-resolution pixel art: the character is drawn on a 32x48 pixel grid "
  + "and scaled up with nearest-neighbor, so every pixel is a crisp square block of the same size. "
  + "No anti-aliasing, no blur, no gradients, no glow, no noise, no soft edges. At most 16 colors, simple two-tone shading, "
  + "1-pixel dark outline around the whole silhouette. Chibi proportions, 2.5 heads tall. "
  + "Every frame in three-quarter view, the character's face and body turned toward the RIGHT EDGE OF THE IMAGE (the viewer's right), "
  + "so the nose points to the right side of the picture and the back hair and any tail trail toward the left side";

/** 背景与禁止项：放在提示词最后，生图模型对结尾的约束更敏感。透明背景不需要程序抠图，也不限制角色配色。 */
const imageBackground = "Background: fully transparent PNG with a real alpha channel; do not draw a checkerboard or any background pattern. "
  + "No floor, no shadow, no text or symbols except those a frame explicitly asks for, no labels, no frame numbers, no borders, no grid lines";

/** 动作的起始姿势：每个动作都从这里出发、循环动作回到这里，保证动作之间衔接一致。 */
const basePose = "base pose: standing straight, both arms relaxed down at the sides, feet slightly apart, eyes open, small closed-mouth smile";

/**
 * 组装某个动作的生图提示词：风格块 + 角色块 + 排版块 + 逐帧动作 + 背景块。
 * 排版固定为 3:2 图片、4 列 × 2 行等大格子，与上传时的“动作网格”切图方式一致；帧数少于 8 时多出的格子留空。
 *
 * @param character - 角色外形描述（发型、发色、服装、配饰、标志物）。
 * @param action - 动作的逐帧描述。
 * @returns 提示词。
 */
export function imageCharacterPrompt(character: string, action: { frames: readonly string[] }): string {
  const count = action.frames.length;
  const empty = 8 - count;
  const cell = (index: number) => `${index < 4 ? "top" : "bottom"} row, cell ${index % 4 + 1}`;
  return `${imageStyle}. Character: ${character.trim() || "（在这里写角色外形）"}. `
    + "Reference images: a character turnaround sheet (front, side and back views) is only the character design — copy the face, hairstyle, "
    + "hair colors, outfit, colors and accessories exactly, but do not copy its layout, views, labels or background. "
    + "If an approved pixel sprite of this character is also attached, match its pixel size, proportions and palette exactly. "
    + "Landscape 3:2 image (1536x1024) divided into an invisible grid of 4 columns and 2 rows of equal cells (each cell 384x512). "
    + `Exactly ${count} animation frames of the same character, one per cell, in this order (${basePose}):\n`
    + action.frames.map((frame, index) => `Frame ${index + 1} (${cell(index)}): ${frame}.`).join("\n")
    + (empty ? `\nThe last ${empty} cell${empty > 1 ? "s" : ""} of the bottom row stay completely empty.` : "")
    + "\nOne small character per cell, centered horizontally, about 70% of the cell height tall, with clear empty space above the head and below the feet; "
    + "feet at the same height in every cell, the character never moves up or down inside its cell. Nothing touches or crosses the cell edges. "
    + "Same size, same outfit and same colors in every frame; only change what each frame describes. "
    + `${imageBackground}.`;
}
