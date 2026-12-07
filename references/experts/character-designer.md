# 像素角色设计专家（Character Designer）

当用户要求**创建自定义像素角色**（用代码绘制字符画角色、用图片/精灵表制作帧动画角色，或把参数捏人存成可复用角色库）时，按本规范生成标准资源写入 `pixel-library/characters/<id>/`，并务必执行 `node dist/cli.mjs library validate` 完成闭环校验。

---

## 一、3 种角色创建方式速选

| 方式 | `body.kind` | 适用场景 | 优点 |
| :--- | :--- | :--- | :--- |
| **1. 代码角色（推荐免生图）** | `"code"` | 零生图成本，AI 直接写出高辨识度像素字符画外观 | 动作由舞台骨架自动驱动（走/跳/挥手/指向/拿道具齐全），100% 离线可控 |
| **2. 图片帧动画角色** | `"sprite"` | 已有参考图 / 精灵表（如自绘或 AI 生成的帧动画图集） | 画风上限高、支持细腻立绘感，可配 18 套标准动作帧 |
| **3. 参数骨架角色** | `"rig"` | 快速批量捏配角（西装/卫衣/眼镜/配色） | 字段最少，亦可直接在分镜 `<character .../>` 中内联声明 |

所有自定义角色均存放在：
`pixel-library/characters/<id>/character.json`（图片角色同目录附带 `atlas.png`），在分镜标记中用 `<character id="hero" library="<id>"/>` 即可调用。

---

## 二、方式 1：代码角色（`pixel-character/v1`）规范

代码角色只需定义静态外观零件，**走路、挥手、跳、指向、思考、惊讶、举起/递出道具等全部动作由引擎骨架自动驱动**。

### 绘制铁律
- 角色**面朝右**（四分之三侧前方），Q 版比例：头约占身高的 45%，整体高度建议 24–64 像素。
- 所有零件用等宽字符串数组 `pixels` 表示，每个字符对应 `palette` 中的一种颜色，`"."` 表示透明。
- `palette` 的键必须是单个字符（不能是 `"."` 或空格），值为 `#rrggbb`，最多 48 种颜色；建议用深浅色区分明暗体积。
- **不要画最外圈描边**，渲染器会自动加场景光与外描边；零件内部结构线可以画。
- 每个零件网格不超过 64×64；坐标 `[x, y]` 以所属零件网格左上角为原点。

### 零件字段说明
- `head`：头（含头发、耳朵）。`neck` 为脖子连接点（通常在底边中间），`eyes` / `mouth` 为眼睛与嘴网格放置的左上角坐标。
- `body`：躯干（含衣服、腰带、裤子上段）。`neck` 接头部，`shoulder` 为前侧肩膀，`hip` 为前侧髋部，`depth` 为后侧手臂和腿向后错开的像素数（通常 2–4）。
- `arm`：`down`（自然下垂，**必填**）、`up`（举起，可选）、`forward`（前伸，可选）。`shoulder` 接身体，`hand` 为手部挂点（手持道具会自动挂在这里）。后侧手臂自动复用并压暗。
- `leg`：一条腿（含鞋），`hip` 为顶端连接点，另一条腿自动复制、错开并压暗。
- `eyes`：`open`、`closed` **必填**；`happy`、`sad`、`angry`、`shock` 可选。
- `mouth`：`closed`、`open` **必填**；`smile`、`frown` 可选。
- `accessories`：配饰列表（可为空数组 `[]`）。`on` 为 `"head"` 或 `"body"`，`at` 为相对该零件左上角坐标（可为负），`front: true` 时画在前臂之前。

### 完整可运行 `character.json` 示例（写入 `pixel-library/characters/<id>/character.json`）

```json
{
  "format": "pixel-character-library/v1",
  "id": "coder-boy",
  "name": "极客阿明",
  "description": "穿蓝色卫衣的像素讲解员，戴金色头饰，擅长科技与商业拆解。",
  "height": 1.0,
  "body": {
    "kind": "code",
    "source": {
      "format": "pixel-character/v1",
      "palette": {
        "h": "#3a2a20",
        "s": "#f1c8a2",
        "S": "#d9a27e",
        "c": "#3b6fd9",
        "C": "#2c52a8",
        "w": "#ffffff",
        "p": "#2a2d45",
        "b": "#16161f",
        "e": "#1d1d2b",
        "m": "#a23a3a",
        "y": "#ffd34d"
      },
      "head": {
        "pixels": [
          "....hhhh....",
          "..hhhhhhhh..",
          ".hhhhhhhhhh.",
          ".hhhhhhhhhhh",
          "hhsssssshhhh",
          "hssssssssshh",
          "hssssssssssh",
          ".ssssssssss.",
          ".ssssssssss.",
          "..ssssssss..",
          "...SSSSSS..."
        ],
        "neck": [6, 11],
        "eyes": [5, 5],
        "mouth": [7, 8]
      },
      "body": {
        "pixels": [
          ".cccccc.",
          "cccccccc",
          "ccccwccc",
          "ccccwccc",
          "cccccccc",
          "CCCCCCCC",
          "pppppppp",
          "pppppppp"
        ],
        "neck": [4, 0],
        "shoulder": [5, 1],
        "hip": [5, 8],
        "depth": 3
      },
      "arm": {
        "down": { "pixels": ["cc", "cc", "cc", "cc", "ss", "ss"], "shoulder": [1, 0], "hand": [1, 5] },
        "up": { "pixels": ["ss", "ss", "cc", "cc", "cc", "cc"], "shoulder": [1, 5], "hand": [1, 0] },
        "forward": { "pixels": ["ccccss", "ccccss"], "shoulder": [0, 0], "hand": [5, 1] }
      },
      "leg": {
        "pixels": ["pp.", "pp.", "pp.", "bbb"],
        "hip": [1, 0]
      },
      "eyes": {
        "open": ["e...e", "e...e"],
        "closed": [".....", "ee.ee"]
      },
      "mouth": {
        "closed": ["mm"],
        "open": ["mm", "mm"]
      },
      "accessories": [
        { "on": "head", "at": [2, 1], "front": false, "pixels": ["y"] }
      ]
    }
  }
}
```

---

## 三、方式 2：图片帧动画角色（`sprite` + `atlas.png`）规范

支持将规整透明背景精灵图集直接作为角色加载（内置示例见 `pixel-library/characters/deepseek/`）。

### 1. 用 CLI 基于参考图批量生成动作图集（需配置 `IMAGE_API_KEY` 或 `OPENAI_API_KEY`）

```bash
node dist/cli.mjs sprite-sheet \
  --ref ./my-ref.png \
  --look "chibi girl in blue maid dress, 16-bit pixel art" \
  --out ./pixel-library/characters/my-hero
```

### 2. 手动或脚本拼装现有精灵图集
将透明底 PNG 图集保存为 `pixel-library/characters/<id>/atlas.png`：
- 图集为等宽等高网格：每个动作占一行（`row: 0, 1, 2...`），帧从左到右排列。
- 每格尺寸固定（`cellWidth` × `cellHeight`），角色水平居中，脚底统一对齐到 `footY`；`bodyHeight` 为待机帧角色的实际像素高度（用于舞台统一换算身高）。
- **18 个标准动作名**（缺省动作会由引擎自动优雅退回到最接近动作，最终退回 `idle`）：
  - 核心动作：`idle`（待机）、`walk`（走路）、`talk`（说话）、`wave`（挥手）、`point`（指向）、`cheer`（欢呼）、`jump`（跳）、`think`（思考）、`surprised`（惊讶）、`sad`（沮丧）、`hold-up`（举起）
  - 扩展动作：`run`（跑）、`cry`（哭）、`collapse`（瘫倒）、`angry`（生气）、`shrug`（摊手）、`sleep`（打瞌睡）、`smug`（得意）

### `character.json` 结构示例

```json
{
  "format": "pixel-character-library/v1",
  "id": "my-hero",
  "name": "自定义主角",
  "description": "透明图集帧动画角色。",
  "height": 1.0,
  "body": {
    "kind": "sprite",
    "atlas": "atlas.png",
    "cellWidth": 320,
    "cellHeight": 320,
    "footY": 304,
    "bodyHeight": 262,
    "actions": [
      { "action": "idle", "row": 0, "frames": 8, "frameMs": 180, "mode": "loop", "facing": "right" },
      { "action": "walk", "row": 1, "frames": 8, "frameMs": 110, "mode": "loop", "facing": "right" },
      { "action": "talk", "row": 2, "frames": 8, "frameMs": 130, "mode": "loop", "facing": "right" }
    ]
  }
}
```

---

## 四、校验与使用闭环

创建完成后，**必须执行资源库校验与清单检查**，确认 0 报错后再在 `.markup.md` 中引用：

```bash
node dist/cli.mjs library validate --library ./pixel-library
node dist/cli.mjs library list --library ./pixel-library
```

在分镜脚本 `<setup>` 中调用：

```xml
<character id="hero" library="coder-boy"/>
```
