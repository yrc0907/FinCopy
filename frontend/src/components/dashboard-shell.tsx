import {
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Activity, Command, Settings } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";
import { ProjectBrowserModal } from "./dashboard/project-browser-modal";
import { ProjectSidebar } from "./dashboard/project-sidebar";
import type {
  BrowserDensityMode,
  BrowserModalMode,
  DashboardShellProps,
  PendingProjectAction,
  SortMode,
  ThumbnailRatioMode,
} from "./dashboard/types";
import { sortProjects } from "./dashboard/utils";
import { DashboardUploadHeroCard } from "./dashboard/upload-hero-card";
import type { ProjectItem } from "../types/project";

const isFileDrag = (types: readonly string[] | DOMStringList | undefined) =>
  Array.from(types ?? []).includes("Files");

const getDroppedVideoFile = (fileList: FileList | null) =>
  Array.from(fileList ?? []).find((file) => file.type.startsWith("video/")) ?? null;

export function DashboardShell({
  onOpenSettings,
  projects,
  projectsReady,
  uploadState,
  onUploadVideo,
  onOpenProject,
  onRenameProject,
  onMoveProjectsToTrash,
  onRestoreProjects,
  onDeleteProjectsForever,
}: DashboardShellProps) {
  const [explorerWidth, setExplorerWidth] = useState(400);
  const [isResizing, setIsResizing] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [browserModalMode, setBrowserModalMode] = useState<BrowserModalMode>(null);
  const [modalSearchDraft, setModalSearchDraft] = useState("");
  const [trashSearchDraft, setTrashSearchDraft] = useState("");
  const [thumbnailRatioMode, setThumbnailRatioMode] = useState<ThumbnailRatioMode>("auto");
  const [customThumbnailRatio, setCustomThumbnailRatio] = useState("16:9");
  const [browserDensityMode, setBrowserDensityMode] = useState<BrowserDensityMode>("comfortable");
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [pendingProjectAction, setPendingProjectAction] = useState<PendingProjectAction>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const [isDragActive, setIsDragActive] = useState(false);
  const isUploading = uploadState.status === "uploading";

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchDraft.trim().toLowerCase());
    }, 320);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchDraft]);

  useEffect(() => {
    if (editingProjectId) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [editingProjectId]);

  useEffect(() => {
    const resize = (event: MouseEvent) => {
      if (isResizing && containerRef.current) {
        const containerWidth = containerRef.current.offsetWidth;
        const newWidth = containerWidth - (event.clientX - containerRef.current.offsetLeft);
        const maxWidth = Math.max(320, containerWidth - 400);

        if (newWidth >= 320 && newWidth <= maxWidth) {
          setExplorerWidth(newWidth);
        } else if (newWidth < 320) {
          setExplorerWidth(320);
        } else if (newWidth > maxWidth) {
          setExplorerWidth(maxWidth);
        }
      }
    };

    const stopResizing = () => {
      setIsResizing(false);
    };

    window.addEventListener("mousemove", resize);
    window.addEventListener("mouseup", stopResizing);

    return () => {
      window.removeEventListener("mousemove", resize);
      window.removeEventListener("mouseup", stopResizing);
    };
  }, [isResizing]);

  const isMobileLayout = typeof window !== "undefined" && window.innerWidth < 768;
  const activeProjects = projects.filter((project) => project.deletedAt === null);
  const trashedProjects = projects
    .filter((project) => project.deletedAt !== null)
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
  const sortedProjects = sortProjects(activeProjects, sortMode);
  const visibleProjects = searchQuery
    ? sortedProjects.filter((project) => `${project.name} ${project.meta}`.toLowerCase().includes(searchQuery))
    : sortedProjects;

  const startRename = (project: ProjectItem) => {
    setEditingProjectId(project.id);
    setRenameDraft(project.name);
  };

  const commitRename = (projectId: string) => {
    if (!renameDraft.trim()) {
      setEditingProjectId(null);
      setRenameDraft("");
      return;
    }

    onRenameProject(projectId, renameDraft);
    setEditingProjectId(null);
    setRenameDraft("");
  };

  const cancelRename = () => {
    setEditingProjectId(null);
    setRenameDraft("");
  };

  const handleRenameKeyDown = (event: KeyboardEvent<HTMLInputElement>, projectId: string) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitRename(projectId);
    }

    if (event.key === "Escape") {
      event.preventDefault();
      cancelRename();
    }
  };

  const openFilePicker = () => {
    if (isUploading) {
      return;
    }

    fileInputRef.current?.click();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (isUploading) {
      event.target.value = "";
      return;
    }

    void onUploadVideo(file);
    event.target.value = "";
  };

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (isUploading || !isFileDrag(event.dataTransfer?.types)) {
      return;
    }

    event.preventDefault();
    dragDepthRef.current += 1;
    setIsDragActive(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (isUploading || !isFileDrag(event.dataTransfer?.types)) {
      return;
    }

    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";

    if (!isDragActive) {
      setIsDragActive(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (isUploading || !isFileDrag(event.dataTransfer?.types)) {
      return;
    }

    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);

    if (dragDepthRef.current === 0) {
      setIsDragActive(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    if (isUploading) {
      return;
    }

    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDragActive(false);

    const file = getDroppedVideoFile(event.dataTransfer?.files ?? null);

    if (!file) {
      return;
    }

    void onUploadVideo(file);
  };

  const openBrowserModal = (mode: Exclude<BrowserModalMode, null>) => {
    setBrowserModalMode(mode);

    if (mode === "projects") {
      setModalSearchDraft("");
    } else {
      setTrashSearchDraft("");
    }
  };

  const toggleSearch = () => {
    setSearchOpen((prev) => !prev);

    if (searchOpen) {
      setSearchDraft("");
    }
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setSearchDraft("");
  };

  const requestMoveToTrash = (projectIds: string[]) => {
    if (projectIds.length === 0) {
      return;
    }

    setPendingProjectAction({
      kind: "trash",
      projectIds,
      title: projectIds.length === 1 ? "Move To Trash" : "Move Selected To Trash",
      description:
        projectIds.length === 1
          ? "Are you sure you want to move this project to the trash?"
          : `Are you sure you want to move ${projectIds.length} projects to the trash?`,
      confirmLabel: "Confirm",
    });
  };

  const requestDeleteForever = (projectIds: string[]) => {
    if (projectIds.length === 0) {
      return;
    }

    setPendingProjectAction({
      kind: "delete-forever",
      projectIds,
      title: projectIds.length === 1 ? "Delete Forever" : "Delete Selected Forever",
      description:
        projectIds.length === 1
          ? "This project will be permanently deleted."
          : `${projectIds.length} projects will be permanently deleted.`,
      confirmLabel: "Delete",
    });
  };

  const confirmPendingProjectAction = async () => {
    if (!pendingProjectAction) {
      return;
    }

    const nextAction = pendingProjectAction;
    setPendingProjectAction(null);

    if (nextAction.kind === "trash") {
      await onMoveProjectsToTrash(nextAction.projectIds);
      return;
    }

    await onDeleteProjectsForever(nextAction.projectIds);
  };

  return (
    <div
      className="h-screen w-screen bg-black text-white flex flex-col p-6 md:p-10 font-sans relative overflow-hidden select-none"
      ref={containerRef}
    >
      <div className="absolute inset-0 fincap-gradient pointer-events-none" />

      <nav className="flex items-center justify-between mb-8 md:mb-16 relative z-20 shrink-0">
        <div className="flex items-center gap-3 md:gap-5">
          <div className="w-9 h-9 md:w-11 md:h-11 bg-white flex items-center justify-center rounded-xl md:rounded-2xl shadow-[0_0_30px_rgba(255,255,255,0.1)]">
            <Command size={18} className="text-black md:hidden" />
            <Command size={22} className="text-black hidden md:block" />
          </div>
          <span className="text-2xl md:text-3xl font-black tracking-[-0.05em] uppercase">FinCap</span>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.03] border border-white/10 text-[10px] font-mono text-white/40">
            <Activity size={12} />
            STABLE
          </div>
          <button
            onClick={onOpenSettings}
            className="w-9 h-9 md:w-11 md:h-11 flex items-center justify-center hover:bg-white/10 rounded-xl md:rounded-2xl transition-all border border-white/5"
          >
            <Settings size={18} className="text-white/40 hover:text-white md:hidden" />
            <Settings size={22} className="text-white/40 hover:text-white hidden md:block" />
          </button>
        </div>
      </nav>

      <main className="flex-1 flex flex-col md:flex-row gap-0 relative z-10 min-h-0">
        <div className="flex-1 flex flex-col min-h-0 md:pr-12 mb-8 md:mb-0">
          <DashboardUploadHeroCard
            uploadState={uploadState}
            isDragActive={isDragActive}
            onOpenFilePicker={openFilePicker}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          />
        </div>

        <div
          className="hidden md:flex relative w-12 group/handle cursor-col-resize z-30 items-center justify-center -mx-6 transition-all"
          onMouseDown={() => setIsResizing(true)}
        >
          <div
            className={`w-[1px] h-[60%] transition-all duration-300 ${
              isResizing
                ? "bg-white h-full shadow-[0_0_20px_rgba(255,255,255,0.8)]"
                : "bg-white/10 group-hover/handle:bg-white/40 group-hover/handle:h-[80%]"
            }`}
          />
          <div
            className={`absolute w-1.5 h-12 bg-white rounded-full transition-all duration-500 opacity-0 group-hover/handle:opacity-100 ${
              isResizing ? "scale-y-150 h-24" : "scale-y-100"
            }`}
          />
          <div className="absolute -top-6 text-[8px] font-black tracking-widest text-white/0 group-hover/handle:text-white/20 transition-all uppercase whitespace-nowrap">
            Resize_Engine
          </div>
        </div>

        <ProjectSidebar
          explorerWidth={explorerWidth}
          isMobileLayout={isMobileLayout}
          searchOpen={searchOpen}
          searchDraft={searchDraft}
          searchQuery={searchQuery}
          sortMode={sortMode}
          visibleProjects={visibleProjects}
          activeProjectCount={activeProjects.length}
          trashedProjectsCount={trashedProjects.length}
          projectsReady={projectsReady}
          editingProjectId={editingProjectId}
          renameDraft={renameDraft}
          renameInputRef={renameInputRef}
          onSearchToggle={toggleSearch}
          onSearchDraftChange={setSearchDraft}
          onSearchClose={closeSearch}
          onSortModeChange={setSortMode}
          onOpenBrowserModal={openBrowserModal}
          onOpenProject={onOpenProject}
          onStartRename={startRename}
          onRenameDraftChange={setRenameDraft}
          onCommitRename={commitRename}
          onHandleRenameKeyDown={handleRenameKeyDown}
          onRequestMoveToTrash={requestMoveToTrash}
        />
      </main>

      <footer className="mt-12 flex items-center justify-between px-2 shrink-0">
        <div className="flex items-center gap-8 text-[10px] text-white/20 tracking-[0.3em] uppercase font-black">
          <div className="flex items-center gap-2.5">
            <div className="w-2 h-2 rounded-full bg-white" />
            Core_Online
          </div>
          <div className="flex items-center gap-2.5">
            <div className="w-2 h-2 rounded-full border border-white/20" />
            Neural_Engine_Wait
          </div>
        </div>

        <div className="text-[10px] font-mono text-white/10 tracking-widest uppercase">
          FinCap_OS // Build_2026.04.13
        </div>
      </footer>

      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        disabled={isUploading}
        onChange={handleFileChange}
      />

      <ProjectBrowserModal
        open={browserModalMode === "projects"}
        mode="projects"
        title="Projects"
        description="All active projects"
        projects={sortedProjects}
        searchDraft={modalSearchDraft}
        setSearchDraft={setModalSearchDraft}
        onClose={() => setBrowserModalMode(null)}
        emptyLabel="No Projects"
        ratioMode={thumbnailRatioMode}
        setRatioMode={setThumbnailRatioMode}
        customRatio={customThumbnailRatio}
        setCustomRatio={setCustomThumbnailRatio}
        densityMode={browserDensityMode}
        setDensityMode={setBrowserDensityMode}
        onOpenProject={onOpenProject}
        onStartRename={startRename}
        onRequestMoveToTrash={requestMoveToTrash}
      />

      <ProjectBrowserModal
        open={browserModalMode === "trash"}
        mode="trash"
        title="Trash"
        description="Deleted projects"
        projects={trashedProjects}
        searchDraft={trashSearchDraft}
        setSearchDraft={setTrashSearchDraft}
        onClose={() => setBrowserModalMode(null)}
        emptyLabel="Trash Is Empty"
        ratioMode={thumbnailRatioMode}
        setRatioMode={setThumbnailRatioMode}
        customRatio={customThumbnailRatio}
        setCustomRatio={setCustomThumbnailRatio}
        densityMode={browserDensityMode}
        setDensityMode={setBrowserDensityMode}
        onRestoreProjects={onRestoreProjects}
        onRequestDeleteForever={requestDeleteForever}
      />

      <AlertDialog
        open={pendingProjectAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingProjectAction(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pendingProjectAction?.title ?? "Confirm Action"}</AlertDialogTitle>
            <AlertDialogDescription>{pendingProjectAction?.description ?? ""}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmPendingProjectAction()}>
              {pendingProjectAction?.confirmLabel ?? "Confirm"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
