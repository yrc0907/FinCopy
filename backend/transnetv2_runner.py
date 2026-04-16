import json
import os
import sys
from pathlib import Path
from typing import Any


def load_request() -> dict[str, Any]:
    raw = sys.stdin.read().strip()
    return json.loads(raw) if raw else {}


def select_device() -> str:
    requested = os.getenv("FINCAP_TRANSNETV2_DEVICE", "auto").strip().lower() or "auto"

    try:
        import torch
    except Exception:
        return "cpu"

    if requested == "cuda" and torch.cuda.is_available():
        return "cuda"

    if requested == "cpu":
        return "cpu"

    if torch.cuda.is_available():
        return "cuda"

    return "cpu"


def normalize_detected_scenes(
    scenes: list[dict[str, Any]],
    max_scenes: int,
) -> list[dict[str, float]]:
    intervals: list[dict[str, float]] = []

    for scene in scenes[:max_scenes]:
        start = round(float(scene.get("start_time", 0) or 0), 2)
        end = round(float(scene.get("end_time", 0) or 0), 2)

        if end <= start:
            continue

        intervals.append({"start": start, "end": end})

    return intervals


def maybe_load_custom_weights(model: Any, device: str) -> None:
    weights_path = os.getenv("FINCAP_TRANSNETV2_WEIGHTS", "").strip()

    if not weights_path:
        return

    import torch

    state_dict = torch.load(weights_path, map_location=device)
    model.load_state_dict(state_dict)


def detect_scenes(video_path: Path, max_scenes: int) -> dict[str, Any]:
    from transnetv2_pytorch import TransNetV2

    device = select_device()
    model = TransNetV2(device=device)
    model.eval()
    maybe_load_custom_weights(model, device)
    scenes = model.detect_scenes(str(video_path))

    return {
        "backend": "transnetv2-pytorch",
        "device": device,
        "shots": normalize_detected_scenes(scenes, max_scenes=max_scenes),
    }


def main() -> int:
    payload = load_request()
    video_path = Path(str(payload.get("videoPath", "")).strip())
    max_scenes = int(payload.get("maxScenes", 32) or 32)

    if not video_path.exists():
        print(json.dumps({"error": "Video not found."}))
        return 1

    try:
        result = detect_scenes(video_path, max_scenes=max_scenes)
    except Exception as exc:
        print(json.dumps({"error": str(exc)}))
        return 1

    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
