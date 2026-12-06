import argparse
import json
import os
from datetime import datetime, timezone
from PIL import Image

VOXEL_ROOT = ""
TARGET_ROOT = "./pixel-library/characters"

CELL = 320
MAX_FRAMES_PER_ACTION = 6

# pixel-explainer 标准动作 <- 散帧动作文件夹名
ACTION_MAP = [
    ("idle", "idle", 200, "loop"),
    ("walk", "walk_side", 150, "loop"),
    ("run", "run_side", 120, "loop"),
    ("talk", "hold_look", 180, "loop"),
    ("wave", "wave_bye", 160, "loop"),
    ("point", "reach_out", 170, "loop"),
    ("cheer", "laugh", 160, "loop"),
    ("think", "look_up", 200, "loop"),
    ("sad", "hug_knees", 220, "loop"),
    ("cry", "cry", 180, "loop"),
    ("sleep", "sleep", 240, "loop"),
    ("hold-up", "pick_up", 170, "loop"),
    ("shrug", "bow", 180, "loop"),
    ("smug", "sit_idle", 220, "loop"),
]

CN_NAMES = {
    "claude": "克劳德",
    "deepseek": "大肥鱼",
    "gemini": "Gemini",
    "gpt": "GPT",
    "kimi": "Kimi",
    "qwen": "千问",
    "zai": "Zai",
}


def sample_indices(n: int, k: int) -> list[int]:
    if n <= k:
        return list(range(n))
    return [round(i * (n - 1) / (k - 1)) for i in range(k)]


def load_bad_frames() -> dict:
    p = os.path.join(VOXEL_ROOT, "bad_frames.json")
    if os.path.exists(p):
        return json.load(open(p, encoding="utf-8"))
    return {}


def load_mv_scales() -> dict:
    p = os.path.join(VOXEL_ROOT, "身高校正.json")
    if os.path.exists(p):
        return json.load(open(p, encoding="utf-8")).get("mv_scale", {})
    return {}


def read_desc(char_dir: str, cid: str) -> str:
    md = os.path.join(char_dir, "character.md")
    if os.path.exists(md):
        text = open(md, encoding="utf-8").read().strip()
        # 压缩成简短描述（pixel-explainer 上限 200 字）
        lines = [ln.strip().lstrip("#").strip() for ln in text.splitlines() if ln.strip()]
        return "；".join(lines)[:180]
    return f"{CN_NAMES.get(cid, cid)} 像素方块角色"


def convert_voxel_character(cid: str, bad_all: dict, mv_scales: dict) -> None:
    char_dir = os.path.join(VOXEL_ROOT, cid)
    frames_json_path = os.path.join(char_dir, "frames.json")
    if not os.path.exists(frames_json_path):
        print(f"[skip] {cid}: missing frames.json")
        return

    meta = json.load(open(frames_json_path, encoding="utf-8"))
    canvas_sz = float(meta.get("canvas", 1664))
    baseline_y = float(meta.get("baseline_y", canvas_sz * 0.9))
    stand_h = float(meta.get("stand_h", canvas_sz * 0.7))
    mv_scale = float(mv_scales.get(cid, 1.0))

    bad_for_char = bad_all.get(cid, {})
    rows_data = []

    for std_action, src_folder, frame_ms, mode in ACTION_MAP:
        fdir = os.path.join(char_dir, "frames", src_folder)
        if not os.path.isdir(fdir):
            continue
        pngs = sorted([f for f in os.listdir(fdir) if f.lower().endswith(".png")])
        bad_set = set(bad_for_char.get(src_folder, []))
        # bad_frames 帧序从 1 数
        good_pngs = [f for idx, f in enumerate(pngs, 1) if idx not in bad_set]
        if not good_pngs:
            continue
        picked = [good_pngs[i] for i in sample_indices(len(good_pngs), MAX_FRAMES_PER_ACTION)]
        rows_data.append((std_action, fdir, picked, frame_ms, mode))

    if not rows_data:
        print(f"[skip] {cid}: no valid actions")
        return

    max_cols = max(len(r[2]) for r in rows_data)
    num_rows = len(rows_data)
    atlas = Image.new("RGBA", (max_cols * CELL, num_rows * CELL), (0, 0, 0, 0))

    actions_spec = []
    for row_idx, (std_action, fdir, picked, frame_ms, mode) in enumerate(rows_data):
        for col_idx, fname in enumerate(picked):
            img = Image.open(os.path.join(fdir, fname)).convert("RGBA")
            resized = img.resize((CELL, CELL), Image.Resampling.LANCZOS)
            atlas.paste(resized, (col_idx * CELL, row_idx * CELL))
        actions_spec.append({
            "action": std_action,
            "row": row_idx,
            "frames": len(picked),
            "frameMs": frame_ms,
            "mode": mode,
            "facing": "right",
        })

    out_dir = os.path.join(TARGET_ROOT, cid)
    os.makedirs(out_dir, exist_ok=True)
    atlas_path = os.path.join(out_dir, "atlas.png")
    atlas.save(atlas_path, format="PNG", optimize=True)

    scale = CELL / canvas_sz
    foot_y = max(1, min(CELL, round(baseline_y * scale)))
    body_h = max(32, min(CELL, round(stand_h * scale)))
    now = datetime.now(timezone.utc).isoformat()

    char_json = {
        "format": "pixel-character-library/v1",
        "id": cid,
        "name": CN_NAMES.get(cid, cid),
        "description": read_desc(char_dir, cid),
        "height": round(mv_scale, 3),
        "body": {
            "kind": "sprite",
            "atlas": "atlas.png",
            "cellWidth": CELL,
            "cellHeight": CELL,
            "footY": foot_y,
            "bodyHeight": body_h,
            "actions": actions_spec,
        },
        "createdAt": now,
        "updatedAt": now,
    }
    with open(os.path.join(out_dir, "character.json"), "w", encoding="utf-8") as f:
        json.dump(char_json, f, ensure_ascii=False, indent=2)

    size_kb = os.path.getsize(atlas_path) / 1024
    print(f"[ok] {cid} ({CN_NAMES.get(cid, cid)}): {num_rows} actions, atlas {atlas.width}x{atlas.height} ({size_kb:.0f} KB)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="将散帧角色目录（frames.json + frames/<动作>/*.png）批量转换为 pixel-library 图集。")
    parser.add_argument("--src", required=True, help="散帧角色根目录")
    parser.add_argument("--out", default="./pixel-library/characters", help="输出角色库目录")
    parser.add_argument("--chars", default="", help="指定角色 ID（逗号分隔，默认转换目录下全部角色）")
    args = parser.parse_args()
    VOXEL_ROOT = args.src
    TARGET_ROOT = args.out
    os.makedirs(TARGET_ROOT, exist_ok=True)
    bad_all = load_bad_frames()
    mv_scales = load_mv_scales()
    names = [c.strip() for c in args.chars.split(",") if c.strip()] if args.chars else [
        d for d in os.listdir(VOXEL_ROOT) if os.path.isdir(os.path.join(VOXEL_ROOT, d))
    ]
    for cid in names:
        convert_voxel_character(cid, bad_all, mv_scales)
    print("All done!")
