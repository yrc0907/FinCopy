import importlib
import sys
from pathlib import Path


BACKEND_ROOT = Path(__file__).resolve().parents[1]

if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

transnet_runner = importlib.import_module("transnetv2_runner")


def test_normalize_detected_scenes_returns_sorted_intervals():
    scenes = [
        {"start_time": 0.0, "end_time": 1.1},
        {"start_time": 1.1, "end_time": 3.4},
        {"start_time": 3.4, "end_time": 5.0},
    ]

    intervals = transnet_runner.normalize_detected_scenes(scenes, max_scenes=8)

    assert intervals == [
        {"start": 0.0, "end": 1.1},
        {"start": 1.1, "end": 3.4},
        {"start": 3.4, "end": 5.0},
    ]
