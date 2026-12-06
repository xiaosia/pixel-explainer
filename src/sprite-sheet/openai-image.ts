import { readFile } from "node:fs/promises";
import { basename } from "node:path";

/** 一次参考图生图请求的参数。 */
export interface ImageEditRequest {
  baseUrl: string;
  apiKey: string;
  model: string;
  prompt: string;
  /** 参考图本地路径：三视图在前，已确认的待机图在后。 */
  images: readonly string[];
  quality: string;
  /** 参考图保真度：high / low；off 表示不传该参数（部分中转站不认识）。 */
  fidelity: string;
}

/** 可重试的状态码：限流与服务端错误。 */
const retryable = new Set([408, 409, 429, 500, 502, 503, 504]);
const attempts = 3;

/**
 * 调用 OpenAI 兼容的 /images/edits：上传参考图，生成一张 1536×1024 透明背景 PNG；限流、服务端错误和网络错误最多重试 3 次。
 *
 * @param request - 接口地址、密钥、模型、提示词与参考图。
 * @returns PNG 字节。
 * @throws {Error} 参考图读取失败、接口返回不可重试的错误、重试用尽或响应里没有图片时抛出。
 */
export async function editImage(request: ImageEditRequest): Promise<Buffer> {
  const images = await Promise.all(request.images.map(async (path) => ({ name: basename(path), bytes: await readFile(path) })));
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(`${request.baseUrl.replace(/\/$/, "")}/images/edits`, {
        method: "POST", headers: { Authorization: `Bearer ${request.apiKey}` }, body: editForm(request, images),
        signal: AbortSignal.timeout(300_000),
      });
      if (response.ok) return await imageBytes(await response.json());
      const detail = (await response.text()).slice(0, 500);
      if (!retryable.has(response.status)) throw new FatalError(`图片接口返回 ${response.status}：${detail}`);
      lastError = new Error(`图片接口返回 ${response.status}：${detail}`);
    } catch (error) {
      if (error instanceof FatalError) throw error;
      lastError = error;
    }
    if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 5_000 * attempt));
  }
  throw lastError instanceof Error ? lastError : new Error("图片生成失败。");
}

/** 不可重试的错误（如密钥无效、参数不被接受）。 */
class FatalError extends Error {}

/** 组装 multipart 表单：多张参考图按 OpenAI 约定使用 image[] 字段。 */
function editForm(request: ImageEditRequest, images: readonly { name: string; bytes: Buffer }[]): FormData {
  const form = new FormData();
  form.append("model", request.model);
  form.append("prompt", request.prompt);
  form.append("size", "1536x1024");
  form.append("background", "transparent");
  form.append("output_format", "png");
  form.append("quality", request.quality);
  form.append("n", "1");
  if (request.fidelity !== "off") form.append("input_fidelity", request.fidelity);
  const field = images.length > 1 ? "image[]" : "image";
  for (const image of images) form.append(field, new Blob([new Uint8Array(image.bytes)], { type: mimeOf(image.name) }), image.name);
  return form;
}

/**
 * 从响应中取出图片：优先 b64_json，中转站只给 url 时再下载。
 *
 * @throws {Error} 响应里没有图片时抛出。
 */
async function imageBytes(body: { data?: { b64_json?: string; url?: string }[] }): Promise<Buffer> {
  const item = body.data?.[0];
  if (item?.b64_json) return Buffer.from(item.b64_json, "base64");
  if (item?.url) return Buffer.from(await (await fetch(item.url)).arrayBuffer());
  throw new Error(`接口响应里没有图片：${JSON.stringify(body).slice(0, 300)}`);
}

/** 按扩展名给参考图标注类型。 */
function mimeOf(name: string): string {
  const extension = name.toLowerCase().split(".").pop();
  return extension === "jpg" || extension === "jpeg" ? "image/jpeg" : extension === "webp" ? "image/webp" : "image/png";
}
