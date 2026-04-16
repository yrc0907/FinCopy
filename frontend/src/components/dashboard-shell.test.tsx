import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DashboardShell } from "./dashboard-shell";

describe("DashboardShell", () => {
  it("shows upload progress inside the main upload card", () => {
    render(
      <DashboardShell
        onOpenSettings={() => {}}
        projects={[]}
        projectsReady
        uploadState={{
          status: "uploading",
          fileName: "sample-video.mp4",
          progress: 42,
        }}
        onUploadVideo={vi.fn()}
        onOpenProject={vi.fn()}
        onRenameProject={vi.fn()}
        onMoveProjectsToTrash={vi.fn()}
        onRestoreProjects={vi.fn()}
        onDeleteProjectsForever={vi.fn()}
      />,
    );

    expect(screen.getAllByText("Uploading").length).toBeGreaterThan(0);
    expect(screen.getByText("sample-video.mp4")).toBeInTheDocument();
    expect(screen.getAllByText("42%").length).toBeGreaterThan(0);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "42");
  });

  it("accepts drag-and-drop uploads inside the main upload card", () => {
    const onUploadVideo = vi.fn();

    render(
      <DashboardShell
        onOpenSettings={() => {}}
        projects={[]}
        projectsReady
        uploadState={{
          status: "idle",
          fileName: "",
          progress: 0,
        }}
        onUploadVideo={onUploadVideo}
        onOpenProject={vi.fn()}
        onRenameProject={vi.fn()}
        onMoveProjectsToTrash={vi.fn()}
        onRestoreProjects={vi.fn()}
        onDeleteProjectsForever={vi.fn()}
      />,
    );

    const uploadCard = screen.getByTestId("dashboard-upload-card");
    const file = new File(["video"], "dropped-video.mp4", { type: "video/mp4" });

    fireEvent.dragEnter(uploadCard, {
      dataTransfer: {
        files: [file],
        items: [{ kind: "file", type: "video/mp4" }],
        types: ["Files"],
      },
    });

    expect(screen.getByText("Drop Video")).toBeInTheDocument();

    fireEvent.drop(uploadCard, {
      dataTransfer: {
        files: [file],
        items: [{ kind: "file", type: "video/mp4" }],
        types: ["Files"],
      },
    });

    expect(onUploadVideo).toHaveBeenCalledWith(file);
  });
});
