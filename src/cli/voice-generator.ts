import { spawnSync } from "node:child_process";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { CyberDirectorPlan } from "@foundation/contracts";

export type VoiceProvider = "auto" | "edge" | "tencent" | "aliyun" | "openai-tts";

export interface GenerateVoicesOptions {
  outDir: string;
  provider?: VoiceProvider;
  voice?: string;
  model?: string;
  rate?: string;
  speed?: number;
  force?: boolean;
}

export interface GenerateVoicesResult {
  provider: Exclude<VoiceProvider, "auto">;
  generated: string[];
  skipped: string[];
}

export function resolveVoiceProvider(requested: VoiceProvider = "auto"): Exclude<VoiceProvider, "auto"> {
  if (requested !== "auto") return requested;
  if (process.env.TENCENT_SECRET_ID && process.env.TENCENT_SECRET_KEY) return "tencent";
  if (process.env.DASHSCOPE_API_KEY) return "aliyun";
  if (process.env.TTS_BASE_URL) return "openai-tts";
  return "edge";
}

// ============================================================================
// 1. 开源免 Key：Edge TTS（微软神经网络语音，开源社区最常用）
// ============================================================================
function synthEdgeTts(text: string, outPath: string, voice: string, rate?: string): void {
  const args = ["--voice", voice, "--text", text, "--write-media", outPath];
  if (rate) args.push(`--rate=${rate}`);

  let res = spawnSync("edge-tts", args, { windowsHide: true, encoding: "utf8" });
  if (res.error && (res.error as NodeJS.ErrnoException).code === "ENOENT") {
    res = spawnSync("python", ["-m", "edge_tts", ...args], { windowsHide: true, encoding: "utf8" });
  }
  if (res.status !== 0) {
    throw new Error(`Edge TTS 合成失败（请确认已安装 pip install edge-tts）：${res.stderr || res.error?.message || `退出码 ${res.status}`}`);
  }
}

// ============================================================================
// 2. 腾讯云 TTS（TC3-HMAC-SHA256 零依赖直连 TextToVoice）
// ============================================================================
function sha256Hex(payload: string): string {
  return createHash("sha256").update(payload, "utf8").digest("hex");
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

async function synthTencentTts(text: string, outPath: string, voiceType: number, speed = 0): Promise<void> {
  const secretId = process.env.TENCENT_SECRET_ID || "";
  const secretKey = process.env.TENCENT_SECRET_KEY || "";
  if (!secretId || !secretKey) {
    throw new Error("使用腾讯云配音需要设置环境变量 TENCENT_SECRET_ID 和 TENCENT_SECRET_KEY。");
  }

  const host = "tts.tencentcloudapi.com";
  const service = "tts";
  const action = "TextToVoice";
  const version = "2019-08-23";
  const region = process.env.TENCENT_REGION || "ap-guangzhou";
  const timestamp = Math.floor(Date.now() / 1000);
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);

  const payloadObj = {
    Text: text,
    SessionId: randomUUID(),
    VoiceType: voiceType,
    Codec: "wav",
    SampleRate: 16000,
    Speed: speed,
  };
  const payload = JSON.stringify(payloadObj);

  const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${host}\nx-tc-action:${action.toLowerCase()}\n`;
  const signedHeaders = "content-type;host;x-tc-action";
  const canonicalRequest = `POST\n/\n\n${canonicalHeaders}\n${signedHeaders}\n${sha256Hex(payload)}`;
  const credentialScope = `${date}/${service}/tc3_request`;
  const stringToSign = `TC3-HMAC-SHA256\n${timestamp}\n${credentialScope}\n${sha256Hex(canonicalRequest)}`;

  const secretDate = hmacSha256(`TC3${secretKey}`, date);
  const secretService = hmacSha256(secretDate, service);
  const secretSigning = hmacSha256(secretService, "tc3_request");
  const signature = createHmac("sha256", secretSigning).update(stringToSign, "utf8").digest("hex");

  const authorization = `TC3-HMAC-SHA256 Credential=${secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(`https://${host}/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      Host: host,
      "X-TC-Action": action,
      "X-TC-Version": version,
      "X-TC-Timestamp": String(timestamp),
      "X-TC-Region": region,
      Authorization: authorization,
    },
    body: payload,
  });

  const data = (await res.json()) as { Response?: { Audio?: string; Error?: { Code?: string; Message?: string } } };
  if (data.Response?.Error) {
    throw new Error(`腾讯云 TTS 错误 [${data.Response.Error.Code}]：${data.Response.Error.Message}`);
  }
  const b64 = data.Response?.Audio;
  if (!b64) throw new Error("腾讯云 TTS 未返回音频数据。");
  writeFileSync(outPath, Buffer.from(b64, "base64"));
}

// ============================================================================
// 3. 阿里云百炼 DashScope TTS（Qwen-TTS / CosyVoice）
// ============================================================================
async function synthAliyunTts(text: string, outPath: string, voice: string, model: string): Promise<void> {
  const apiKey = process.env.DASHSCOPE_API_KEY || "";
  if (!apiKey) {
    throw new Error("使用阿里云配音需要设置环境变量 DASHSCOPE_API_KEY。");
  }
  const endpoint =
    process.env.DASHSCOPE_TTS_URL ||
    "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation";

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      input: { text, voice },
    }),
  });
  if (!res.ok) {
    throw new Error(`阿里云 DashScope TTS 请求失败 (${res.status})：${(await res.text()).slice(0, 300)}`);
  }
  const json = (await res.json()) as { output?: { audio?: { url?: string; data?: string } }; message?: string };
  const audio = json.output?.audio;
  if (audio?.data) {
    writeFileSync(outPath, Buffer.from(audio.data, "base64"));
    return;
  }
  if (audio?.url) {
    const dl = await fetch(audio.url);
    if (!dl.ok) throw new Error(`下载阿里云音频失败 (${dl.status})`);
    writeFileSync(outPath, Buffer.from(await dl.arrayBuffer()));
    return;
  }
  throw new Error(`阿里云 DashScope TTS 未返回音频：${json.message || JSON.stringify(json).slice(0, 200)}`);
}

// ============================================================================
// 4. 通用 OpenAI 兼容 / 本地开源 TTS（Qwen-TTS / Fish-Speech / Kokoro / GPT-SoVITS）
// ============================================================================
async function synthOpenAiCompatTts(
  text: string,
  outPath: string,
  voice: string,
  model: string,
  speed = 1.0,
): Promise<void> {
  const baseUrl = (process.env.TTS_BASE_URL || process.env.OPENAI_BASE_URL || "http://127.0.0.1:8000/v1").replace(/\/+$/, "");
  const apiKey = process.env.TTS_API_KEY || process.env.OPENAI_API_KEY || "local";

  const res = await fetch(`${baseUrl}/audio/speech`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      input: text,
      voice,
      response_format: "wav",
      speed,
    }),
  });
  if (!res.ok) {
    throw new Error(`OpenAI 兼容 TTS 请求失败 (${res.status})：${(await res.text()).slice(0, 300)}`);
  }
  writeFileSync(outPath, Buffer.from(await res.arrayBuffer()));
}

/**
 * 为分镜方案中的每一句口播批量生成配音文件（按 01.mp3 / 01.wav 命名，直接兼容 render --voices）。
 */
export async function generateVoicesForPlan(
  plan: CyberDirectorPlan,
  options: GenerateVoicesOptions,
): Promise<GenerateVoicesResult> {
  const provider = resolveVoiceProvider(options.provider ?? "auto");
  mkdirSync(options.outDir, { recursive: true });

  const ext = provider === "edge" ? ".mp3" : ".wav";
  const generated: string[] = [];
  const skipped: string[] = [];

  for (let i = 0; i < plan.lines.length; i++) {
    const line = plan.lines[i]!;
    const idxStr = String(i + 1).padStart(2, "0");
    const file = path.join(options.outDir, `${idxStr}${ext}`);
    if (existsSync(file) && !options.force) {
      skipped.push(path.basename(file));
      continue;
    }

    console.log(`[${provider}] 配音第 ${i + 1}/${plan.lines.length} 句：${line.text.slice(0, 28)}...`);
    if (provider === "edge") {
      synthEdgeTts(line.text, file, options.voice || process.env.EDGE_TTS_VOICE || "zh-CN-YunxiNeural", options.rate);
    } else if (provider === "tencent") {
      const voiceType = Number.parseInt(options.voice || process.env.TENCENT_VOICE_TYPE || "101001", 10);
      await synthTencentTts(line.text, file, Number.isFinite(voiceType) ? voiceType : 101001, options.speed ?? 0);
    } else if (provider === "aliyun") {
      await synthAliyunTts(
        line.text,
        file,
        options.voice || process.env.DASHSCOPE_TTS_VOICE || "Cherry",
        options.model || process.env.DASHSCOPE_TTS_MODEL || "qwen-tts",
      );
    } else {
      await synthOpenAiCompatTts(
        line.text,
        file,
        options.voice || process.env.TTS_VOICE || "alloy",
        options.model || process.env.TTS_MODEL || "tts-1",
        options.speed ?? 1.0,
      );
    }
    generated.push(path.basename(file));
  }

  return { provider, generated, skipped };
}
