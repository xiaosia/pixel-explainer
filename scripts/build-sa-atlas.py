import argparse
import json
import os
from datetime import datetime, timezone
from PIL import Image

CELL_W = 320
CELL_H = 320
FOOT_Y = 304
TARGET_BODY_H = 262
ALPHA_THRESH = 24

# 18 个标准动作（全选纯透明背景 4x2 八连帧版本）
# (action, filename, frameMs, mode, preserve_airborne)
ACTIONS = [
    ("idle", "小鲸女仆待机动画-1.png", 180, "loop", False),
    ("walk", "小鲸女仆行走精灵图-4.png", 110, "loop", False),
    ("talk", "透明背景女仆精灵图-26.png", 130, "loop", False),
    ("wave", "小鲸女仆挥手精灵表-22.png", 120, "loop", False),
    ("point", "蓝鲸女仆的指向动作精灵表-23.png", 130, "loop", False),
    ("cheer", "小鲸女仆欢呼帧-8.png", 120, "loop", False),
    ("jump", "小鲸女仆跳跃动作精灵图-20.png", 95, "once", True),
    ("think", "小鲸女仆思考动作精灵表-10.png", 160, "loop", False),
    ("surprised", "小鲸女仆惊讶八连帧-7.png", 110, "once", False),
    ("sad", "难过的小鲸女仆八帧精灵表-11.png", 160, "loop", False),
    ("hold-up", "蓝鲸女仆托举帧-14.png", 130, "once", False),
    ("run", "小鲸女仆奔跑-25.png", 90, "loop", False),
    ("cry", "蓝鲸女仆哭泣动作组图-12.png", 140, "loop", False),
    ("collapse", "小鲸女仆瘫倒动画-16.png", 130, "once", False),
    ("angry", "生气的小鲸女仆动作帧-18.png", 130, "loop", False),
    ("shrug", "小鲸女仆耸肩动画-15.png", 130, "once", False),
    ("sleep", "小鲸女仆打瞌睡-17.png", 180, "loop", False),
    ("smug", "得意蓝鲸女仆像素动作表-19.png", 150, "loop", False),
]


def alpha_bbox(im: Image.Image, thresh: int = ALPHA_THRESH):
    a = im.getchannel("A")
    mask = a.point(lambda v: 255 if v >= thresh else 0)
    return mask.getbbox()


def slice_4x2(im: Image.Image) -> list[Image.Image]:
    cw = im.width // 4
    ch = im.height // 2
    frames = []
    for r in range(2):
        for c in range(4):
            frames.append(im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)))
    return frames


def main() -> None:
    parser = argparse.ArgumentParser(description="将 4x2 像素动作精灵表切图并打包为 pixel-explainer 标准图集角色。")
    parser.add_argument("--src", required=True, help="包含 18 个动作 PNG 的源目录")
    parser.add_argument("--out", default="./pixel-library/characters/deepseek", help="输出角色目录")
    parser.add_argument("--id", default="deepseek", help="角色 ID（英文小写/数字/连字符）")
    parser.add_argument("--name", default="大肥鱼", help="角色中文名称")
    args = parser.parse_args()
    SA_DIR = args.src
    OUT_DIR = args.out
    os.makedirs(OUT_DIR, exist_ok=True)

    # 先测量 idle 的标准身高，确定统一缩放比例
    idle_img = Image.open(os.path.join(SA_DIR, ACTIONS[0][1])).convert("RGBA")
    idle_frames = slice_4x2(idle_img)
    idle_heights = []
    for fr in idle_frames:
        bb = alpha_bbox(fr)
        if bb:
            idle_heights.append(bb[3] - bb[1])
    ref_h = sorted(idle_heights)[len(idle_heights) // 2]
    scale = TARGET_BODY_H / ref_h
    print(f"Reference idle height: {ref_h}px -> scale={scale:.4f} (target={TARGET_BODY_H}px)")

    num_rows = len(ACTIONS)
    num_cols = 8
    atlas = Image.new("RGBA", (num_cols * CELL_W, num_rows * CELL_H), (0, 0, 0, 0))
    actions_spec = []

    for row_idx, (action, fname, frame_ms, mode, preserve_airborne) in enumerate(ACTIONS):
        fpath = os.path.join(SA_DIR, fname)
        im = Image.open(fpath).convert("RGBA")
        frames = slice_4x2(im)

        # jump 动作保留相对第 1 帧脚底的腾空偏移
        base_bottom = None
        if preserve_airborne:
            bb0 = alpha_bbox(frames[0])
            base_bottom = bb0[3] if bb0 else frames[0].height

        for col_idx, fr in enumerate(frames):
            bb = alpha_bbox(fr)
            if not bb:
                continue
            cropped = fr.crop(bb)
            nw = max(1, round(cropped.width * scale))
            nh = max(1, round(cropped.height * scale))
            # 防止超宽或超高裁切
            if nw > CELL_W - 4 or nh > FOOT_Y - 2:
                fit = min((CELL_W - 4) / nw, (FOOT_Y - 2) / nh)
                nw = max(1, round(nw * fit))
                nh = max(1, round(nh * fit))
            resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

            lift_y = 0
            if preserve_airborne and base_bottom is not None:
                lift_y = max(0, round((base_bottom - bb[3]) * scale))

            paste_x = col_idx * CELL_W + (CELL_W - nw) // 2
            paste_y = row_idx * CELL_H + max(0, FOOT_Y - nh - lift_y)
            atlas.paste(resized, (paste_x, paste_y), resized)

        actions_spec.append({
            "action": action,
            "row": row_idx,
            "frames": 8,
            "frameMs": frame_ms,
            "mode": mode,
            "facing": "right",
        })
        print(f"  [row {row_idx:02d}] {action:10s} <- {fname}")

    atlas_path = os.path.join(OUT_DIR, "atlas.png")
    atlas.save(atlas_path, format="PNG", optimize=True)

    now = datetime.now(timezone.utc).isoformat()
    char_json = {
        "format": "pixel-character-library/v1",
        "id": args.id,
        "name": args.name,
        "description": "蓝发鲸鳍女仆像素角色（原生 18 标准讲解动作 × 8 帧 = 144 帧透明图集，统一四分之三侧身朝右）。",
        "height": 1.0,
        "body": {
            "kind": "sprite",
            "atlas": "atlas.png",
            "cellWidth": CELL_W,
            "cellHeight": CELL_H,
            "footY": FOOT_Y,
            "bodyHeight": TARGET_BODY_H,
            "actions": actions_spec,
        },
        "createdAt": now,
        "updatedAt": now,
    }
    with open(os.path.join(OUT_DIR, "character.json"), "w", encoding="utf-8") as f:
        json.dump(char_json, f, ensure_ascii=False, indent=2)

    size_mb = os.path.getsize(atlas_path) / (1024 * 1024)
    print(f"\nDone! Saved {atlas_path} ({atlas.width}x{atlas.height}, {size_mb:.2f} MB)")


if __name__ == "__main__":
    main()
