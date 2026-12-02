"use client";

import type { MyRoomsFolder, MyRoomsScope } from "@/components/my-rooms/types";

type MyRoomsSidebarProps = {
  selectedScope: MyRoomsScope;
  selectedFolderId: string | null;
  folders: MyRoomsFolder[];
  totalRoomsCount: number;
  folderFeatureReady: boolean;
  mutatingFolderId: string | null;
  onSelectAllRooms: () => void;
  onSelectRecents: () => void;
  onSelectFolder: (folderId: string) => void;
  onCreateFolder: () => void;
  onRenameFolder: (folder: MyRoomsFolder) => void;
  onDeleteFolder: (folder: MyRoomsFolder) => void;
};

function navClass(active: boolean) {
  return (
    "type-navigation w-full rounded-lg px-3 py-2 text-left transition " +
    (active
      ? "bg-tool text-tool-ink underline decoration-2 underline-offset-[3px]"
      : "text-ink-secondary hover:bg-quiet-hover")
  );
}

export function MyRoomsSidebar({
  selectedScope,
  selectedFolderId,
  folders,
  totalRoomsCount,
  folderFeatureReady,
  mutatingFolderId,
  onSelectAllRooms,
  onSelectRecents,
  onSelectFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
}: MyRoomsSidebarProps) {
  return (
    <div className="sticky top-4 rounded-2xl border border-line bg-canvas-warm p-3">
      <div className="type-technical-label mb-3 px-2 uppercase tracking-[0.18em] text-ink-secondary">Library</div>
      <nav className="space-y-1">
        <button
          type="button"
          onClick={onSelectAllRooms}
          className={navClass(selectedScope === "all")}
          aria-current={selectedScope === "all" ? "page" : undefined}
        >
          <span className="flex items-center justify-between">
            <span>All Rooms</span>
            <span className="type-technical-label">{totalRoomsCount}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onSelectRecents}
          className={navClass(selectedScope === "recents")}
          aria-current={selectedScope === "recents" ? "page" : undefined}
        >
          Recents
        </button>
      </nav>

      <div className="mt-5 flex items-center justify-between px-2">
        <div className="type-technical-label uppercase tracking-[0.18em] text-ink-secondary">Folders</div>
        <button
          type="button"
          onClick={onCreateFolder}
          disabled={!folderFeatureReady}
          className="type-technical-label rounded-md px-2 py-1 text-ink-secondary transition hover:bg-quiet-hover disabled:opacity-50 disabled:hover:bg-transparent"
          aria-label="Create folder"
        >
          + New
        </button>
      </div>

      <div className="mt-2 space-y-1">
        {folders.length === 0 ? (
          <div className="type-supporting px-3 py-2 text-ink-secondary">No folders yet.</div>
        ) : (
          folders.map((folder) => {
            const active = selectedScope === "folder" && selectedFolderId === folder.id;
            const folderBusy = mutatingFolderId === folder.id;
            return (
              <div key={folder.id} className="group flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSelectFolder(folder.id)}
                  className={navClass(active) + " min-w-0 flex-1"}
                  aria-current={active ? "page" : undefined}
                  disabled={folderBusy}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate">{folder.name}</span>
                    {typeof folder.room_count === "number" ? (
                      <span className="type-technical-label">{folder.room_count}</span>
                    ) : null}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onRenameFolder(folder)}
                  disabled={folderBusy}
                  className="type-technical-label rounded-md px-2 py-1 text-ink-secondary transition hover:bg-quiet-hover disabled:opacity-50"
                  aria-label={`Rename folder ${folder.name}`}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteFolder(folder)}
                  disabled={folderBusy}
                  className="type-technical-label rounded-md px-2 py-1 text-danger transition hover:bg-danger/10 disabled:opacity-50"
                  aria-label={`Delete folder ${folder.name}`}
                >
                  Del
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
