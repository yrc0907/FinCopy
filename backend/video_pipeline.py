import json
import math
import os
import subprocess
import sys
from pathlib import Path
from typing import Any


def run_process(command: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(command, capture_output=True, check=True, text=True)


def default_transnetv2_command() -> str:
    runner_path = Path(__file__).resolve().with_name("transnetv2_runner.py")
    return f"\"{sys.executable}\" \"{runner_path}\""


def run_json_command(command: str, payload: dict[str, Any]) -> dict[str, Any]:
    result = subprocess.run(
        command,
        input=json.dumps(payload),
        capture_output=True,
        check=True,
        text=True,
        shell=True,
    )
    return json.loads(result.stdout or "{}")


def probe_video(video_path: Path) -> dict[str, float | int]:
    result = run_process(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height,r_frame_rate,duration",
            "-of",
            "json",
            str(video_path),
        ]
    )
    payload = json.loads(result.stdout)
    stream = payload.get("streams", [{}])[0]
    duration = float(stream.get("duration") or 0)
    width = int(stream.get("width") or 0)
    height = int(stream.get("height") or 0)
    frame_rate = parse_frame_rate(str(stream.get("r_frame_rate") or "0/1"))

    return {
        "duration": duration,
        "width": width,
        "height": height,
        "frameRate": frame_rate,
    }


def parse_frame_rate(value: str) -> float:
    if "/" not in value:
        return float(value or 0)

    numerator, denominator = value.split("/", 1)
    bottom = float(denominator or 1)

    if bottom == 0:
        return 0

    return float(numerator or 0) / bottom


def build_uniform_intervals(duration: float, max_scenes: int = 8, target_seconds: float = 6) -> list[tuple[float, float]]:
    if duration <= 0:
        return [(0, 1)]

    scene_count = max(1, min(max_scenes, math.ceil(duration / target_seconds)))
    step = duration / scene_count
    intervals: list[tuple[float, float]] = []

    for index in range(scene_count):
        start = round(index * step, 2)
        end = round(duration if index == scene_count - 1 else (index + 1) * step, 2)
        intervals.append((start, max(end, start + 0.5)))

    return intervals


def normalize_intervals(
    items: list[dict[str, Any]] | list[list[float]] | list[tuple[float, float]],
) -> list[tuple[float, float]]:
    normalized: list[tuple[float, float]] = []

    for item in items:
        if isinstance(item, dict):
            start = float(item.get("start", item.get("startSeconds", 0)) or 0)
            end = float(item.get("end", item.get("endSeconds", 0)) or 0)
        else:
            start = float(item[0])
            end = float(item[1])

        if end <= start:
            continue

        normalized.append((round(start, 2), round(end, 2)))

    return normalized


def detect_shot_intervals(
    video_path: Path,
    max_scenes: int = 32,
    target_seconds: float = 6,
) -> list[tuple[float, float]]:
    adapter_command = os.getenv("FINCAP_TRANSNETV2_COMMAND", "").strip() or default_transnetv2_command()

    if adapter_command:
        try:
            payload = run_json_command(
                adapter_command,
                {
                    "videoPath": str(video_path),
                    "maxScenes": max_scenes,
                    "targetSeconds": target_seconds,
                },
            )
            intervals = normalize_intervals(payload.get("shots", []))
            if intervals:
                return intervals[:max_scenes]
        except Exception:
            pass

    metadata = probe_video(video_path)
    return build_uniform_intervals(
        float(metadata["duration"]),
        max_scenes=max_scenes,
        target_seconds=target_seconds,
    )


def extract_frame(video_path: Path, output_path: Path, timestamp: float) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    safe_timestamp = max(0, timestamp)
    run_process(
        [
            "ffmpeg",
            "-y",
            "-ss",
            f"{safe_timestamp:.2f}",
            "-i",
            str(video_path),
            "-frames:v",
            "1",
            "-q:v",
            "2",
            str(output_path),
        ]
    )


def build_scene_frame_set(
    video_path: Path,
    output_dir: Path,
    scene_index: int,
    start: float,
    end: float,
) -> dict[str, str]:
    first_frame = output_dir / f"scene-{scene_index:03d}-first.jpg"
    last_frame = output_dir / f"scene-{scene_index:03d}-last.jpg"
    mid_frame = output_dir / f"scene-{scene_index:03d}-mid.jpg"
    middle = start + max(0.1, (end - start) / 2)

    extract_frame(video_path, first_frame, start)
    extract_frame(video_path, last_frame, max(start, end - 0.2))
    extract_frame(video_path, mid_frame, middle)

    return {
        "firstFrame": first_frame.name,
        "lastFrame": last_frame.name,
        "videoFrame": mid_frame.name,
    }


def detect_scene_ocr(frame_paths: list[Path]) -> str:
    adapter_command = os.getenv("FINCAP_OCR_COMMAND", "").strip()

    if not adapter_command:
        return ""

    try:
        payload = run_json_command(
            adapter_command,
            {"framePaths": [str(path) for path in frame_paths if path.exists()]},
        )
        return str(payload.get("text", "")).strip()
    except Exception:
        return ""


def transcribe_scene_audio(video_path: Path, start: float, end: float) -> str:
    adapter_command = os.getenv("FINCAP_ASR_COMMAND", "").strip()

    if not adapter_command:
        return ""

    try:
        payload = run_json_command(
            adapter_command,
            {
                "videoPath": str(video_path),
                "startSeconds": start,
                "endSeconds": end,
            },
        )
        return str(payload.get("text", "")).strip()
    except Exception:
        return ""


def analyze_audio_segment(video_path: Path, start: float, end: float) -> dict[str, str]:
    adapter_command = os.getenv("FINCAP_AUDIO_COMMAND", "").strip()

    if adapter_command:
        try:
            payload = run_json_command(
                adapter_command,
                {
                    "videoPath": str(video_path),
                    "startSeconds": start,
                    "endSeconds": end,
                },
            )
            return {
                "audioRhythm": str(payload.get("audioRhythm", "steady")).strip() or "steady",
                "audioMood": str(payload.get("audioMood", "neutral")).strip() or "neutral",
            }
        except Exception:
            pass

    duration = max(0.5, end - start)

    if duration < 1.4:
        return {"audioRhythm": "burst", "audioMood": "tense"}

    if duration < 4:
        return {"audioRhythm": "steady", "audioMood": "neutral"}

    return {"audioRhythm": "gradual", "audioMood": "calm"}
