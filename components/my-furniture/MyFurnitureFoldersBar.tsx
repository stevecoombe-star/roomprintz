type FolderScope = "all" | "unfiled" | `folder:${string}`;

export type MyFurnitureFolder = {
  id: string;
  name: string;
  createdAt: string | null;
  updatedAt: string | null;
};

type MyFurnitureFoldersBarProps = {
  folders: MyFurnitureFolder[];
  selectedScope: FolderScope;
  onScopeChange: (scope: FolderScope) => void;
  onCreateFolder: () => void;
  onRenameFolder: (folder: MyFurnitureFolder) => void;
  onDeleteFolder: (folder: MyFurnitureFolder) => void;
  folderCounts: {
    all: number;
    unfiled: number;
    byId: Record<string, number>;
  };
  disabled?: boolean;
};

function pillClass(active: boolean): string {
  return active
    ? "border-ink-secondary bg-canvas-warm text-ink"
    : "border-line bg-canvas-warm text-ink hover:border-ink";
}

export function MyFurnitureFoldersBar({
  folders,
  selectedScope,
  onScopeChange,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  folderCounts,
  disabled = false,
}: MyFurnitureFoldersBarProps) {
  const selectedFolderId =
    selectedScope.startsWith("folder:") ? selectedScope.slice("folder:".length) : null;
  const selectedFolder = selectedFolderId
    ? folders.find((folder) => folder.id === selectedFolderId) ?? null
    : null;

  return (
    <section className="mt-3 rounded-xl border border-line bg-canvas-warm p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onScopeChange("all")}
          className={`rounded-full border px-3 py-1.5 text-xs transition ${pillClass(selectedScope === "all")} disabled:opacity-50`}
        >
          All Items ({folderCounts.all})
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onScopeChange("unfiled")}
          className={`rounded-full border px-3 py-1.5 text-xs transition ${pillClass(selectedScope === "unfiled")} disabled:opacity-50`}
        >
          Unfiled ({folderCounts.unfiled})
        </button>
        {folders.map((folder) => {
          const scope = `folder:${folder.id}` as FolderScope;
          return (
            <button
              key={folder.id}
              type="button"
              disabled={disabled}
              onClick={() => onScopeChange(scope)}
              className={`rounded-full border px-3 py-1.5 text-xs transition ${pillClass(selectedScope === scope)} disabled:opacity-50`}
            >
              {folder.name} ({folderCounts.byId[folder.id] ?? 0})
            </button>
          );
        })}
        <button
          type="button"
          disabled={disabled}
          onClick={onCreateFolder}
          className="rounded-full border border-line px-3 py-1.5 text-xs text-ink transition hover:border-ink hover:text-ink disabled:opacity-50"
        >
          + New Folder
        </button>
      </div>

      {selectedFolder ? (
        <div className="mt-3 flex items-center gap-2 text-xs">
          <span className="text-ink-secondary">Selected folder:</span>
          <span className="text-ink">{selectedFolder.name}</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onRenameFolder(selectedFolder)}
            className="rounded-md border border-line px-2 py-1 text-ink transition hover:border-ink hover:text-ink disabled:opacity-50"
          >
            Rename
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onDeleteFolder(selectedFolder)}
            className="type-supporting rounded-md border border-danger px-2 py-1 text-danger transition hover:bg-danger/10 disabled:opacity-50"
          >
            Delete
          </button>
        </div>
      ) : null}
    </section>
  );
}
