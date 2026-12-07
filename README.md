# Pixel Explainer CLI & Agent Skill

**独立 16-bit 像素风知识讲解视频引擎、无头渲染 CLI 与 AI Agent Skill。**

无需桌面客户端或 Electron，直接通过类 HTML 的 **分镜标记（Script Markup）** 一条龙完成：
**语法校验 → 场景与透明道具生成（默认纯代码零成本，可选 AI 生图） → 自动配音（腾讯云 / 阿里云 / 开源 Edge TTS / 本地 TTS） → 本机无头 Edge/Chrome 逐帧渲染 Canvas → FFmpeg 混音导出 1080p MP4。**

---

## 核心特性

- **零重型依赖，开箱即用**：纯 Canvas2D 逐帧确定性渲染 + FFmpeg 编码，自动调用本机 Microsoft Edge / Google Chrome，无需下载额外浏览器或安装桌面软件。
- **丰富的游戏化舞台演出**：
  - **8 套内置游戏 UI 皮肤**：`neon-cyber`（霓虹赛博）、`paper-note`（手账纸片）、`comic-panel`（美漫分镜）、`retro-desktop`（复古桌面）、`retro-rpg`（复古 RPG）、`candy-pop`（糖果软萌）、`terminal-hud`（终端 HUD）、`mecha-tactical`（机甲战术）。
  - **11 种氛围光效**：雨夜、数据粒子、霓虹雨夜、暖光书房、金库金光、冷色紧张、黄昏尘光、数字雨、雪夜、萤火夜、复古屏幕。
  - **9 套内置 ZzFX 角色交互音效** + 场景实物隐喻（石台对决、金币山、涨跌双轨、仓鼠轮、工资条）+ 人群剪影 + 自动推拉镜头 + 全屏自定义 `<effect>` 特效。
- **自带原生 18 动作角色示例**：内置 `deepseek`（大肥鱼，蓝鲸女仆 18 标准讲解动作 × 8 帧 = 144 帧透明图集），同时支持任意代码骨架角色与自定义图集扩展。
- **代码 / AI 双模式素材生成**：`generate-assets` 默认 `--mode code` 纯代码生成 16-bit 像素场景与透明道具 PNG（离线、零费用）；配置 `IMAGE_API_KEY` / `OPENAI_API_KEY` 后可切 `--mode auto` 或 `--mode api` 调用生图模型。
- **多引擎自动配音**：`generate-voices` 内置支持 **Edge TTS（开源免 Key）**、**腾讯云 TTS（零 SDK 依赖 TC3 签名）**、**阿里云百炼 DashScope TTS**、以及 **OpenAI 兼容本地开源 TTS**（Qwen-TTS / Fish-Speech / CosyVoice / Kokoro / GPT-SoVITS）。
- **原生 AI Agent Skill**：内置 [SKILL.md](./SKILL.md) 与 **5 位完整提示词专家**（[总导演](./references/experts/director.md)、[角色设计师](./references/experts/character-designer.md)、[特效设计师](./references/experts/effect-designer.md)、[光效设计师](./references/experts/atmosphere-designer.md)、[UI 皮肤设计师](./references/experts/ui-kit-designer.md)），可直接放入 Antigravity / Claude Code / Codex 的 Skills 目录让 AI 自动创建自定义代码/图片帧动画角色、写脚本并出片。

---

## 环境要求

- **Node.js** 20+ & **pnpm**（或 npm）
- **FFmpeg** & **ffprobe**（加入系统 `PATH`，或通过 `FFMPEG_PATH` / `FFPROBE_PATH` 指定）
- **Microsoft Edge** 或 **Google Chrome**（或通过 `BROWSER_EXECUTABLE_PATH` 指定）
- *(可选)* 免费开源配音推荐安装：`pip install edge-tts`

---

## 快速上手

### 1. 安装与构建

```bash
pnpm install
pnpm run build
```

### 2. 一键渲染示例视频（零 API Key）

```bash
# 导出内置赛博示例样片（验证渲染与 FFmpeg 环境）
node dist/cli.mjs sample -o output/sample.mp4

# 一条龙渲染《金钱心理学》大肥鱼主演示例（自动纯代码生成素材 + Edge TTS 配音 + 混音导出 1080p MP4）
node dist/cli.mjs render examples/psychology-of-money-v2.markup.md \
  -o output/psychology-of-money.mp4 \
  --auto-assets --auto-voices \
  --ui-kit neon-cyber \
  --signature "你的频道名"
```

---

## CLI 命令速查

```bash
# 查看完整分镜标记语法与当前可用资源库清单
node dist/cli.mjs guide

# 校验分镜标记或规格 JSON（报错精确到行号）
node dist/cli.mjs validate examples/demo.markup.md

# 初始化或查看本地资源库（characters / effects / sounds / atmospheres / ui-kits）
node dist/cli.mjs library init
node dist/cli.mjs library list

# 生成场景背景与透明道具（默认 --mode code 纯代码；--mode auto 有 Key 调模型否则代码）
node dist/cli.mjs generate-assets examples/demo.markup.md -o output/assets/images --mode code

# 批量生成逐句配音（--provider auto|edge|tencent|aliyun|openai-tts）
node dist/cli.mjs generate-voices examples/demo.markup.md -o output/assets/voices --provider edge --voice zh-CN-XiaoxiaoNeural --rate +15%

# 仅编译分镜标记为可微调的 Episode JSON
node dist/cli.mjs compile examples/demo.markup.md -o output/demo.episode.json

# 渲染导出 1080p MP4
node dist/cli.mjs render examples/demo.markup.md -o output/demo.mp4 \
  --images output/assets/images \
  --voices output/assets/voices \
  --ui-kit neon-cyber --fps 30 --scale 2

# 基于参考图批量生成自定义像素角色动作图集（需 IMAGE_API_KEY 或 OPENAI_API_KEY）
node dist/cli.mjs sprite-sheet --ref ./ref.png --look "chibi girl in blue maid dress" --out ./sprites
```

---

## 配音与生图环境变量

| 能力 | 环境变量 | 说明 |
| :--- | :--- | :--- |
| 开源 Edge TTS（默认） | 无需 Key | 需本机安装 `edge-tts`，可选 `EDGE_TTS_VOICE` |
| 腾讯云 TTS | `TENCENT_SECRET_ID`, `TENCENT_SECRET_KEY` | 可选 `TENCENT_REGION`、`TENCENT_VOICE_TYPE`（默认 `101001`） |
| 阿里云百炼 TTS | `DASHSCOPE_API_KEY` | 可选 `DASHSCOPE_TTS_MODEL`（默认 `qwen-tts`）、`DASHSCOPE_TTS_VOICE`（默认 `Cherry`） |
| 本地/兼容 OpenAI TTS | `TTS_BASE_URL`, `TTS_API_KEY` | 兼容 `/v1/audio/speech`（Qwen-TTS / Fish-Speech / CosyVoice / Kokoro 等） |
| AI 生图（可选） | `IMAGE_API_KEY` 或 `OPENAI_API_KEY` | 可选 `IMAGE_BASE_URL`、`IMAGE_MODEL`（默认 `gpt-image-1`） |

---

## 作为 AI Agent Skill 使用

将本仓库复制到你的 Agent Skills 目录（如 `~/.agents/skills/pixel-explainer` 或工作区 `.agents/skills/pixel-explainer`），完成一次 `pnpm install && pnpm run build` 后，直接对 AI 说：

> “用 pixel-explainer skill 把《xxx》写成一期像素讲解视频，主角用大肥鱼，并帮我渲染导出 MP4。”

Agent 会自动读取 [SKILL.md](./SKILL.md) 和 [总导演专家提示词](./references/experts/director.md)，完成写分镜、校验、出素材、配音和渲染全流程。

---

## 目录结构

```text
pixel-explainer/
├── SKILL.md                    # Agent Skill 入口说明
├── references/
│   ├── markup-guide.md         # 完整分镜标记语法字典
│   ├── director-rules.md       # 分层画面与防站桩导演规范
│   └── experts/                # 4 位原版提示词专家（导演/特效/光效/UI皮肤）
├── pixel-library/
│   └── characters/deepseek/    # 内置大肥鱼原生 18 动作 144 帧透明图集
├── examples/                   # 开箱即用的分镜标记示例
├── public/fonts/               # 内置开源字体（Geist / Geist Mono / Noto Sans SC）
├── scripts/                    # 构建脚本与角色图集打包工具
└── src/
    ├── contracts/              # 像素讲解类型与契约
    ├── engine/                 # 分镜解析、时间轴编译与 ZzFX 音效引擎
    ├── stage/                  # 零框架依赖 Canvas2D 像素舞台渲染器
    ├── sprite-sheet/           # 像素角色动作图集批量生成工具
    └── cli/                    # 无头渲染 CLI、双模式素材生成与多引擎配音
```

## License

[MIT](./LICENSE)
