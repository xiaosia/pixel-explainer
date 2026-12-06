import type { ExplainerEpisode } from "@foundation/contracts";

/**
 * 列出规格引用的全部图片资产：场景背景、道具与陈设图片，以及角色库图片角色的图集。预览与导出共用。
 *
 * @param episode - 已校验的规格。
 * @returns 去重后的资产 ID。
 */
export function episodeImageAssetIds(episode: ExplainerEpisode): string[] {
  const ids = episode.version === 2
    ? [...episode.scenes.map((scene) => scene.backgroundAssetId), ...episode.props.flatMap((prop) => [prop.assetId, ...(prop.states ?? []).map((state) => state.assetId)]),
      ...episode.cast.map((character) => character.figure?.body.kind === "sprite" ? character.figure.body.atlasAssetId : null)]
    : [episode.background.assetId];
  return [...new Set(ids.filter((id): id is string => Boolean(id)))];
}
