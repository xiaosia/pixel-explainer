---
name: pixel-explainer
description: 独立像素风格知识讲解视频引擎与无头渲染 CLI。当用户要求把口播文案、知识点、技术拆解、教程或故事做成像素风格讲解动画视频（含像素舞台、代码/AI 生成场景与透明道具、自定义角色库与动作图集、腾讯云/阿里云/Edge TTS 自动配音、8套游戏 UI 皮肤、ZzFX 音效合成与 1080p MP4 导出）时使用。
---

# Pixel Explainer（独立像素讲解视频 Skill）

本 Skill 封装了一套完全独立的像素风讲解视频引擎（无需桌面客户端或 Electron），支持将类 HTML 的 **分镜标记（Script Markup）** 一条龙完成：**校验 → 自动生成场景/道具素材（默认纯代码生成，可选调生图模型） → 自动生成逐句配音（腾讯云 / 阿里云 / 开源 Edge TTS / OpenAI 兼容本地 TTS） → 无头 Edge/Chrome 逐帧渲染 → FFmpeg 混音导出 1080p MP4**。

## 前置环境

- Node.js 20+
- FFmpeg 与 `ffprobe`（用于读取配音时长、混音与编码 MP4；可通过 `FFMPEG_PATH` / `FFPROBE_PATH` 指定）
- 本机已安装 Microsoft Edge 或 Google Chrome（或通过 `BROWSER_EXECUTABLE_PATH` 指定）
- 开源免费配音推荐安装 `pip install edge-tts`（或配置腾讯云/阿里云/本地 TTS 环境变量）
- 首次使用在技能目录构建一次：

```bash
pnpm install
pnpm run build
```

## 内置 5 位像素讲解提示词专家（原项目完整抽离）

执行创作前，按当前任务读取对应专家提示词，直接以专家标准产出方案：
- **总导演/编剧专家**：[references/experts/director.md](references/experts/director.md) — **写任何分镜标记前必读**（开场钩子、双人/多角色走位互动、道具上手、场景实物隐喻 `metaphor` + `slots`、人群 `<crowd>`、光效切换与节奏铁律）
- **像素角色设计专家**：[references/experts/character-designer.md](references/experts/character-designer.md) — 创建自定义**代码角色（`pixel-character/v1`）**或**图片帧动画角色（`atlas.png` / `sprite-sheet`）**写入 `pixel-library/characters/` 时必读
- **像素特效设计专家**：[references/experts/effect-designer.md](references/experts/effect-designer.md) — 设计 `<fx><effect>...</effect></fx>` 全屏高潮特效或自定义 `pixel-library/effects/` 时必读
- **光效设计专家**：[references/experts/atmosphere-designer.md](references/experts/atmosphere-designer.md) — 定制 `pixel-library/atmospheres/` 新场景氛围光效时必读
- **界面皮肤设计专家**：[references/experts/ui-kit-designer.md](references/experts/ui-kit-designer.md) — 定制 `pixel-library/ui-kits/` 新游戏界面风格时必读

## 标准一条龙出片工作流（AI Agent 必读）

### 第 1 步：获取当前引擎完整分镜标记语法与资源库清单
编写分镜标记前，先运行 `guide` 命令获取最新语法、合法标签、内置 11 种光效、8 套 UI 界面皮肤以及本地资源库中已有的角色/特效编号：

```bash
node dist/cli.mjs guide [--library ./pixel-library]
```

### 第 2 步：按总导演专家规范编写分镜标记（`.markup.md`）并校验
编写分镜前务必先读 [总导演专家](references/experts/director.md) 和 [分层画面规范](references/director-rules.md)（严格采用“背景 + 陈设 + 有状态/承载道具 + 角色走位互动 + 游戏 UI 组件 + 场景隐喻”的分层舞台结构，优先用 `<prop kind="carrier">` 槽位、内置动态组件 `versus` 格斗血条 / `scale` 天平 / `<metaphor>` 石台·轨道·金币山·仓鼠轮，避免正片用 `glitch` 花屏）。在 `<setup>` 中声明至少 2 个角色、3+ 个场景地点 `<location>`（含陈设 `<decor>`）和核心母题道具 `<prop>`（含多状态 `<state>`），写完后务必先校验：

```bash
node dist/cli.mjs validate my-video.markup.md [--library ./pixel-library]
```

### 第 2.5 步（按需）：现场动态生成专属角色 / 特效 / 光效 / UI 皮肤并校验闭环
当本期视频需要**自定义专属角色**或**高潮时刻 / 特殊动态隐喻**（如自定义代码角色、图片帧动画角色、格斗血条、动态拔河、K 线劈屏、粒子轨迹、专属氛围光效、新游戏界面皮肤）超出现有内置预设时：
1. 读取对应专家规范：[角色设计专家](references/experts/character-designer.md) / [特效设计专家](references/experts/effect-designer.md) / [光效设计专家](references/experts/atmosphere-designer.md) / [界面皮肤设计专家](references/experts/ui-kit-designer.md)；
2. 直接生成标准资源文件写入 `pixel-library/`：
   - 自定义角色（支持 `pixel-character/v1` 代码字符画角色，或 `sprite` 图片帧动画图集 `atlas.png`）：`pixel-library/characters/<id>/character.json`
   - 动态特效（支持 `layers` 图层 + `script` 逐帧 Canvas2D 脚本）：`pixel-library/effects/<id>/effect.json`
   - 定制光效（支持 15 种图层及 `textures/` 贴图）：`pixel-library/atmospheres/<id>/atmosphere.json`
   - 定制游戏 UI 皮肤：`pixel-library/ui-kits/<id>/kit.json`
3. 在 `.markup.md` 中通过 `<character id="..." library="<id>"/>`、`<fx use="<id>"/>`、卡片 `use="<id>"`、`<location ambience="<id>">` 或 `--ui-kit <id>` 引用；
4. **必须运行资源库严格校验**（含 `effect.json` 的 `script` 语法预检），有错即修直至 0 报错：

```bash
node dist/cli.mjs library validate [--library ./pixel-library]
```

### 第 3 步：生成场景背景与透明道具（默认纯代码生成）
- **默认纯代码生成（`--mode code`，零费用、离线可用）**：自动根据 `<location>` 和 `<prop>` 的 `prompt` / `ambience` 程序化绘制 16-bit 像素场景背景与透明底像素道具。
- **配置了生图模型时**：传入 `--mode auto`（检测到 `IMAGE_API_KEY` 或 `OPENAI_API_KEY` 自动调模型，失败优雅降级为代码生成）或 `--mode api`（强制调用 OpenAI 兼容 `/images/generations` 接口，支持 `IMAGE_BASE_URL` / `IMAGE_MODEL`）。

```bash
node dist/cli.mjs generate-assets my-video.markup.md -o output/assets/images --mode code
```

### 第 4 步：生成逐句配音（多引擎支持）
支持 4 种配音后端，默认 `--provider auto` 按 `腾讯云 → 阿里云 → OpenAI 兼容本地 TTS → 开源 Edge TTS` 自动选择：

| Provider | 环境变量 | 常用音色示例 |
| :--- | :--- | :--- |
| `edge`（开源免 Key 首选） | 无需 Key（需 `edge-tts`） | `zh-CN-YunxiNeural`（男）、`zh-CN-XiaoxiaoNeural`（女） |
| `tencent`（腾讯云 TTS） | `TENCENT_SECRET_ID` + `TENCENT_SECRET_KEY` | `101001`、`101009`、`501000` |
| `aliyun`（阿里云百炼 DashScope） | `DASHSCOPE_API_KEY` | `Cherry`、`Ethan`（`--model qwen-tts`） |
| `openai-tts`（兼容本地开源 TTS） | `TTS_BASE_URL`（如本地 Qwen-TTS / Fish-Speech / Kokoro / GPT-SoVITS） | `alloy` 或本地模型音色名 |

```bash
node dist/cli.mjs generate-voices my-video.markup.md -o output/assets/voices --provider auto
```

### 第 5 步：渲染导出 1080p MP4（也支持一键自动补齐素材和配音）

```bash
# 一键全自动：缺素材用代码补齐 + 自动配音 + 混音 + 导出 MP4
node dist/cli.mjs render my-video.markup.md -o output/my-video.mp4 \
  --auto-assets --auto-voices \
  --ui-kit neon-cyber \
  --signature "专注的香蕉"
```

## 本地资源库与自定义角色

支持标准 `pixel-library/` 本地资源库目录结构，可自由扩展自定义角色/特效/音效/光效/界面库：

```bash
# 初始化或查看本地资源库（characters / effects / sounds / atmospheres / ui-kits）
node dist/cli.mjs library init --library ./pixel-library
node dist/cli.mjs library list --library ./pixel-library

# 用参考图批量生成自定义像素角色动作图集（需 IMAGE_API_KEY 或 OPENAI_API_KEY）
node dist/cli.mjs sprite-sheet --ref ./ref.png --look "young man in blue hoodie" --out ./sprites
```

## 常用参数速查

- `--ui-kit <id>`：切换 8 套内置游戏界面皮肤（`neon-cyber`、`paper-note`、`comic-panel`、`retro-desktop`、`retro-rpg`、`candy-pop`、`terminal-hud`、`mecha-tactical`）
- `--no-opening`：去掉默认片头
- `--fps 30` / `--scale 2`：控制帧率与分辨率缩放（赛博基准 960×540，`--scale 2` 输出 1920×1080）
- `--skip-check`：跳过渲染前确定性帧自检以加快导出
