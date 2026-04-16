import json
import re
from statistics import mean
from typing import Any

from model_pipeline import parse_json_object, post_chat_completion

MERGE_THRESHOLD = 0.58
LOW_CONFIDENCE_MIN = 0.4
LOW_CONFIDENCE_MAX = 0.75


def has_model_config(config: dict[str, str]) -> bool:
    return bool(config.get("endpoint") and config.get("key") and config.get("model"))


def normalize_tokens(value: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", value.lower()))


def overlap_score(left: str, right: str) -> float:
    left_tokens = normalize_tokens(left)
    right_tokens = normalize_tokens(right)

    if not left_tokens and not right_tokens:
        return 0.0

    if left.strip().lower() == right.strip().lower() and left.strip():
        return 1.0

    union = left_tokens | right_tokens

    if not union:
        return 0.0

    return len(left_tokens & right_tokens) / len(union)


def clamp(value: float) -> float:
    return max(0.0, min(1.0, value))


def transition_strength(left_scene: dict[str, Any], right_scene: dict[str, Any]) -> float:
    gap = max(
        0.0,
        float(right_scene.get("startSeconds", 0)) - float(left_scene.get("endSeconds", 0)),
    )
    return clamp(1.0 - min(gap, 1.5) / 1.5)


def score_scene_continuity(left_scene: dict[str, Any], right_scene: dict[str, Any]) -> dict[str, Any]:
    left = left_scene.get("analysis", {})
    right = right_scene.get("analysis", {})
    scores = {
        "characters": overlap_score(str(left.get("characters", "")), str(right.get("characters", ""))),
        "setting": overlap_score(str(left.get("setting", "")), str(right.get("setting", ""))),
        "action": overlap_score(str(left.get("action", "")), str(right.get("action", ""))),
        "emotion": overlap_score(str(left.get("emotion", "")), str(right.get("emotion", ""))),
        "text": max(
            overlap_score(str(left.get("asrText", "")), str(right.get("asrText", ""))),
            overlap_score(str(left.get("ocrText", "")), str(right.get("ocrText", ""))),
        ),
        "audio": (
            overlap_score(str(left.get("audioRhythm", "")), str(right.get("audioRhythm", "")))
            + overlap_score(str(left.get("audioMood", "")), str(right.get("audioMood", "")))
        )
        / 2,
        "transition": transition_strength(left_scene, right_scene),
    }
    weights = {
        "characters": 0.24,
        "setting": 0.18,
        "action": 0.18,
        "emotion": 0.08,
        "text": 0.14,
        "audio": 0.08,
        "transition": 0.10,
    }
    continuity = sum(scores[key] * weights[key] for key in weights)

    if continuity >= 0.8:
        relation_type = "continuous"
    elif continuity >= MERGE_THRESHOLD:
        relation_type = "related"
    else:
        relation_type = "cut"

    return {
        "score": round(continuity, 4),
        "relationType": relation_type,
        "scores": scores,
    }


def judge_boundary_with_model(
    left_scene: dict[str, Any],
    right_scene: dict[str, Any],
    continuity: dict[str, Any],
    config: dict[str, str] | None,
) -> dict[str, Any] | None:
    if not config or not has_model_config(config):
        return None

    if continuity["score"] < LOW_CONFIDENCE_MIN or continuity["score"] > LOW_CONFIDENCE_MAX:
        return None

    try:
        content = post_chat_completion(
            config,
            [
                {
                    "role": "system",
                    "content": (
                        "Return JSON only with keys: shouldMerge, confidence, relationType, reason. "
                        "Judge whether the two adjacent shots belong to the same story beat."
                    ),
                },
                {
                    "role": "user",
                    "content": json.dumps(
                        {
                            "leftScene": left_scene,
                            "rightScene": right_scene,
                            "continuity": continuity,
                        }
                    ),
                },
            ],
            max_tokens=300,
        )
        parsed = parse_json_object(content)
    except Exception:
        return None

    return {
        "shouldMerge": bool(parsed.get("shouldMerge")),
        "confidence": clamp(float(parsed.get("confidence", continuity["score"]) or continuity["score"])),
        "relationType": str(parsed.get("relationType", continuity["relationType"])).strip()
        or continuity["relationType"],
        "reason": str(parsed.get("reason", "")).strip(),
    }


def dedupe_join(values: list[str]) -> str:
    seen: list[str] = []

    for value in values:
        cleaned = value.strip()
        if cleaned and cleaned not in seen:
            seen.append(cleaned)

    return ", ".join(seen)


def build_beat_summary(scenes: list[dict[str, Any]]) -> str:
    lead = scenes[0].get("analysis", {})
    characters = dedupe_join([str(scene.get("analysis", {}).get("characters", "")) for scene in scenes])
    actions = dedupe_join([str(scene.get("analysis", {}).get("action", "")) for scene in scenes])
    setting = str(lead.get("setting", "")).strip()
    emotion = str(lead.get("emotion", "")).strip()
    parts = [part for part in [characters, actions, setting, emotion] if part]
    return ". ".join(parts) if parts else "Story beat pending review."


def build_beat_title(index: int, scenes: list[dict[str, Any]]) -> str:
    lead = scenes[0].get("analysis", {})
    action = str(lead.get("action", "")).strip()
    setting = str(lead.get("setting", "")).strip()
    anchor = action or setting or f"Beat {index}"
    trimmed = anchor[:48].rstrip(" ,.")
    return trimmed.title() if trimmed else f"Beat {index}"


def build_beat_record(
    beat_index: int,
    scenes: list[dict[str, Any]],
    merge_scores: list[float],
    relation_type: str,
) -> dict[str, Any]:
    lead = scenes[0].get("analysis", {})
    return {
        "id": f"beat-{beat_index}",
        "title": build_beat_title(beat_index, scenes),
        "startSeconds": float(scenes[0].get("startSeconds", 0)),
        "endSeconds": float(scenes[-1].get("endSeconds", 0)),
        "sceneIds": [str(scene["id"]) for scene in scenes],
        "summary": build_beat_summary(scenes),
        "characters": dedupe_join([str(scene.get("analysis", {}).get("characters", "")) for scene in scenes]),
        "setting": str(lead.get("setting", "")).strip(),
        "emotion": str(lead.get("emotion", "")).strip(),
        "asrText": dedupe_join([str(scene.get("analysis", {}).get("asrText", "")) for scene in scenes]),
        "ocrText": dedupe_join([str(scene.get("analysis", {}).get("ocrText", "")) for scene in scenes]),
        "mergeConfidence": round(mean(merge_scores), 4) if merge_scores else 1.0,
        "relationType": relation_type or "single",
    }


def merge_scenes_into_beats(
    scenes: list[dict[str, Any]],
    judge_config: dict[str, str] | None = None,
) -> list[dict[str, Any]]:
    if not scenes:
        return []

    beats: list[dict[str, Any]] = []
    current_scenes = [scenes[0]]
    merge_scores: list[float] = []
    relation_type = "single"

    for scene in scenes[1:]:
        continuity = score_scene_continuity(current_scenes[-1], scene)
        judgment = judge_boundary_with_model(current_scenes[-1], scene, continuity, judge_config)
        should_merge = continuity["score"] >= MERGE_THRESHOLD
        confidence = continuity["score"]
        relation_type = continuity["relationType"]

        if judgment:
            should_merge = judgment["shouldMerge"]
            confidence = float(judgment["confidence"])
            relation_type = str(judgment["relationType"])

        if should_merge:
            current_scenes.append(scene)
            merge_scores.append(confidence)
            continue

        beats.append(
            build_beat_record(
                len(beats) + 1,
                current_scenes,
                merge_scores,
                relation_type,
            )
        )
        current_scenes = [scene]
        merge_scores = []
        relation_type = "cut"

    beats.append(build_beat_record(len(beats) + 1, current_scenes, merge_scores, relation_type))
    return beats


def build_story_summary(beats: list[dict[str, Any]]) -> dict[str, Any]:
    if not beats:
        return {
            "title": "Untitled Story",
            "hook": "",
            "summary": "",
            "beats": [],
        }

    title = beats[0]["title"]

    if len(beats) > 1:
        title = f"{beats[0]['title']} to {beats[-1]['title']}"

    return {
        "title": title,
        "hook": beats[0]["summary"],
        "summary": " ".join(str(beat["summary"]).strip() for beat in beats).strip(),
        "beats": [beat["title"] for beat in beats],
    }
