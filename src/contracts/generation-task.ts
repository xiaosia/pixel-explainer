export type GenerationTaskType =
  | "text.generate"
  | "image.generate"
  | "image.workflow"
  | "voice.synthesize"
  | "voice.dialogue"
  | "video.generate"
  | "video.enhance"
  | "video.compose"
  | "video.procedural"
  | "video.previs";

export type GenerationTaskStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "canceled"
  | "interrupted";

export interface GenerationTaskError {
  code: string;
  message: string;
}

export type GenerationTaskResult =
  | { kind: "text"; text: string }
  | { kind: "images"; assetIds: string[] }
  | { kind: "audio"; assetId: string }
  | { kind: "video"; assetId: string };

export interface GenerationTaskTarget {
  type: string;
  id: string;
  revision?: string;
}

export interface GenerationTask {
  id: string;
  type: GenerationTaskType;
  status: GenerationTaskStatus;
  title: string;
  modelId?: string;
  provider?: string;
  projectId?: string;
  batchId?: string;
  target?: GenerationTaskTarget;
  idempotencyKey: string;
  progress: number;
  inputSummary?: string;
  result?: GenerationTaskResult;
  error?: GenerationTaskError;
  retryCount: number;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  /** 授权失效时只允许展示脱敏状态和停止操作，不开放正文、结果或重试。 */
  contentRestricted?: boolean;
}

export type GenerationTaskEvent =
  | { type: "created"; task: GenerationTask }
  | { type: "updated"; task: GenerationTask; streamText?: string };
