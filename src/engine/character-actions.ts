import type { LibraryAction, LibraryCharacterBody } from "@foundation/contracts";

/** 每个动作缺失时依次尝试的替代动作；最终都会退回待机。 */
const fallbacks: Record<LibraryAction, readonly LibraryAction[]> = {
  idle: [],
  walk: ["run"],
  run: ["walk"],
  talk: ["idle"],
  wave: ["point", "cheer"],
  point: ["wave", "hold-up"],
  cheer: ["jump", "wave"],
  jump: ["cheer"],
  think: ["smug", "idle"],
  surprised: ["jump", "think"],
  sad: ["cry", "collapse"],
  cry: ["sad", "collapse"],
  collapse: ["cry", "sad"],
  angry: ["sad", "smug"],
  shrug: ["think", "wave"],
  sleep: ["sad", "idle"],
  smug: ["think", "cheer"],
  "hold-up": ["cheer", "point", "wave"],
};

/**
 * 在角色已有的动作中找出最接近想要动作的一个。
 *
 * @param available - 角色已有的动作。
 * @param wanted - 想要的动作。
 * @returns 可用的动作；连待机都没有时返回想要的动作本身。
 */
export function resolveLibraryAction(available: ReadonlySet<LibraryAction>, wanted: LibraryAction): LibraryAction {
  if (available.has(wanted)) return wanted;
  const queue = [...fallbacks[wanted]];
  const seen = new Set<LibraryAction>([wanted]);
  while (queue.length) {
    const next = queue.shift()!;
    if (seen.has(next)) continue;
    seen.add(next);
    if (available.has(next)) return next;
    queue.push(...fallbacks[next]);
  }
  return available.has("idle") ? "idle" : wanted;
}

/**
 * 角色真正拥有的动作。代码与骨架角色由骨架驱动，全部动作都有；图片角色只有图集中的动作行。
 *
 * @param body - 外观数据。
 * @returns 动作集合。
 */
export function libraryActionsOf(body: LibraryCharacterBody): Set<LibraryAction> {
  if (body.kind !== "sprite") return new Set(["idle", "walk", "run", "talk", "wave", "point", "cheer", "jump", "think", "surprised", "sad",
    "angry", "shrug", "hold-up"]);
  return new Set(body.actions.map((action) => action.action));
}

/**
 * 角色能否把道具拿在手上：代码与骨架角色有手部连接点，图片角色没有，道具会浮在身旁。
 *
 * @param body - 外观数据。
 * @returns 能拿道具时返回 true。
 */
export function libraryHasHands(body: LibraryCharacterBody): boolean {
  return body.kind !== "sprite";
}
