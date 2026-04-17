# Shot Prompt Reverse Design

**Goal:** Extend the current workspace so each detected shot produces both a structured multimodal analysis record and a reusable prompt pack for video replication.

## Scope

This design focuses on the per-shot replication workflow that starts after a source video has already been uploaded:

1. Split the source video into shots.
2. Export shot preview clips and key frames.
3. Analyze each shot into a fixed structured schema.
4. Generate a prompt pack from that structured analysis.
5. Show both layers in the workspace so the user can inspect and copy them.

This iteration will not add provider-specific video generation execution, timeline editing, or story-level prompt composition. Story beat merging can remain as a separate layer, but the primary success target here is reliable shot-level reverse prompting.

## Product Outcome

For every shot in the workspace, the user should be able to see:

- The current shot clip preview.
- First, middle, and last frame references.
- A structured analysis layer that explains what the shot contains.
- A prompt pack layer that can be copied into image or video generation tools.

The experience should support a practical workflow:

1. Upload a source short video.
2. Enter the workspace.
3. Review shot clips and key frames.
4. Run analysis and prompt reverse on all shots.
5. Copy prompt outputs for manual recreation or downstream automation.

## Recommended Approach

### Option A: Direct prompt generation from frames only

Use a VLM to look at the frames and immediately output long prompts.

**Pros**

- Fastest to ship.
- Fewer moving parts.

**Cons**

- Hard to debug when prompt quality is poor.
- Output tends to drift in format across shots.
- Difficult to improve specific dimensions such as motion, character, or negative constraints.

### Option B: Structured analysis only

Generate only structured shot understanding and leave prompt writing to the user.

**Pros**

- Stable and easy to validate.
- Good foundation for future logic.

**Cons**

- Does not solve the user's main productivity need.
- Still forces manual prompt authoring.

### Option C: Two-layer pipeline

Generate a structured shot record first, then generate a prompt pack from that record.

**Pros**

- Best balance of control and usability.
- Easier to improve prompt quality without changing shot understanding.
- Gives the user both explainability and direct outputs.

**Cons**

- More schema and UI work than a single-step solution.

**Recommendation:** Option C.

## Architecture

The feature should reuse the current ingest pipeline and extend the existing draft generation stage.

### Stage 1: Shot ingest

The backend keeps using TransNetV2-based shot boundaries and local `ffmpeg` processing to generate:

- `scene-{index}-first.jpg`
- `scene-{index}-mid.jpg`
- `scene-{index}-last.jpg`
- `scene-{index}-clip.mp4`

This stage is already the asset foundation for workspace review.

### Stage 2: Structured shot analysis

For each shot, the backend should ask the VLM for a fixed JSON object. The model should not be asked to write free-form prose. The schema should be:

- `visualSummary`
- `characters`
- `subject`
- `setting`
- `action`
- `composition`
- `camera`
- `cameraMotion`
- `lighting`
- `style`
- `emotion`
- `keyObjects`
- `ocrText`
- `asrText`
- `audioRhythm`
- `audioMood`

The backend should combine three image references with OCR, ASR, and audio heuristics:

- first frame
- middle frame
- last frame
- OCR text
- ASR text
- audio rhythm and mood

### Stage 3: Prompt pack generation

The backend should pass the structured record into the LLM and require a second fixed JSON object:

- `videoPrompt`
- `imagePrompt`
- `characterPrompt`
- `scenePrompt`
- `motionPrompt`
- `negativePrompt`
- `rewrittenCopy`

This prompt pack should be tuned for replication, not generic scene description. The system prompt should explicitly ask for generator-friendly phrasing with concise, concrete, visual language.

## Data Model Changes

The existing `scene_drafts` table should be extended instead of introducing a new table.

Add columns for:

- `lighting`
- `scene_prompt`
- `motion_prompt`
- `negative_prompt`

This keeps shot analysis and prompt outputs together in one persisted row per scene.

The workspace API should expose these new fields in `draft`.

## Frontend Design

The workspace should keep the current visual style and the existing shot card layout, but the right-hand content should become more explicit.

Each shot card should expose two stacked sections:

1. `Analysis`
2. `Prompt Pack`

### Analysis section

Show compact field cards for:

- Subject
- Setting
- Action
- Camera
- Motion
- Lighting
- Style
- Emotion

Longer fields such as `characters`, `keyObjects`, `ocrText`, and `asrText` should appear in compact text blocks rather than oversized cards.

### Prompt Pack section

Show copyable cards for:

- Video Prompt
- Image Prompt
- Character Prompt
- Scene Prompt
- Motion Prompt
- Negative Prompt
- Rewritten Copy

The UI should prioritize fast scanning and copying. The user should not need to open a modal just to access the prompt text.

## Data Flow

1. User uploads a video.
2. Ingest creates shot timing, frames, and clip assets.
3. Workspace loads shot rows.
4. User triggers `Draft`.
5. Backend analyzes each shot into structured fields.
6. Backend generates prompt pack fields from those structured fields.
7. Backend persists the full draft record.
8. Frontend reloads and renders both analysis and prompt pack outputs.

## Error Handling

The backend should keep the current fallback strategy:

- If VLM config is missing, return deterministic fallback analysis.
- If LLM config is missing, return deterministic fallback prompt outputs.
- If a model call fails for a shot, persist fallback values instead of aborting the whole batch.

This keeps the workspace usable even when external model quality or availability is unstable.

## Testing

The implementation should add or update tests for:

- Backend draft generation includes the new structured fields.
- Backend draft generation includes the new prompt pack fields.
- Workspace payload types expose the new fields.
- Frontend renders the additional analysis and prompt sections without breaking the current layout.
- Preview still plays the per-shot clip after draft generation changes.

## Out of Scope

The following items are intentionally deferred:

- Full story-level prompt synthesis.
- Auto-generated final videos from provider APIs.
- Scene timeline editing.
- Prompt version history.
- Human approval workflow per prompt field.

## Success Criteria

The design is successful when:

- Every ingested shot has a playable clip and key frames.
- Every drafted shot has a stable structured analysis object.
- Every drafted shot has a complete prompt pack.
- The workspace shows both layers in a copy-friendly way.
- Users can take one shot and immediately reuse its outputs for recreation.
