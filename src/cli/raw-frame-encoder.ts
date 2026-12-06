import { spawn, spawnSync } from "node:child_process";

export interface RawFrameEncoderOptions {
  width: number;
  height: number;
  scale: number;
  fps: number;
  durationMs: number;
  audioPath: string | null;
  output: string;
  signal: AbortSignal;
  pixelFormat?: "rgba" | "bgra";
  ffmpegBin?: string;
}

export interface RawFrameEncoder {
  write(frame: Buffer): Promise<void>;
  finish(): Promise<void>;
  cancel(): void;
}

export function resolveFfmpegBin(): string {
  return process.env.FFMPEG_PATH || "ffmpeg";
}

export function resolveFfprobeBin(): string {
  return process.env.FFPROBE_PATH || "ffprobe";
}

export function probeAudioDurationMs(filePath: string): number {
  const res = spawnSync(
    resolveFfprobeBin(),
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", filePath],
    { windowsHide: true, encoding: "utf8" },
  );
  if (res.status !== 0) {
    throw new Error(`无法读取音频时长 (${filePath})：${res.stderr || `退出码 ${res.status}`}`);
  }
  const sec = Number.parseFloat((res.stdout || "").trim());
  if (!Number.isFinite(sec) || sec <= 0) {
    throw new Error(`音频时长无效 (${filePath})：${res.stdout}`);
  }
  return Math.max(400, Math.round(sec * 1_000));
}

/**
 * 启动 FFmpeg：从标准输入读取 RGBA 帧，整数倍最近邻放大，配音以静音补齐到画面时长。
 */
export function startRawFrameEncoder(options: RawFrameEncoderOptions): RawFrameEncoder {
  const seconds = (options.durationMs / 1_000).toFixed(3);
  const audio = options.audioPath
    ? ["-i", options.audioPath]
    : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"];
  const targetW = Math.round(options.width * options.scale);
  const targetH = Math.round(options.height * options.scale);
  const args = [
    "-hide_banner", "-loglevel", "error", "-y",
    "-f", "rawvideo", "-pix_fmt", options.pixelFormat ?? "rgba",
    "-s", `${options.width}x${options.height}`,
    "-framerate", String(options.fps), "-i", "pipe:0",
    ...audio,
    "-map", "0:v", "-map", "1:a",
    "-vf", `scale=${targetW}:${targetH}:flags=neighbor`,
    "-af", "apad", "-t", seconds,
    "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-tune", "animation", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-threads", "4",
    options.output,
  ];
  const child = spawn(options.ffmpegBin ?? resolveFfmpegBin(), args, {
    windowsHide: true,
    stdio: ["pipe", "ignore", "pipe"],
  });
  child.stdin.on("error", () => undefined);
  let stderr = "";
  child.stderr?.on("data", (chunk: Buffer) => {
    stderr = (stderr + chunk.toString("utf8")).slice(-4_000);
  });
  const abort = () => child.kill();
  options.signal.addEventListener("abort", abort, { once: true });
  if (options.signal.aborted) abort();

  const closed = new Promise<void>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => {
      options.signal.removeEventListener("abort", abort);
      if (options.signal.aborted) reject(new Error("程序化视频导出已取消。"));
      else if (code !== 0) reject(new Error(`FFmpeg 编码失败：${stderr || `退出码 ${code}`}`));
      else resolve();
    });
  });
  closed.catch(() => undefined);

  return {
    write: async (frame) => {
      options.signal.throwIfAborted();
      await new Promise<void>((resolve, reject) => {
        child.stdin.write(frame, (error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    },
    finish: async () => {
      child.stdin!.end();
      await closed;
    },
    cancel: () => {
      child.kill();
    },
  };
}
