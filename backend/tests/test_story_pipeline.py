import importlib
import sys
from pathlib import Path


BACKEND_ROOT = Path(__file__).resolve().parents[1]

if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

story_pipeline = importlib.import_module("story_pipeline")
build_story_summary = story_pipeline.build_story_summary
merge_scenes_into_beats = story_pipeline.merge_scenes_into_beats


def test_merge_scenes_groups_continuous_action_into_single_beat():
    scenes = [
        {
            "id": "scene-1",
            "startSeconds": 0.0,
            "endSeconds": 1.0,
            "analysis": {
                "characters": "banana",
                "setting": "hospital",
                "action": "crying in bed",
                "emotion": "sad",
                "asrText": "don't leave",
                "ocrText": "",
                "audioRhythm": "steady",
                "audioMood": "somber",
            },
        },
        {
            "id": "scene-2",
            "startSeconds": 1.0,
            "endSeconds": 2.0,
            "analysis": {
                "characters": "banana",
                "setting": "hospital",
                "action": "holding fruit",
                "emotion": "sad",
                "asrText": "don't leave",
                "ocrText": "",
                "audioRhythm": "steady",
                "audioMood": "somber",
            },
        },
    ]

    beats = merge_scenes_into_beats(scenes)

    assert len(beats) == 1
    assert beats[0]["sceneIds"] == ["scene-1", "scene-2"]


def test_build_story_summary_includes_hook_and_beat_titles():
    beats = [
        {"id": "beat-1", "title": "Hook", "summary": "A crying banana in a hospital."},
        {"id": "beat-2", "title": "Reaction", "summary": "Another banana arrives."},
    ]

    story = build_story_summary(beats)

    assert story["title"] == "Hook to Reaction"
    assert "crying banana" in story["summary"].lower()
