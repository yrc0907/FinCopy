import base64
import json
import re
import urllib.request
from pathlib import Path
from typing import Any


def resolve_chat_completions_url(endpoint: str) -> str:
    trimmed = endpoint.strip().rstrip("/")

    if not trimmed:
        return ""

    if re.search(r"/chat/completions$", trimmed, re.IGNORECASE):
        return trimmed

    if re.search(r"/v\d+$", trimmed, re.IGNORECASE):
        return f"{trimmed}/chat/completions"

    return f"{trimmed}/v1/chat/completions"


def image_to_data_url(path: Path) -> str:
    data = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:image/jpeg;base64,{data}"


def fallback_scene_analysis(scene_title: str, start: float, end: float) -> dict[str, str]:
    duration = max(0.5, end - start)
    return {
        "visualSummary": f"{scene_title} lasts {duration:.1f}s and is ready for visual analysis.",
        "characters": "main subject pending review",
        "subject": "main subject pending review",
        "setting": "setting pending review",
        "action": "action pending review",
        "composition": "medium framing with preserved rhythm",
        "style": "AI short video",
        "camera": "stable camera move",
        "cameraMotion": "gentle motion pending review",
        "lighting": "soft studio key light",
        "emotion": "neutral",
        "keyObjects": "key objects pending review",
        "ocrText": "",
        "asrText": "",
        "audioRhythm": "steady",
        "audioMood": "neutral",
    }


def fallback_scene_draft(
    scene_title: str,
    start: float,
    end: float,
    character_prompt: str,
) -> dict[str, str]:
    analysis = fallback_scene_analysis(scene_title, start, end)
    duration = max(0.5, end - start)

    return {
        **analysis,
        "videoPrompt": (
            f"{scene_title}, {duration:.1f}s, keep the original composition and pacing, "
            f"replace the subject with {character_prompt}."
        ),
        "imagePrompt": (
            f"Reference frame recreation with {character_prompt}, preserve the same "
            "lighting and environment."
        ),
        "scenePrompt": "preserve the original setting, props, and commercial atmosphere",
        "motionPrompt": "preserve the original camera rhythm with smooth cinematic movement",
        "negativePrompt": "no distorted anatomy, no extra limbs, no blurry details, no broken text",
        "splitPrompt": (
            f"Storyboard the original beat structure while swapping the main role to "
            f"{character_prompt}."
        ),
        "rewrittenCopy": "Rewrite the short-form copy for the new protagonist while keeping the original hook.",
        "characterPrompt": character_prompt,
    }


def post_chat_completion(
    config: dict[str, str],
    messages: list[dict[str, Any]],
    max_tokens: int = 800,
) -> str:
    endpoint = resolve_chat_completions_url(config.get("endpoint", ""))
    key = config.get("key", "").strip()
    model = config.get("model", "").strip()

    if not endpoint or not key or not model:
        raise ValueError("Model endpoint, key, and model are required.")

    request = urllib.request.Request(
        endpoint,
        data=json.dumps(
            {
                "model": model,
                "messages": messages,
                "temperature": 0.2,
                "max_tokens": max_tokens,
                "stream": False,
            }
        ).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {key}",
        },
        method="POST",
    )

    with urllib.request.urlopen(request, timeout=60) as response:
        payload = json.loads(response.read().decode("utf-8"))

    return payload["choices"][0]["message"]["content"]


def parse_json_object(text: str) -> dict[str, Any]:
    cleaned = text.strip()
    match = re.search(r"```(?:json)?\s*(.*?)```", cleaned, re.DOTALL)

    if match:
        cleaned = match.group(1).strip()

    return json.loads(cleaned)
