/** 程序化舞台页面挂在 window 上的全局对象名；主进程通过它逐帧取像素。 */
export const proceduralStageGlobal = "proceduralStage";

/**
 * 程序化舞台页面的约定接口。
 *
 * load 接收场景规格与按名称索引的图片 data URL，返回逻辑分辨率；
 * frame 按毫秒绘制一帧并返回 RGBA 像素，同一时间必须返回逐字节相同的结果。
 */
export interface ProceduralStageApi {
  load(scene: unknown, images: Record<string, string>): Promise<ProceduralStageSize>;
  frame(timeMs: number): Uint8Array;
}

/** 舞台逻辑分辨率。 */
export interface ProceduralStageSize {
  width: number;
  height: number;
}
