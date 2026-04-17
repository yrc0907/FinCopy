import json
import subprocess
from pathlib import Path

from video_pipeline import (
    build_uniform_intervals,
    default_transnetv2_command,
    parse_frame_rate,
    run_json_command,
    run_process,
)


def test_parse_frame_rate_handles_fractional_values():
    assert parse_frame_rate("30000/1001") == 30000 / 1001
    assert parse_frame_rate("24") == 24
    assert parse_frame_rate("0/0") == 0


def test_build_uniform_intervals_limits_scene_count():
    intervals = build_uniform_intervals(48, max_scenes=4, target_seconds=6)

    assert intervals == [(0, 12.0), (12.0, 24.0), (24.0, 36.0), (36.0, 48)]


def test_build_uniform_intervals_keeps_short_video_usable():
    assert build_uniform_intervals(0) == [(0, 1)]
    assert build_uniform_intervals(0.2) == [(0.0, 0.5)]


def test_default_transnetv2_command_points_to_local_runner():
    command = default_transnetv2_command()

    assert "transnetv2_runner.py" in command
    assert str(Path("backend") / "transnetv2_runner.py").replace("\\", "/").split("/")[-1] in command


def test_run_process_uses_utf8_with_ignore_errors(monkeypatch):
    recorded: dict[str, object] = {}

    def fake_run(*args, **kwargs):
        recorded["args"] = args
        recorded["kwargs"] = kwargs
        return subprocess.CompletedProcess(args[0], 0, stdout="ok", stderr="")

    monkeypatch.setattr("video_pipeline.subprocess.run", fake_run)

    result = run_process(["ffmpeg", "-version"])

    assert result.stdout == "ok"
    assert recorded["kwargs"]["text"] is True
    assert recorded["kwargs"]["encoding"] == "utf-8"
    assert recorded["kwargs"]["errors"] == "ignore"


def test_run_json_command_uses_utf8_with_ignore_errors(monkeypatch):
    recorded: dict[str, object] = {}

    def fake_run(*args, **kwargs):
        recorded["args"] = args
        recorded["kwargs"] = kwargs
        return subprocess.CompletedProcess(args[0], 0, stdout=json.dumps({"ok": True}), stderr="")

    monkeypatch.setattr("video_pipeline.subprocess.run", fake_run)

    payload = run_json_command("demo-command", {"scene": 1})

    assert payload == {"ok": True}
    assert recorded["kwargs"]["text"] is True
    assert recorded["kwargs"]["encoding"] == "utf-8"
    assert recorded["kwargs"]["errors"] == "ignore"
