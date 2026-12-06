export type AssetKind = "image" | "audio" | "video";
export type AssetScope = "project" | "global" | "temp";

export interface AssetRecord {
  id: string;
  projectId?: string;
  scope: AssetScope;
  kind: AssetKind;
  relativePath: string;
  mimeType: string;
  byteLength: number;
  metadata: Record<string, unknown>;
  createdAt: string;
  url: string;
}

export interface AssetTarget {
  projectId?: string;
  assetScope?: AssetScope;
}
