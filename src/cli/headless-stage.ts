import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { chromium, type Browser } from "playwright-core";
import { proceduralStageGlobal, type ProceduralStageSize } from "@foundation/contracts";
import { startRawFrameEncoder } from "./raw-frame-encoder.js";

export interface HeadlessRenderRequest {
  stageDir: string;
  scene: unknown;
  images: Record<string, string>;
  durationMs: number;
  fps: number;
  scale: number;
  audioPath: string | null;
  output: string;
  skipDeterminismCheck?: boolean;
  signal: AbortSignal;
  onProgress(progress: number, frame: number, totalFrames: number): void;
}

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

function startStaticStageServer(stageDir: string): Promise<{ server: http.Server; url: string }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || "/").split("?")[0]!;
      const rel = reqPath === "/" ? "pixel-stage.html" : reqPath.replace(/^\/+/, "");
      const filePath = path.resolve(stageDir, rel);
      if (!filePath.startsWith(path.resolve(stageDir)) || !existsSync(filePath)) {
        res.writeHead(404);
        res.end("Not Found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      res.end(readFileSync(filePath));
    });
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address() as AddressInfo;
      resolve({ server, url: `http://127.0.0.1:${addr.port}/pixel-stage.html` });
    });
  });
}

async function launchBrowser(): Promise<Browser> {
  const customExe = process.env.BROWSER_EXECUTABLE_PATH;
  const commonArgs = ["--disable-gpu-sandbox", "--use-gl=angle", "--disable-dev-shm-usage"];

  if (customExe && existsSync(customExe)) {
    return chromium.launch({ headless: true, executablePath: customExe, args: commonArgs });
  }

  for (const channel of ["msedge", "chrome"] as const) {
    try {
      return await chromium.launch({ headless: true, channel, args: commonArgs });
    } catch {
      // try next channel
    }
  }

  return chromium.launch({ headless: true, args: commonArgs });
}

export async function renderHeadlessVideo(request: HeadlessRenderRequest): Promise<ProceduralStageSize> {
  const { server, url } = await startStaticStageServer(request.stageDir);
  let browser: Browser | null = null;
  try {
    browser = await launchBrowser();
    const page = await browser.newPage({ viewport: { width: 1024, height: 640 } });

    page.on("pageerror", (err) => {
      console.error("[stage pageerror]", err.message);
    });

    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForFunction((g) => Boolean((window as unknown as Record<string, unknown>)[g]), proceduralStageGlobal, {
      timeout: 15_000,
    });

    const size = await page.evaluate(
      async ({ g, scene, images }) => {
        const api = (window as unknown as Record<string, { load(s: unknown, i: Record<string, string>): Promise<{ width: number; height: number }> }>)[g]!;
        return api.load(scene, images);
      },
      { g: proceduralStageGlobal, scene: request.scene, images: request.images },
    );

    // 注入高效的分块 base64 读帧辅助函数
    await page.evaluate((g) => {
      (window as unknown as Record<string, unknown>).__readFrameB64 = (timeMs: number): string => {
        const api = (window as unknown as Record<string, { frame(t: number): Uint8Array }>)[g]!;
        const bytes = api.frame(timeMs);
        const chunkSize = 0x8000;
        const parts: string[] = [];
        for (let i = 0; i < bytes.length; i += chunkSize) {
          parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
        }
        return btoa(parts.join(""));
      };
    }, proceduralStageGlobal);

    const expectedBytes = size.width * size.height * 4;
    const readFrame = async (timeMs: number): Promise<Buffer> => {
      const b64 = await page.evaluate((t) => (window as unknown as { __readFrameB64(ms: number): string }).__readFrameB64(t), Math.round(timeMs));
      const buf = Buffer.from(b64, "base64");
      if (buf.byteLength !== expectedBytes) {
        throw new Error(`帧像素大小不匹配：期望 ${expectedBytes}，实际 ${buf.byteLength}`);
      }
      return buf;
    };

    const totalFrames = Math.max(1, Math.round((request.durationMs * request.fps) / 1_000));

    if (!request.skipDeterminismCheck) {
      const sampleCount = 4;
      const samples = Array.from({ length: sampleCount }, (_, i) =>
        Math.floor((i * (totalFrames - 1)) / Math.max(1, sampleCount - 1)),
      );
      const first = new Map<number, string>();
      for (const f of samples) {
        const buf = await readFrame((f * 1_000) / request.fps);
        first.set(f, createHash("sha256").update(buf).digest("hex"));
      }
      for (const f of [...samples].reverse()) {
        const buf = await readFrame((f * 1_000) / request.fps);
        const h = createHash("sha256").update(buf).digest("hex");
        if (h !== first.get(f)) {
          throw new Error(`第 ${f} 帧两次渲染不一致，请排查非确定性逻辑。`);
        }
      }
    }

    const encoder = startRawFrameEncoder({
      width: size.width,
      height: size.height,
      scale: request.scale,
      fps: request.fps,
      durationMs: request.durationMs,
      audioPath: request.audioPath,
      output: request.output,
      signal: request.signal,
    });

    try {
      for (let index = 0; index < totalFrames; index += 1) {
        request.signal.throwIfAborted();
        const frameBuf = await readFrame((index * 1_000) / request.fps);
        await encoder.write(frameBuf);
        if (index % request.fps === 0 || index === totalFrames - 1) {
          request.onProgress((index + 1) / totalFrames, index + 1, totalFrames);
        }
      }
    } catch (error) {
      encoder.cancel();
      throw error;
    }

    await encoder.finish();
    return size;
  } finally {
    if (browser) await browser.close().catch(() => undefined);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}
