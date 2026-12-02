"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CreateFolderDialog } from "@/components/my-rooms/CreateFolderDialog";
import { MyRoomsContextBar } from "@/components/my-rooms/MyRoomsContextBar";
import { MyRoomsGrid } from "@/components/my-rooms/MyRoomsGrid";
import { MyRoomsHeader } from "@/components/my-rooms/MyRoomsHeader";
import { MyRoomsLayout } from "@/components/my-rooms/MyRoomsLayout";
import { MyRoomsSidebar } from "@/components/my-rooms/MyRoomsSidebar";
import {
  myRoomsDialogCardClass,
  myRoomsDialogScrimClass,
  myRoomsFieldClass,
  myRoomsPageClass,
  myRoomsTokenBadgeClass,
  myRoomsTokenEmptyClass,
  myRoomsTokenEmptyDetailClass,
  myRoomsTokenEmptyLinkClass,
  myRoomsTokenLowClass,
  myRoomsTokenLowLinkClass,
} from "@/components/my-rooms/surface";
import { VibodeButton, vibodeButtonClassName } from "@/components/ui/VibodeButton";
import { vibodeTypographyVariables } from "@/lib/typography/fonts";
import { VibodeIconButton } from "@/components/ui/VibodeIconButton";
import { TokenBalanceBadge } from "@/components/tokens/TokenBalanceBadge";
import { TokenStatusNotice } from "@/components/tokens/TokenStatusNotice";
import type {
  MyRoomsFolder,
  MyRoomsRoom,
  MyRoomsScope,
  MyRoomsSortMode,
} from "@/components/my-rooms/types";
import {
  applyRoomPreviewBatch,
  browserPreviewCacheStore,
  initialDisplayPreview,
  nextPreviewCache,
  overlayPreviewCache,
  readFreshPreviewUrls,
  requestRoomPreviewBatch,
  retainPreviewCache,
  settlePendingPreviews,
  writeFreshPreviewUrls,
} from "@/components/my-rooms/preview-batch";
import {
  applyThumbnailRefreshToRooms,
  beginThumbnailRefresh,
  endThumbnailRefresh,
  ROOM_THUMBNAIL_REFRESH_ERROR_MESSAGE,
  requestRoomThumbnailRefresh,
  thumbnailRefreshDisplayUrl,
  upsertPreviewCacheUrl,
} from "@/lib/vibode-room-preview/refresh-room-thumbnail";
import { scopeLabel, sortRooms } from "@/components/my-rooms/utils";
import { getSupabaseBrowserAccessToken } from "@/lib/supabaseBrowser";
import { supabase } from "@/lib/supabaseClient";
import { useSupabaseUser } from "@/lib/useSupabaseUser";

type FolderRow = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

type RoomRow = {
  id: string;
  title: string | null;
  folder_id: string | null;
  current_stage: number | null;
  selected_model: string | null;
  cover_image_url: string | null;
  created_at: string;
  updated_at: string;
  last_opened_at: string | null;
  sort_key: string | null;
  status: string | null;
  source_type: string | null;
};

const ROOM_SELECT =
  "id,title,folder_id,current_stage,selected_model,cover_image_url,created_at,updated_at,last_opened_at,sort_key,status,source_type";
const VIBODE_MY_ROOMS_SORT_KEY = "vibode:my-rooms-sort:v1";
const VIBODE_MY_ROOMS_ACTIVE_COLLECTION_KEY = "vibode:my-rooms-active-collection:v1";
const DEFAULT_MY_ROOMS_SORT: MyRoomsSortMode = "most_recent";
const MY_ROOMS_SORT_MODES: ReadonlySet<MyRoomsSortMode> = new Set([
  "most_recent",
  "oldest",
  "title_asc",
  "title_desc",
]);

function loadInitialMyRoomsSortMode(): MyRoomsSortMode {
  if (typeof window === "undefined") return DEFAULT_MY_ROOMS_SORT;

  try {
    const savedSort = window.localStorage.getItem(VIBODE_MY_ROOMS_SORT_KEY);
    if (savedSort && MY_ROOMS_SORT_MODES.has(savedSort as MyRoomsSortMode)) {
      return savedSort as MyRoomsSortMode;
    }
  } catch {
    // Ignore localStorage read failures (privacy mode, quota, etc.).
  }

  return DEFAULT_MY_ROOMS_SORT;
}

type MyRoomsActiveCollection = "all" | "recents" | `folder:${string}`;

function loadInitialMyRoomsActiveCollection(): MyRoomsActiveCollection {
  if (typeof window === "undefined") return "all";

  try {
    const savedCollection = window.localStorage.getItem(VIBODE_MY_ROOMS_ACTIVE_COLLECTION_KEY);
    if (savedCollection === "all" || savedCollection === "recents") {
      return savedCollection;
    }
    if (savedCollection && savedCollection.startsWith("folder:")) {
      const folderId = savedCollection.slice("folder:".length).trim();
      if (folderId.length > 0) {
        return `folder:${folderId}`;
      }
    }
  } catch {
    // Ignore localStorage read failures (privacy mode, quota, etc.).
  }

  return "all";
}

function normalizeText(value: string | null | undefined) {
  return typeof value === "string" ? value.trim() : "";
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = "name" in err ? String(err.name) : "";
  if (name === "AbortError") return true;
  const message = "message" in err && typeof err.message === "string" ? err.message.toLowerCase() : "";
  return message.includes("abort");
}

function preservedThumbnailsForLoad(
  entries: ReadonlyMap<string, { loadGeneration: number; displayUrl: string | null }>,
  generation: number,
): Map<string, string | null> {
  const overlays = new Map<string, string | null>();
  for (const [roomId, entry] of entries) {
    if (entry.loadGeneration !== generation) continue;
    overlays.set(roomId, entry.displayUrl);
  }
  return overlays;
}

function markMyRooms(name: string) {
  try {
    performance.mark(name);
  } catch {
    // Ignore missing performance timelines.
  }
}

async function tryGetSupabaseAccessToken(): Promise<string | null> {
  try {
    return await getSupabaseBrowserAccessToken();
  } catch (err) {
    console.warn("[MyRooms] failed to get Supabase access token:", err);
    return null;
  }
}

async function fetchPreviewUrlForRoom(
  roomId: string,
  accessToken: string | null,
  options?: { preferThumbnail?: boolean }
): Promise<string | null> {
  if (!accessToken) return null;

  try {
    const res = await fetch("/api/vibode/room-preview-url", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        roomId,
        preferThumbnail: options?.preferThumbnail === true,
      }),
    });
    if (!res.ok) return null;

    const payload = (await res.json()) as { previewUrl?: unknown };
    return typeof payload.previewUrl === "string" && payload.previewUrl.trim().length > 0
      ? payload.previewUrl
      : null;
  } catch (err) {
    console.warn("[MyRooms] failed to resolve preview URL:", err);
    return null;
  }
}

function folderQueryMissing(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const maybe = err as { code?: unknown; message?: unknown };
  if (maybe.code === "42P01") return true;
  if (typeof maybe.message === "string" && maybe.message.toLowerCase().includes("does not exist")) {
    return true;
  }
  return false;
}

function likelyUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const maybe = err as { code?: unknown; message?: unknown; details?: unknown };
  if (maybe.code === "23505") return true;
  const msg = `${typeof maybe.message === "string" ? maybe.message : ""} ${
    typeof maybe.details === "string" ? maybe.details : ""
  }`.toLowerCase();
  return msg.includes("duplicate") || msg.includes("unique");
}

function MyRoomsTypographyBoundary({ children }: { children: ReactNode }) {
  return <div className={vibodeTypographyVariables}>{children}</div>;
}

export function MyRoomsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useSupabaseUser();
  const userId = user?.id ?? null;
  const [toast, setToast] = useState<{ message: string; type: "error" | "info" } | null>(null);

  const [rooms, setRooms] = useState<MyRoomsRoom[]>([]);
  const [folders, setFolders] = useState<MyRoomsFolder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [folderFeatureReady, setFolderFeatureReady] = useState(true);

  const [selectedScope, setSelectedScope] = useState<MyRoomsScope>(() => {
    const initialActiveCollection = loadInitialMyRoomsActiveCollection();
    return initialActiveCollection === "all" || initialActiveCollection === "recents"
      ? initialActiveCollection
      : "folder";
  });
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(() => {
    const initialActiveCollection = loadInitialMyRoomsActiveCollection();
    return initialActiveCollection.startsWith("folder:")
      ? initialActiveCollection.slice("folder:".length)
      : null;
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<MyRoomsSortMode>(() => loadInitialMyRoomsSortMode());

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);

  const [renameRoom, setRenameRoom] = useState<MyRoomsRoom | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);
  const [isRenamingRoom, setIsRenamingRoom] = useState(false);
  const [deleteRoom, setDeleteRoom] = useState<MyRoomsRoom | null>(null);
  const [isDeletingRoom, setIsDeletingRoom] = useState(false);

  const [renameFolder, setRenameFolder] = useState<MyRoomsFolder | null>(null);
  const [renameFolderValue, setRenameFolderValue] = useState("");
  const [renameFolderError, setRenameFolderError] = useState<string | null>(null);
  const [isRenamingFolder, setIsRenamingFolder] = useState(false);

  const [deleteFolder, setDeleteFolder] = useState<MyRoomsFolder | null>(null);
  const [isDeletingFolder, setIsDeletingFolder] = useState(false);

  const [mutatingRoomId, setMutatingRoomId] = useState<string | null>(null);
  const [mutatingFolderId, setMutatingFolderId] = useState<string | null>(null);
  const refreshingRoomsRef = useRef<ReadonlySet<string>>(new Set());
  const [refreshingRoomIds, setRefreshingRoomIds] = useState<ReadonlySet<string>>(
    () => refreshingRoomsRef.current,
  );
  const preservedThumbnailsRef = useRef(
    new Map<string, { loadGeneration: number; displayUrl: string | null }>(),
  );
  const mountedRef = useRef(true);
  const toastTimeoutRef = useRef<number | null>(null);
  const loadGenerationRef = useRef(0);

  const showToast = useCallback((message: string, type: "error" | "info" = "info") => {
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    setToast({ message, type });
    toastTimeoutRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimeoutRef.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (toastTimeoutRef.current !== null) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;
    const generation = ++loadGenerationRef.current;
    if (!userId) {
      setRooms([]);
      setFolders([]);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const signal = controller.signal;
    const stale = () => generation !== loadGenerationRef.current;

    const load = async () => {
      setIsLoading(true);
      setLoadError(null);

      let mappedRooms: MyRoomsRoom[] = [];
      let previewCache: Record<string, string> = {};
      try {
        const [roomsRes, foldersRes] = await Promise.all([
          supabase
            .from("vibode_rooms")
            .select(ROOM_SELECT)
            .order("sort_key", { ascending: false })
            .abortSignal(signal),
          supabase
            .from("vibode_room_folders")
            .select("id,name,created_at,updated_at")
            .order("name")
            .abortSignal(signal),
        ]);
        if (stale()) return;

        if (roomsRes.error) {
          throw roomsRes.error;
        }

        const roomRows = (roomsRes.data ?? []) as RoomRow[];
        let folderRows: FolderRow[] = [];
        if (foldersRes.error) {
          if (folderQueryMissing(foldersRes.error)) {
            setFolderFeatureReady(false);
          } else {
            throw foldersRes.error;
          }
        } else {
          setFolderFeatureReady(true);
          folderRows = (foldersRes.data ?? []) as FolderRow[];
        }

        const folderMap = new Map<string, FolderRow>();
        for (const folder of folderRows) {
          folderMap.set(folder.id, folder);
        }

        previewCache = readFreshPreviewUrls(browserPreviewCacheStore(), userId, Date.now());
        mappedRooms = roomRows.map((room) => {
          const preview = initialDisplayPreview(room.id, previewCache);
          return {
            id: room.id,
            title: normalizeText(room.title) || "Untitled Room",
            folder_id: room.folder_id,
            folder_name: room.folder_id ? folderMap.get(room.folder_id)?.name ?? null : null,
            current_stage: room.current_stage ?? 0,
            selected_model: room.selected_model,
            cover_image_url: room.cover_image_url,
            display_image_url: preview.display_image_url,
            preview_status: preview.preview_status,
            created_at: room.created_at,
            updated_at: room.updated_at,
            last_opened_at: room.last_opened_at,
            sort_key: normalizeText(room.sort_key) || room.updated_at || room.created_at,
            status: room.status,
            source_type: room.source_type,
          };
        });

        const roomCountByFolder = new Map<string, number>();
        for (const room of mappedRooms) {
          if (!room.folder_id) continue;
          roomCountByFolder.set(room.folder_id, (roomCountByFolder.get(room.folder_id) ?? 0) + 1);
        }

        const mappedFolders: MyRoomsFolder[] = folderRows.map((folder) => ({
          id: folder.id,
          name: folder.name,
          created_at: folder.created_at,
          updated_at: folder.updated_at,
          room_count: roomCountByFolder.get(folder.id) ?? 0,
        }));

        if (stale()) return;
        setRooms(mappedRooms);
        setFolders(mappedFolders);
        setIsLoading(false);
        markMyRooms("vibode-my-rooms:metadata");
      } catch (err) {
        if (stale() || isAbortError(err)) return;
        console.error("[MyRooms] load error:", err);
        setLoadError("We couldn't load your rooms right now. Please refresh and try again.");
        setIsLoading(false);
        return;
      }

      if (stale() || mappedRooms.length === 0) return;

      try {
        const accessToken = await tryGetSupabaseAccessToken();
        if (stale()) return;
        const batch = await requestRoomPreviewBatch({
          roomIds: mappedRooms.map((room) => room.id),
          accessToken,
          signal,
        });
        if (stale()) return;
        const now = Date.now();
        const preserved = preservedThumbnailsForLoad(preservedThumbnailsRef.current, generation);
        setRooms((prev) => applyRoomPreviewBatch(prev, batch, now, new Set(preserved.keys())));
        if (batch.ok || batch.completedRoomIds.length > 0) {
          writeFreshPreviewUrls(
            browserPreviewCacheStore(),
            userId,
            retainPreviewCache(
              overlayPreviewCache(nextPreviewCache(previewCache, batch, now), preserved),
              mappedRooms.map((room) => room.id),
            ),
          );
        }
        markMyRooms("vibode-my-rooms:previews");
      } catch (err) {
        if (stale() || isAbortError(err)) return;
        console.warn("[MyRooms] preview batch failed:", err);
        setRooms((prev) => settlePendingPreviews(prev));
      }
    };

    void load();

    return () => {
      loadGenerationRef.current += 1;
      controller.abort();
    };
  }, [authLoading, userId]);

  useEffect(() => {
    if (selectedScope !== "folder") return;
    if (isLoading) return;
    if (!folderFeatureReady) {
      setSelectedScope("all");
      setSelectedFolderId(null);
      return;
    }
    if (!selectedFolderId) return;
    const exists = folders.some((folder) => folder.id === selectedFolderId);
    if (!exists) {
      setSelectedScope("all");
      setSelectedFolderId(null);
    }
  }, [folderFeatureReady, folders, isLoading, selectedFolderId, selectedScope]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      window.localStorage.setItem(VIBODE_MY_ROOMS_SORT_KEY, sortMode);
    } catch {
      // Ignore localStorage write failures (privacy mode, quota, etc.).
    }
  }, [sortMode]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const collectionToPersist =
      selectedScope === "folder" && selectedFolderId ? `folder:${selectedFolderId}` : selectedScope;

    try {
      window.localStorage.setItem(VIBODE_MY_ROOMS_ACTIVE_COLLECTION_KEY, collectionToPersist);
    } catch {
      // Ignore localStorage write failures (privacy mode, quota, etc.).
    }
  }, [selectedFolderId, selectedScope]);

  const foldersWithCounts = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const room of rooms) {
      if (!room.folder_id) continue;
      countMap.set(room.folder_id, (countMap.get(room.folder_id) ?? 0) + 1);
    }
    return folders.map((folder) => ({
      ...folder,
      room_count: countMap.get(folder.id) ?? 0,
    }));
  }, [folders, rooms]);

  const scopedRooms = useMemo(() => {
    if (selectedScope === "folder") {
      if (!selectedFolderId) return [];
      return rooms.filter((room) => room.folder_id === selectedFolderId);
    }
    return rooms;
  }, [rooms, selectedFolderId, selectedScope]);

  const visibleRooms = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const effectiveSortMode: MyRoomsSortMode =
      selectedScope === "recents" ? "most_recent" : sortMode;
    const filtered = query
      ? scopedRooms.filter((room) => {
          const roomTitle = room.title.toLowerCase();
          const folderName = (room.folder_name ?? "").toLowerCase();
          return roomTitle.includes(query) || folderName.includes(query);
        })
      : scopedRooms;
    return sortRooms(filtered, effectiveSortMode);
  }, [scopedRooms, searchQuery, selectedScope, sortMode]);

  const selectedFolder = useMemo(() => {
    if (!selectedFolderId) return null;
    return folders.find((folder) => folder.id === selectedFolderId) ?? null;
  }, [folders, selectedFolderId]);

  const contextLabel = scopeLabel({
    selectedScope,
    selectedFolderName: selectedFolder?.name ?? null,
    searchQuery,
  });

  const emptyState = useMemo(() => {
    if (loadError) {
      return {
        title: "Could not load rooms",
        description: loadError,
      };
    }
    if (isLoading) return null;
    if (rooms.length === 0) {
      return {
        title: "No rooms yet",
        description: "Saved rooms will appear here. Open the editor to create your first room.",
        actionLabel: "Open Editor",
        onAction: () => router.push("/editor"),
      };
    }
    if (searchQuery.trim().length > 0 && visibleRooms.length === 0) {
      return {
        title: "No matching rooms",
        description: "Try a different search term or clear your filters.",
      };
    }
    if (selectedScope === "folder" && scopedRooms.length === 0) {
      return {
        title: "This folder is empty",
        description: "Move rooms into this folder from each room menu.",
      };
    }
    if (visibleRooms.length === 0) {
      return {
        title: "Nothing here yet",
        description: "Try another view or clear the current search.",
      };
    }
    return null;
  }, [isLoading, loadError, rooms.length, router, scopedRooms.length, searchQuery, selectedScope, visibleRooms.length]);

  const selectAllRooms = () => {
    setSelectedScope("all");
    setSelectedFolderId(null);
  };

  const selectRecents = () => {
    setSelectedScope("recents");
    setSelectedFolderId(null);
    setSortMode("most_recent");
  };

  const selectFolder = (folderId: string) => {
    setSelectedScope("folder");
    setSelectedFolderId(folderId);
  };

  const handleCreateFolder = async (name: string) => {
    if (!user) return;
    setCreateError(null);
    setIsCreatingFolder(true);
    try {
      const { data, error } = await supabase
        .from("vibode_room_folders")
        .insert({ user_id: user.id, name })
        .select("id,name,created_at,updated_at")
        .single();
      if (error || !data) {
        if (likelyUniqueViolation(error)) {
          setCreateError("A folder with that name already exists.");
          return;
        }
        throw error ?? new Error("Failed to create folder.");
      }
      setFolders((prev) =>
        [...prev, data as FolderRow]
          .map((folder) => ({
            id: folder.id,
            name: folder.name,
            created_at: folder.created_at,
            updated_at: folder.updated_at,
            room_count: 0,
          }))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setCreateDialogOpen(false);
      setCreateError(null);
      showToast("Folder created.");
    } catch (err) {
      console.error("[MyRooms] create folder error:", err);
      setCreateError("Could not create folder right now.");
    } finally {
      setIsCreatingFolder(false);
    }
  };

  const handleRefreshThumbnail = async (room: MyRoomsRoom) => {
    const nextRefreshing = beginThumbnailRefresh(refreshingRoomsRef.current, room.id);
    if (nextRefreshing === refreshingRoomsRef.current) return;
    refreshingRoomsRef.current = nextRefreshing;
    setRefreshingRoomIds(nextRefreshing);
    try {
      const accessToken = await tryGetSupabaseAccessToken();
      if (!accessToken) {
        if (mountedRef.current) showToast(ROOM_THUMBNAIL_REFRESH_ERROR_MESSAGE, "error");
        return;
      }
      const result = await requestRoomThumbnailRefresh({
        roomId: room.id,
        accessToken,
      });
      if (!result.ok) {
        if (mountedRef.current) showToast(ROOM_THUMBNAIL_REFRESH_ERROR_MESSAGE, "error");
        return;
      }
      const displayUrl = thumbnailRefreshDisplayUrl(result.previewUrl, result.cacheVersion);
      preservedThumbnailsRef.current.set(room.id, {
        loadGeneration: loadGenerationRef.current,
        displayUrl,
      });
      if (userId) {
        const store = browserPreviewCacheStore();
        writeFreshPreviewUrls(
          store,
          userId,
          upsertPreviewCacheUrl(
            readFreshPreviewUrls(store, userId, Date.now()),
            room.id,
            displayUrl,
          ),
        );
      }
      if (!mountedRef.current) return;
      setRooms((prev) => applyThumbnailRefreshToRooms(prev, room.id, result));
    } catch (err) {
      console.warn("[MyRooms] thumbnail refresh failed:", err);
      if (mountedRef.current) showToast(ROOM_THUMBNAIL_REFRESH_ERROR_MESSAGE, "error");
    } finally {
      refreshingRoomsRef.current = endThumbnailRefresh(refreshingRoomsRef.current, room.id);
      if (mountedRef.current) setRefreshingRoomIds(refreshingRoomsRef.current);
    }
  };

  const handleOpenRoom = async (room: MyRoomsRoom) => {
    const existingPreviewFallbackUrl =
      typeof room.cover_image_url === "string" && room.cover_image_url.trim().length > 0
        ? room.cover_image_url.trim()
        : typeof room.display_image_url === "string" && room.display_image_url.trim().length > 0
          ? room.display_image_url.trim()
          : null;
    let roomOpenPreviewUrl = existingPreviewFallbackUrl;
    try {
      const accessToken = await tryGetSupabaseAccessToken();
      const activeImagePreviewUrl = await fetchPreviewUrlForRoom(room.id, accessToken, {
        preferThumbnail: false,
      });
      roomOpenPreviewUrl = activeImagePreviewUrl ?? existingPreviewFallbackUrl;
    } catch (err) {
      console.warn("[MyRooms] room-open preview fallback:", err);
      roomOpenPreviewUrl = existingPreviewFallbackUrl;
    }
    const params = new URLSearchParams({
      roomId: room.id,
    });
    if (roomOpenPreviewUrl) {
      params.set("roomPreview", roomOpenPreviewUrl);
    }
    router.push(`/editor?${params.toString()}`);
  };

  const handleRenameStart = (room: MyRoomsRoom) => {
    setRenameRoom(room);
    setRenameValue(room.title);
    setRenameError(null);
  };

  const handleRenameSave = async () => {
    if (!renameRoom) return;
    const nextTitle = renameValue.trim();
    const nowIso = new Date().toISOString();
    if (!nextTitle) {
      setRenameError("Title cannot be empty.");
      return;
    }
    setRenameError(null);
    setIsRenamingRoom(true);
    setMutatingRoomId(renameRoom.id);
    try {
      const { error } = await supabase
        .from("vibode_rooms")
        .update({ title: nextTitle, sort_key: nowIso })
        .eq("id", renameRoom.id);
      if (error) throw error;
      setRooms((prev) =>
        prev.map((room) =>
          room.id === renameRoom.id ? { ...room, title: nextTitle, sort_key: nowIso } : room
        )
      );
      setRenameRoom(null);
      setRenameValue("");
      showToast("Room renamed.");
    } catch (err) {
      console.error("[MyRooms] rename failed:", err);
      setRenameError("Could not rename this room.");
    } finally {
      setIsRenamingRoom(false);
      setMutatingRoomId(null);
    }
  };

  const handleMoveRoom = async (room: MyRoomsRoom, folderId: string | null) => {
    if (!folderFeatureReady) return;
    if (room.folder_id === folderId) return;
    setMutatingRoomId(room.id);
    try {
      const { error } = await supabase
        .from("vibode_rooms")
        .update({ folder_id: folderId })
        .eq("id", room.id);
      if (error) throw error;

      const folderName = folderId ? folders.find((folder) => folder.id === folderId)?.name ?? null : null;
      setRooms((prev) =>
        prev.map((candidate) =>
          candidate.id === room.id ? { ...candidate, folder_id: folderId, folder_name: folderName } : candidate
        )
      );
      showToast(folderName ? `Moved to "${folderName}".` : "Removed from folder.");
    } catch (err) {
      console.error("[MyRooms] move room failed:", err);
      showToast("Could not move this room right now.", "error");
    } finally {
      setMutatingRoomId(null);
    }
  };

  const handleDeleteRoomConfirm = async () => {
    if (!deleteRoom) return;
    setIsDeletingRoom(true);
    setMutatingRoomId(deleteRoom.id);
    try {
      // Deletion relies on DB-level FK cascade from room-linked Vibode tables.
      const { error } = await supabase.from("vibode_rooms").delete().eq("id", deleteRoom.id);
      if (error) throw error;
      setRooms((prev) => prev.filter((candidate) => candidate.id !== deleteRoom.id));
      setDeleteRoom(null);
      showToast("Room deleted.");
    } catch (err) {
      console.error("[MyRooms] delete failed:", err);
      showToast("Could not delete this room.", "error");
    } finally {
      setIsDeletingRoom(false);
      setMutatingRoomId(null);
    }
  };

  const handleRenameFolderStart = (folder: MyRoomsFolder) => {
    setRenameFolder(folder);
    setRenameFolderValue(folder.name);
    setRenameFolderError(null);
  };

  const handleRenameFolderSave = async () => {
    if (!renameFolder) return;
    const nextName = renameFolderValue.trim();
    if (!nextName) {
      setRenameFolderError("Folder name cannot be empty.");
      return;
    }
    if (nextName === renameFolder.name) {
      setRenameFolder(null);
      return;
    }

    setRenameFolderError(null);
    setIsRenamingFolder(true);
    setMutatingFolderId(renameFolder.id);
    try {
      const { data, error } = await supabase
        .from("vibode_room_folders")
        .update({ name: nextName })
        .eq("id", renameFolder.id)
        .select("id,name,created_at,updated_at")
        .single();

      if (error || !data) {
        if (likelyUniqueViolation(error)) {
          setRenameFolderError("A folder with that name already exists.");
          return;
        }
        throw error ?? new Error("Failed to rename folder.");
      }

      const updatedFolder = data as FolderRow;
      setFolders((prev) =>
        prev
          .map((folder) => (folder.id === updatedFolder.id ? { ...folder, name: updatedFolder.name } : folder))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setRooms((prev) =>
        prev.map((room) =>
          room.folder_id === updatedFolder.id ? { ...room, folder_name: updatedFolder.name } : room
        )
      );
      setRenameFolder(null);
      setRenameFolderValue("");
      showToast("Folder renamed.");
    } catch (err) {
      console.error("[MyRooms] rename folder failed:", err);
      setRenameFolderError("Could not rename this folder.");
    } finally {
      setIsRenamingFolder(false);
      setMutatingFolderId(null);
    }
  };

  const handleDeleteFolderConfirm = async () => {
    if (!deleteFolder) return;
    setIsDeletingFolder(true);
    setMutatingFolderId(deleteFolder.id);
    try {
      const deletingFolderId = deleteFolder.id;
      const { error } = await supabase.from("vibode_room_folders").delete().eq("id", deletingFolderId);
      if (error) throw error;

      setFolders((prev) => prev.filter((folder) => folder.id !== deletingFolderId));
      setRooms((prev) =>
        prev.map((room) =>
          room.folder_id === deletingFolderId ? { ...room, folder_id: null, folder_name: null } : room
        )
      );
      if (selectedFolderId === deletingFolderId) {
        setSelectedScope("all");
        setSelectedFolderId(null);
      }
      setDeleteFolder(null);
      showToast("Folder deleted. Rooms moved to All Rooms.");
    } catch (err) {
      console.error("[MyRooms] delete folder failed:", err);
      showToast("Could not delete this folder.", "error");
    } finally {
      setIsDeletingFolder(false);
      setMutatingFolderId(null);
    }
  };

  const mobileScopeValue =
    selectedScope === "folder" && selectedFolderId ? `folder:${selectedFolderId}` : selectedScope;
  const deleteFolderRoomCount = useMemo(() => {
    if (!deleteFolder) return 0;
    return rooms.filter((room) => room.folder_id === deleteFolder.id).length;
  }, [deleteFolder, rooms]);

  if (authLoading) {
    return (
      <MyRoomsTypographyBoundary>
        <main className={myRoomsPageClass}>
          <div className="mx-auto max-w-4xl px-4 py-10">
            <div className="type-body text-ink-secondary">Checking your session...</div>
          </div>
        </main>
      </MyRoomsTypographyBoundary>
    );
  }

  if (!user) {
    return (
      <MyRoomsTypographyBoundary>
        <main className={myRoomsPageClass}>
          <div className="mx-auto max-w-2xl px-4 py-16 text-center">
            <h1 className="type-page-heading text-ink">My Rooms</h1>
            <p className="type-body mt-2 text-ink-secondary">Please sign in to view your saved rooms.</p>
            <Link
              href="/login?next=/my-rooms"
              className={`type-button mt-6 ${vibodeButtonClassName({ variant: "outline", size: "standard" })}`}
            >
              Go to Sign In
            </Link>
          </div>
        </main>
      </MyRoomsTypographyBoundary>
    );
  }

  return (
    <MyRoomsTypographyBoundary>
      <MyRoomsLayout
        sidebar={
          <MyRoomsSidebar
            selectedScope={selectedScope}
            selectedFolderId={selectedFolderId}
            folders={foldersWithCounts}
            totalRoomsCount={rooms.length}
            folderFeatureReady={folderFeatureReady}
            mutatingFolderId={mutatingFolderId}
            onSelectAllRooms={selectAllRooms}
            onSelectRecents={selectRecents}
            onSelectFolder={selectFolder}
            onCreateFolder={() => {
              if (!folderFeatureReady) return;
              setCreateDialogOpen(true);
            }}
            onRenameFolder={handleRenameFolderStart}
            onDeleteFolder={(folder) => setDeleteFolder(folder)}
          />
        }
        header={
          <MyRoomsHeader
            searchQuery={searchQuery}
            sortMode={sortMode}
            folderFeatureReady={folderFeatureReady}
            onSearchChange={setSearchQuery}
            onSortChange={setSortMode}
            onUploadNewPhoto={() => {
              router.push("/editor?newRoom=1");
            }}
            onCreateFolder={() => {
              if (!folderFeatureReady) return;
              setCreateDialogOpen(true);
            }}
            tokenBadge={
              <TokenBalanceBadge
                shellClassName={myRoomsTokenBadgeClass.shell}
                labelClassName={myRoomsTokenBadgeClass.label}
                separatorClassName={myRoomsTokenBadgeClass.separator}
                valueClassName={myRoomsTokenBadgeClass.value}
              />
            }
          />
        }
        contextBar={<MyRoomsContextBar label={contextLabel} count={visibleRooms.length} />}
        grid={
          <>
            <TokenStatusNotice
              className="mt-3"
              showGetMoreTokensCta
              emptyClassName={myRoomsTokenEmptyClass}
              emptyLinkClassName={myRoomsTokenEmptyLinkClass}
              emptyDetailClassName={myRoomsTokenEmptyDetailClass}
              lowClassName={myRoomsTokenLowClass}
              lowLinkClassName={myRoomsTokenLowLinkClass}
            />
            {!folderFeatureReady ? (
              <div className="type-supporting mt-3 rounded-xl border border-warning bg-warning-surface px-3 py-2 text-warning">
                Folders are temporarily unavailable. You can still use All Rooms and Recents.
              </div>
            ) : null}

            <div className="mt-3 space-y-2 lg:hidden">
              <div>
                <label htmlFor="my-rooms-mobile-scope" className="sr-only">
                  Browse scope
                </label>
                <select
                  id="my-rooms-mobile-scope"
                  value={mobileScopeValue}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    if (nextValue === "all") {
                      selectAllRooms();
                      return;
                    }
                    if (nextValue === "recents") {
                      selectRecents();
                      return;
                    }
                    if (nextValue.startsWith("folder:")) {
                      const folderId = nextValue.slice("folder:".length);
                      if (folderId) {
                        selectFolder(folderId);
                      }
                    }
                  }}
                  className={`${myRoomsFieldClass} type-input`}
                >
                  <option value="all">All Rooms</option>
                  <option value="recents">Recents</option>
                  {folderFeatureReady && foldersWithCounts.length > 0 ? (
                    <optgroup label="Folders">
                      {foldersWithCounts.map((folder) => (
                        <option key={folder.id} value={`folder:${folder.id}`}>
                          {folder.name} ({folder.room_count ?? 0})
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                </select>
              </div>
              {selectedScope === "folder" && selectedFolder ? (
                <div className="flex items-center gap-2">
                  <VibodeButton
                    type="button"
                    variant="outline"
                    size="compact"
                    className="type-button-compact"
                    onClick={() => handleRenameFolderStart(selectedFolder)}
                    disabled={isRenamingFolder || isDeletingFolder}
                  >
                    Rename Folder
                  </VibodeButton>
                  <VibodeButton
                    type="button"
                    variant="destructive"
                    size="compact"
                    className="type-button-compact"
                    onClick={() => setDeleteFolder(selectedFolder)}
                    disabled={isRenamingFolder || isDeletingFolder}
                  >
                    Delete Folder
                  </VibodeButton>
                </div>
              ) : null}
            </div>

            <MyRoomsGrid
              rooms={visibleRooms}
              folders={foldersWithCounts}
              isLoading={isLoading}
              emptyState={emptyState}
              mutatingRoomId={mutatingRoomId}
              refreshingRoomIds={refreshingRoomIds}
              onOpenRoom={(room) => {
                void handleOpenRoom(room);
              }}
              onRenameRoom={handleRenameStart}
              onMoveRoom={handleMoveRoom}
              onDeleteRoom={(room) => {
                setDeleteRoom(room);
              }}
              onRefreshThumbnail={(room) => {
                void handleRefreshThumbnail(room);
              }}
            />
          </>
        }
      />

      <CreateFolderDialog
        key={createDialogOpen ? "create-folder-open" : "create-folder-closed"}
        open={createDialogOpen}
        onClose={() => {
          if (isCreatingFolder) return;
          setCreateDialogOpen(false);
          setCreateError(null);
        }}
        onCreate={handleCreateFolder}
        isSaving={isCreatingFolder}
        errorMessage={createError}
      />

      {renameRoom ? (
        <div className={myRoomsDialogScrimClass} role="dialog" aria-modal="true" aria-labelledby="rename-room-title">
          <div className={myRoomsDialogCardClass}>
            <h2 id="rename-room-title" className="type-dialog-heading text-ink">
              Rename room
            </h2>
            <label className="type-input-label mt-3 block text-ink-secondary">Room title</label>
            <input
              autoFocus
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
              maxLength={120}
              className={`type-input mt-1 ${myRoomsFieldClass}`}
            />
            {renameError ? <div className="type-supporting mt-2 text-danger">{renameError}</div> : null}
            <div className="mt-5 flex items-center justify-end gap-2">
              <VibodeButton
                type="button"
                variant="outline"
                size="standard"
                className="type-button"
                onClick={() => {
                  if (isRenamingRoom) return;
                  setRenameRoom(null);
                  setRenameValue("");
                  setRenameError(null);
                }}
                disabled={isRenamingRoom}
              >
                Cancel
              </VibodeButton>
              <VibodeButton
                type="button"
                variant="primary"
                size="standard"
                className="type-button"
                onClick={() => {
                  void handleRenameSave();
                }}
                disabled={isRenamingRoom || renameValue.trim().length === 0}
              >
                {isRenamingRoom ? "Saving..." : "Save"}
              </VibodeButton>
            </div>
          </div>
        </div>
      ) : null}

      {renameFolder ? (
        <div className={myRoomsDialogScrimClass} role="dialog" aria-modal="true" aria-labelledby="rename-folder-title">
          <div className={myRoomsDialogCardClass}>
            <h2 id="rename-folder-title" className="type-dialog-heading text-ink">
              Rename folder
            </h2>
            <label className="type-input-label mt-3 block text-ink-secondary">Folder name</label>
            <input
              autoFocus
              value={renameFolderValue}
              onChange={(event) => setRenameFolderValue(event.target.value)}
              maxLength={120}
              className={`type-input mt-1 ${myRoomsFieldClass}`}
            />
            {renameFolderError ? <div className="type-supporting mt-2 text-danger">{renameFolderError}</div> : null}
            <div className="mt-5 flex items-center justify-end gap-2">
              <VibodeButton
                type="button"
                variant="outline"
                size="standard"
                className="type-button"
                onClick={() => {
                  if (isRenamingFolder) return;
                  setRenameFolder(null);
                  setRenameFolderValue("");
                  setRenameFolderError(null);
                }}
                disabled={isRenamingFolder}
              >
                Cancel
              </VibodeButton>
              <VibodeButton
                type="button"
                variant="primary"
                size="standard"
                className="type-button"
                onClick={() => {
                  void handleRenameFolderSave();
                }}
                disabled={isRenamingFolder || renameFolderValue.trim().length === 0}
              >
                {isRenamingFolder ? "Saving..." : "Save"}
              </VibodeButton>
            </div>
          </div>
        </div>
      ) : null}

      {deleteRoom ? (
        <div className={myRoomsDialogScrimClass} role="dialog" aria-modal="true" aria-labelledby="delete-room-title">
          <div className={myRoomsDialogCardClass}>
            <h2 id="delete-room-title" className="type-dialog-heading text-ink">
              Delete room
            </h2>
            <p className="type-supporting mt-2 text-ink-secondary">
              Delete &quot;{deleteRoom.title}&quot;? This removes the room and its generated history.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <VibodeButton
                type="button"
                variant="outline"
                size="standard"
                className="type-button"
                onClick={() => {
                  if (isDeletingRoom) return;
                  setDeleteRoom(null);
                }}
                disabled={isDeletingRoom}
              >
                Cancel
              </VibodeButton>
              <VibodeButton
                type="button"
                variant="destructive"
                size="standard"
                className="type-button"
                onClick={() => {
                  void handleDeleteRoomConfirm();
                }}
                disabled={isDeletingRoom}
              >
                {isDeletingRoom ? "Deleting..." : "Delete room"}
              </VibodeButton>
            </div>
          </div>
        </div>
      ) : null}

      {deleteFolder ? (
        <div className={myRoomsDialogScrimClass} role="dialog" aria-modal="true" aria-labelledby="delete-folder-title">
          <div className={myRoomsDialogCardClass}>
            <h2 id="delete-folder-title" className="type-dialog-heading text-ink">
              Delete folder
            </h2>
            <p className="type-supporting mt-2 text-ink-secondary">
              Delete &quot;{deleteFolder.name}&quot;? {deleteFolderRoomCount}{" "}
              {deleteFolderRoomCount === 1 ? "room will" : "rooms will"} stay in your library and be moved to
              &quot;No folder.&quot;
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <VibodeButton
                type="button"
                variant="outline"
                size="standard"
                className="type-button"
                onClick={() => {
                  if (isDeletingFolder) return;
                  setDeleteFolder(null);
                }}
                disabled={isDeletingFolder}
              >
                Cancel
              </VibodeButton>
              <VibodeButton
                type="button"
                variant="destructive"
                size="standard"
                className="type-button"
                onClick={() => {
                  void handleDeleteFolderConfirm();
                }}
                disabled={isDeletingFolder}
              >
                {isDeletingFolder ? "Deleting..." : "Delete folder"}
              </VibodeButton>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="scheme-light fixed bottom-4 right-4 z-50">
          <div
            className={
              "max-w-sm rounded-xl border px-4 py-3 shadow-lg " +
              (toast.type === "error"
                ? "border-danger bg-danger/10 text-danger"
                : "border-line bg-canvas text-ink")
            }
          >
            <div className="flex items-start gap-3">
              <div className="type-supporting flex-1">{toast.message}</div>
              <VibodeIconButton
                label="Dismiss"
                size="compact"
                variant="tertiary"
                onClick={() => {
                  if (toastTimeoutRef.current !== null) {
                    window.clearTimeout(toastTimeoutRef.current);
                    toastTimeoutRef.current = null;
                  }
                  setToast(null);
                }}
              >
                x
              </VibodeIconButton>
            </div>
          </div>
        </div>
      ) : null}
    </MyRoomsTypographyBoundary>
  );
}
