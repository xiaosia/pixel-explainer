import { defaultPixelExplainerEffects, type CyberDecor, type CyberDirectorPlan, type CyberPlanAssets, type CyberPlanDecor, type CyberPlanLine,
  type CyberScene, type CyberTransition, type PixelExplainerTransitionRules } from "@foundation/contracts";
import { planPositions } from "./cyber-plan-cast.js";

/** 句间停顿的一半：场景切换点落在新镜头第一句开始前这么多毫秒。 */
const cutLeadMs = 90;

/**
 * 把连续同地点、同景别、同焦点的口播句合成场景；场景首尾相接覆盖全片，切换点落在新镜头第一句开始前。
 * 有专属插画的句子各自成为一个插画镜头（任意景别）；特写必须对准存在的道具，中景的焦点必须是存在的角色，否则降级。
 *
 * @param plan - 导演方案。
 * @param starts - 每句开始时间。
 * @param durationMs - 总时长。
 * @param assets - 已生成素材。
 * @param rules - 编剧没写转场时的默认规则；useDirector 为 false 时忽略编剧指定的转场。
 * @returns 场景列表。
 */
export function buildScenes(plan: CyberDirectorPlan, starts: number[], durationMs: number, assets: CyberPlanAssets,
  rules: PixelExplainerTransitionRules = defaultPixelExplainerEffects.transitions): CyberScene[] {
  const scenes: CyberScene[] = [];
  const props = new Set(plan.props.map((prop) => prop.id));
  const cast = new Set((plan.cast ?? []).map((item) => item.id));
  const framing = (line: CyberPlanLine, index: number) => {
    const shot = line.shot ?? "wide";
    const art = line.illustration ? assets.shots?.[String(index)] : undefined;
    if (art) return { shot, focus: line.focus && (props.has(line.focus) || cast.has(line.focus)) ? line.focus : null, art };
    if (shot === "close") return line.focus && props.has(line.focus) ? { shot, focus: line.focus } : { shot: "wide" as const, focus: null };
    return { shot, focus: shot === "medium" && line.focus && cast.has(line.focus) ? line.focus : null };
  };
  let last = "";
  plan.lines.forEach((line, index) => {
    const frame = framing(line, index);
    const key = `${line.location}|${frame.shot}|${frame.focus}|${"art" in frame ? frame.art : ""}`;
    if (scenes.length && key === last) return;
    last = key;
    const startMs = index === 0 ? 0 : starts[index]! - cutLeadMs;
    const previous = scenes.at(-1);
    if (previous) previous.endMs = startMs;
    const location = plan.locations.find((item) => item.id === line.location)!;
    const art = "art" in frame ? frame.art : undefined;
    scenes.push({ id: `${location.id}-${scenes.length + 1}`, startMs, endMs: durationMs, chapter: line.chapter,
      backgroundAssetId: art ?? assets.locations[location.id] ?? null, backgroundPrompt: art ? line.illustration ?? "" : location.prompt,
      ambience: art ? "none" : location.ambience, decor: art ? [] : placeDecor(location.decor ?? []),
      transition: scenes.length ? (rules.useDirector ? line.transition : null) ?? transitionInto(scenes, line.chapter, location.id, rules) : "cut",
      shot: frame.shot, focus: frame.focus, illustrated: Boolean(art), camera: [] });
  });
  return scenes;
}

/**
 * 默认转场：第一个场景硬切进入；换章、回到出现过的地点、新地点分别按默认规则（故障、硬切、叠化）。
 *
 * @param previous - 已生成的场景。
 * @param chapter - 新场景所属章节。
 * @param locationId - 新场景的地点。
 * @param rules - 默认转场规则。
 * @returns 转场。
 */
function transitionInto(previous: readonly CyberScene[], chapter: number, locationId: string, rules: PixelExplainerTransitionRules): CyberTransition {
  const last = previous.at(-1);
  if (!last) return "cut";
  if (last.chapter !== chapter) return rules.chapter;
  return previous.some((scene) => scene.id.replace(/-\d+$/u, "") === locationId) ? rules.returnLocation : rules.newLocation;
}

/** 陈设远近对应的地面高度与缩放、大小对应的基础高度。 */
const decorDepth: Record<string, { ground: number; scale: number }> = { far: { ground: 204, scale: 0.75 }, mid: { ground: 222, scale: 1 }, near: { ground: 240, scale: 1.2 } };
const decorHeights: Record<string, number> = { small: 36, medium: 60, large: 96 };

/**
 * 把地点陈设的站位、远近与大小换算成场景坐标。
 *
 * @param decor - 地点陈设。
 * @returns 场景陈设。
 */
function placeDecor(decor: readonly CyberPlanDecor[]): CyberDecor[] {
  return decor.map((item) => {
    const depth = decorDepth[item.distance] ?? decorDepth.far!;
    return { propId: item.propId, x: planPositions[item.position] ?? 90, ground: depth.ground,
      height: Math.round((decorHeights[item.size] ?? 60) * depth.scale) };
  });
}
