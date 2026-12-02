"use client";

import { useEffect, useRef, useState } from "react";
import { MoveToFolderMenu } from "@/components/my-rooms/MoveToFolderMenu";
import { myRoomsMenuDangerClass, myRoomsMenuItemClass } from "@/components/my-rooms/surface";
import type { MyRoomsFolder, MyRoomsRoom } from "@/components/my-rooms/types";
import { formatRoomRecencyLabel } from "@/components/my-rooms/utils";

type RoomCardProps = {
  room: MyRoomsRoom;
  folders: MyRoomsFolder[];
  imageLoading?: "eager" | "lazy";
  imageFetchPriority?: "high" | "low" | "auto";
  onOpen: () => void;
  onRename: () => void;
  onMoveToFolder: (folderId: string | null) => Promise<void>;
  onDelete: () => void;
  onRefreshThumbnail: () => void;
  isRefreshingThumbnail: boolean;
  isBusy: boolean;
};

export function RoomCard({
  room,
  folders,
  imageLoading = "lazy",
  imageFetchPriority = "auto",
  onOpen,
  onRename,
  onMoveToFolder,
  onDelete,
  onRefreshThumbnail,
  isRefreshingThumbnail,
  isBusy,
}: RoomCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showMoveMenu, setShowMoveMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (!menuRef.current) return;
      if (menuRef.current.contains(event.target as Node)) return;
      setMenuOpen(false);
      setShowMoveMenu(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  const recencyLabel = formatRoomRecencyLabel(room);
  const hasImage = typeof room.display_image_url === "string" && room.display_image_url.length > 0;
  const previewPending = room.preview_status === "pending" && !hasImage;

  return (
    <article className="group relative overflow-visible rounded-2xl bg-canvas transition hover:bg-quiet-hover">
      <button
        type="button"
        onClick={onOpen}
        className="block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
        aria-label={`Open ${room.title}`}
        disabled={isBusy}
      >
        <div className="overflow-hidden rounded-2xl border border-line bg-canvas">
          <div className="relative aspect-[4/3] w-full bg-canvas-warm" aria-busy={previewPending}>
            {hasImage ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={room.display_image_url!}
                  alt={room.title}
                  className="h-full w-full object-cover"
                  loading={imageLoading}
                  fetchPriority={imageFetchPriority}
                  decoding="async"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent to-black/10" />
              </>
            ) : previewPending ? (
              <div className="h-full w-full animate-pulse bg-quiet-pressed" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-canvas-warm p-4">
                <div className="w-full max-w-[170px] rounded-lg border border-line bg-canvas px-3 py-2 text-center">
                  <div className="type-technical-label uppercase tracking-[0.16em] text-ink-secondary">Preview</div>
                  <div className="type-supporting mt-1 truncate text-ink">Not available yet</div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-1 pb-2 pt-2">
          <h3 className="type-card-title truncate text-ink" title={room.title}>
            {room.title}
          </h3>
          <p className="type-supporting mt-1 truncate text-ink-secondary">{recencyLabel}</p>
          <p className="type-technical-label mt-1 truncate text-ink-secondary" title={room.folder_name ?? "No folder"}>
            {room.folder_name ? `${room.folder_name}` : "No folder"}
            {room.current_stage > 0 || room.selected_model
              ? ` • Stage ${room.current_stage}${room.selected_model ? ` • ${room.selected_model}` : ""}`
              : ""}
          </p>
        </div>
      </button>

      <div className="absolute left-2 top-2 z-10">
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onRefreshThumbnail();
          }}
          disabled={isBusy || isRefreshingThumbnail}
          aria-label="Refresh thumbnail"
          aria-busy={isRefreshingThumbnail}
          title="Refresh thumbnail"
          className={
            "inline-flex h-7 w-7 items-center justify-center rounded-md border border-ink-secondary bg-canvas/90 text-ink-secondary backdrop-blur transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:cursor-default " +
            (isRefreshingThumbnail
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100")
          }
        >
          <RefreshThumbnailIcon spinning={isRefreshingThumbnail} />
        </button>
      </div>

      <div ref={menuRef} className="absolute right-2 top-2">
        <button
          type="button"
          onClick={() => {
            setMenuOpen((open) => !open);
            setShowMoveMenu(false);
          }}
          disabled={isBusy}
          className={
            "type-technical-control rounded-md border border-ink-secondary bg-canvas/90 px-2 py-1 text-ink-secondary backdrop-blur transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:opacity-50 " +
            (menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100")
          }
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={`Actions for ${room.title}`}
        >
          •••
        </button>

        {menuOpen ? (
          <div className="absolute right-0 z-30 mt-2 w-44 rounded-xl border border-line bg-canvas p-2 shadow-lg">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setShowMoveMenu(false);
                onOpen();
              }}
              disabled={isBusy}
              className={myRoomsMenuItemClass}
              role="menuitem"
            >
              Open
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setShowMoveMenu(false);
                onRename();
              }}
              disabled={isBusy}
              className={`mt-1 ${myRoomsMenuItemClass}`}
              role="menuitem"
            >
              Rename
            </button>
            <button
              type="button"
              onClick={() => setShowMoveMenu((open) => !open)}
              disabled={isBusy}
              className={`mt-1 ${myRoomsMenuItemClass}`}
              role="menuitem"
            >
              Move to Folder
            </button>
            {showMoveMenu ? (
              <MoveToFolderMenu
                folders={folders}
                currentFolderId={room.folder_id}
                isSaving={isBusy}
                onMove={async (folderId) => {
                  await onMoveToFolder(folderId);
                  setMenuOpen(false);
                  setShowMoveMenu(false);
                }}
              />
            ) : null}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setShowMoveMenu(false);
                onDelete();
              }}
              disabled={isBusy}
              className={myRoomsMenuDangerClass}
              role="menuitem"
            >
              Delete
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function RefreshThumbnailIcon({ spinning }: { spinning: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={spinning ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}
