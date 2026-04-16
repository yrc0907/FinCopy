import { describe, expect, it, vi, beforeEach } from "vitest";

import { uploadProjectVideo } from "./projects";

vi.mock("./backend-runtime", () => ({
  ensureBackendReady: vi.fn().mockResolvedValue(undefined),
  resolveBackendUrl: vi.fn(() => "http://127.0.0.1:8765"),
}));

class MockXMLHttpRequest {
  static instances: MockXMLHttpRequest[] = [];

  method = "";
  url = "";
  status = 200;
  responseText = JSON.stringify({
    id: "project-1",
    name: "Video_Project",
    meta: "Video | 1.0MB",
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
  });
  onload: null | (() => void) = null;
  onerror: null | (() => void) = null;
  upload: { onprogress: null | ((event: ProgressEvent<EventTarget>) => void) } = {
    onprogress: null,
  };

  constructor() {
    MockXMLHttpRequest.instances.push(this);
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  send(_body: FormData) {
    this.upload.onprogress?.({
      lengthComputable: true,
      loaded: 50,
      total: 100,
    } as ProgressEvent<EventTarget>);
    this.onload?.();
  }
}

describe("uploadProjectVideo", () => {
  beforeEach(() => {
    MockXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", MockXMLHttpRequest);
  });

  it("reports upload progress before resolving the created project", async () => {
    const onProgress = vi.fn();

    const result = await uploadProjectVideo(
      new File(["video"], "sample.mp4", { type: "video/mp4" }),
      onProgress,
    );

    expect(MockXMLHttpRequest.instances[0]?.method).toBe("POST");
    expect(MockXMLHttpRequest.instances[0]?.url).toContain("/api/projects/upload");
    expect(onProgress).toHaveBeenCalledWith(50);
    expect(result.id).toBe("project-1");
  });
});
