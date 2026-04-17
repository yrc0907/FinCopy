import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ProjectWorkspaceRegionPicker } from "./project-workspace-region-picker";

describe("ProjectWorkspaceRegionPicker", () => {
  it("fits the full video preview and updates the preview aspect ratio from metadata", () => {
    const onChange = vi.fn();

    render(
      <ProjectWorkspaceRegionPicker
        sourceVideo="https://example.com/source.mp4"
        region={{ x: 0.08, y: 0.68, width: 0.84, height: 0.2 }}
        onChange={onChange}
      />,
    );

    const picker = screen.getByLabelText("OCR region picker");
    const previewVideo = picker.querySelector("video");
    expect(previewVideo).not.toBeNull();
    expect(previewVideo).toHaveClass("object-contain");
    expect(previewVideo).not.toHaveClass("object-cover");

    Object.defineProperty(previewVideo, "videoWidth", {
      configurable: true,
      value: 1920,
    });
    Object.defineProperty(previewVideo, "videoHeight", {
      configurable: true,
      value: 1080,
    });

    fireEvent.loadedMetadata(previewVideo!);

    expect(picker).toHaveStyle({ aspectRatio: String(1920 / 1080) });
    expect(Number.parseFloat(picker.style.width)).toBeLessThan(600);
  });
});
