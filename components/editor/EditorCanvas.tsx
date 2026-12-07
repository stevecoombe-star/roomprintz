// components/editor/EditorCanvas.tsx
"use client";

import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Stage,
  Layer,
  Rect,
  Transformer,
  Group,
  Circle,
  Line,
  Text,
  Image as KonvaImage,
} from "react-konva";
import type Konva from "konva";
import useImage from "use-image";
import { useEditorStore, type FurnitureNode } from "@/stores/editorStore";
import { MOCK_COLLECTIONS } from "@/data/mockCollections";
import { computeOverlappingNodeIds } from "@/lib/collisionV1";
import { EDITOR_RETAIL_CANVAS_MATTE } from "@/lib/editor/retail-canvas-matte";

type DragFurniturePayload = {
  skuId: string;
  label?: string;
};

const DND_MIME = "application/x-roomprintz-furniture";
const REMOVE_MARK_STAGE_RADIUS = 18;
const SWAP_MARK_STAGE_RADIUS = 18;
const ROTATE_MARK_STAGE_RADIUS = 18;
const PASTE_TO_PLACE_PULSE_DURATION_MS = 560;
const PASTE_TO_PLACE_MENU_OFFSET_PX = 12;
const PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX = 8;
const PASTE_TO_PLACE_BOTTOM_SAFE_AREA_PX = 72;
const PASTE_TO_PLACE_MENU_ESTIMATED_WIDTH_PX = 220;
const PASTE_TO_PLACE_MENU_ESTIMATED_HEIGHT_PX = 132;
const PASTE_TO_PLACE_MENU_WITH_PREVIEW_ESTIMATED_HEIGHT_PX = 238;
const PASTE_TO_PLACE_PROGRESS_CARD_ESTIMATED_HEIGHT_PX = 120;
type VisualMode = "blueprint" | "thumbnails";
type SilhouetteKind = "sofa" | "chair" | "table" | "lamp" | "bed" | "rug";
type ActiveTool = ReturnType<typeof useEditorStore.getState>["ui"]["activeTool"];
type PasteToPlaceStatus = "reading" | "preparing" | "placing";
type PasteToPlaceMenuState = {
  xNorm: number;
  yNorm: number;
  anchorCssX: number;
  anchorCssY: number;
  anchorX?: number;
  anchorY?: number;
} | null;
export type PasteToPlaceProgressOperationView = {
  operationId: number;
  anchor: NonNullable<PasteToPlaceMenuState>;
  previewUrl: string | null;
  mode: "place_here" | "swap_item" | "auto_place";
  status: PasteToPlaceStatus | "cancelling" | "settling" | null;
  isLoading: boolean;
  isCancelling: boolean;
  canCancel: boolean;
};
type PlacementLayerNode = {
  id: string;
  thumbnailUrl: string | null;
  sourceImageUrl: string;
  x: number;
  y: number;
  isVisible?: boolean | null;
  metadata?: {
    placementIntent?: "user_directed" | "model_decided";
    placementSource?:
      | "clipboard"
      | "product_url"
      | "swap"
      | "my_furniture"
      | "model_vision_inferred"
      | "user_adjusted";
    ownership?: "user" | "vibode";
    confidence?: number | null;
  } | null;
};
type PlacementLayerDragState = {
  nodeId: string;
  startedAsSuggested: boolean;
};
type RemoveModeOverlayTarget = {
  key: string;
  label: string;
  xNorm: number;
  yNorm: number;
  confidence?: number | null;
};
type RemoveModeManualMarker = {
  id: string;
  xNorm: number;
  yNorm: number;
  createdAt?: number;
};
const PASTE_TO_PLACE_PROGRESS_COPY: Record<PasteToPlaceStatus, string> = {
  reading: "Reading your copied image...",
  preparing: "Getting it ready...",
  placing: "Placing it in your room...",
};

function formatSourceHostLabel(value: string): string {
  return value.replace(/^www\./i, "").toLowerCase();
}

type VibodeDebugWindow = Window & {
  __VIBODE_DEBUG_ROOM_OPEN__?: boolean;
};

function isRoomOpenDebugEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return (window as VibodeDebugWindow).__VIBODE_DEBUG_ROOM_OPEN__ === true;
}

function logEditorCanvas(event: string, payload?: Record<string, unknown>) {
  if (!isRoomOpenDebugEnabled()) return;
  if (payload) {
    console.log("[editor-canvas]", event, payload);
    return;
  }
  console.log("[editor-canvas]", event);
}

const SILHOUETTE_FILL = "#f8fafc";
const SILHOUETTES: Record<SilhouetteKind, string> = {
  sofa: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><g fill="${SILHOUETTE_FILL}"><rect x="8" y="26" width="84" height="26" rx="8"/><rect x="4" y="18" width="20" height="30" rx="6"/><rect x="76" y="18" width="20" height="30" rx="6"/><rect x="24" y="8" width="52" height="20" rx="8"/></g></svg>`,
  chair: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><g fill="${SILHOUETTE_FILL}"><rect x="22" y="24" width="56" height="22" rx="6"/><rect x="30" y="8" width="40" height="18" rx="6"/><rect x="24" y="44" width="8" height="12"/><rect x="68" y="44" width="8" height="12"/></g></svg>`,
  table: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><g fill="${SILHOUETTE_FILL}"><rect x="10" y="14" width="80" height="14" rx="4"/><rect x="16" y="28" width="8" height="24"/><rect x="76" y="28" width="8" height="24"/><rect x="40" y="28" width="8" height="24"/><rect x="52" y="28" width="8" height="24"/></g></svg>`,
  lamp: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><g fill="${SILHOUETTE_FILL}"><rect x="46" y="22" width="8" height="22"/><rect x="40" y="44" width="20" height="6" rx="3"/><path d="M25 22h50l-10-16H35z"/></g></svg>`,
  bed: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><g fill="${SILHOUETTE_FILL}"><rect x="10" y="22" width="80" height="26" rx="6"/><rect x="14" y="16" width="22" height="10" rx="4"/><rect x="64" y="16" width="22" height="10" rx="4"/><rect x="10" y="48" width="6" height="8"/><rect x="84" y="48" width="6" height="8"/></g></svg>`,
  rug: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><rect x="12" y="12" width="76" height="36" rx="10" fill="${SILHOUETTE_FILL}"/></svg>`,
};
const silhouetteImageCache = new Map<SilhouetteKind, HTMLImageElement>();

function svgToImage(svg: string) {
  const img = new Image();
  img.src = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  return img;
}

function getSilhouetteImage(kind: SilhouetteKind) {
  const cached = silhouetteImageCache.get(kind);
  if (cached) return cached;
  const svg = SILHOUETTES[kind] ?? SILHOUETTES.table;
  const img = svgToImage(svg);
  silhouetteImageCache.set(kind, img);
  return img;
}

function inferSilhouetteKind(node: FurnitureNode): SilhouetteKind {
  const sku = (node.skuId || "").toLowerCase();
  if (sku.includes("sofa")) return "sofa";
  if (sku.includes("chair")) return "chair";
  if (sku.includes("table") || sku.includes("coffee") || sku.includes("dining")) return "table";
  if (sku.includes("lamp")) return "lamp";
  if (sku.includes("bed")) return "bed";
  if (sku.includes("rug")) return "rug";
  return "table";
}

function useSilhouetteImage(kind: SilhouetteKind) {
  const [, forceRefresh] = useState(0);
  const image = getSilhouetteImage(kind);

  useEffect(() => {
    if (image.complete) return;

    let canceled = false;
    const onLoad = () => {
      if (!canceled) forceRefresh((v) => v + 1);
    };
    image.addEventListener("load", onLoad);
    return () => {
      canceled = true;
      image.removeEventListener("load", onLoad);
    };
  }, [image]);

  return image.complete ? image : null;
}

function SilhouetteLayer({
  kind,
  x,
  y,
  width,
  height,
  opacity,
}: {
  kind: SilhouetteKind;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
}) {
  const image = useSilhouetteImage(kind);
  if (!image) return null;

  return (
    <KonvaImage
      image={image}
      x={x}
      y={y}
      width={width}
      height={height}
      opacity={opacity}
      listening={false}
    />
  );
}

const failedThumbnailUrls = new Set<string>();

function ThumbnailLayer({
  url,
  x,
  y,
  width,
  height,
  opacity,
}: {
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
}) {
  const skipLoad = failedThumbnailUrls.has(url);
  const [image, status] = useImage(skipLoad ? "" : url, "anonymous");

  useEffect(() => {
    if (!image || skipLoad) return;
    const onError = () => {
      failedThumbnailUrls.add(url);
    };
    image.addEventListener("error", onError);
    return () => {
      image.removeEventListener("error", onError);
    };
  }, [image, skipLoad, url]);

  if (skipLoad || status === "failed") return null;
  if (!image || width <= 0 || height <= 0) return null;

  const scale = Math.min(width / image.width, height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  const dx = x + (width - w) / 2;
  const dy = y + (height - h) / 2;

  return (
    <KonvaImage
      image={image}
      x={dx}
      y={dy}
      width={w}
      height={h}
      opacity={opacity}
      listening={false}
    />
  );
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

type StageViewport = {
  imageStageX: number;
  imageStageY: number;
  scale: number;
};

function imageToStagePoint(pt: { x: number; y: number }, vp: StageViewport) {
  return {
    x: vp.imageStageX + pt.x * vp.scale,
    y: vp.imageStageY + pt.y * vp.scale,
  };
}

function getValidAspectRatio(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return value;
}

function findSkuById(skuId: string) {
  for (const c of MOCK_COLLECTIONS) {
    const sku = c.catalog[skuId];
    if (sku) return sku;
  }
  return null;
}

export function EditorCanvas({
  className,
  canvasMatte = "legacy",
  onRequestSwap,
  pasteToPlaceMenuState = null,
  onOpenPasteToPlaceMenu,
  onPasteToPlaceChoosePlaceHere,
  onPasteToPlaceChooseMyFurnitureAdd,
  pasteToPlaceAwaitingPasteMessage = null,
  pasteToPlaceProductDisplayName = null,
  pasteToPlaceProductSupplier = null,
  pasteToPlaceProductSourceUrl = null,
  onPasteToPlaceChooseSwap,
  onPasteToPlaceChooseAutoPlace,
  onPasteToPlaceRefreshCopiedItem,
  onDismissPasteToPlaceMenu,
  pasteToPlaceMenuPreviewUrl = null,
  isPasteToPlaceMyFurnitureMultiSelect = false,
  pasteToPlaceMyFurnitureSelectionCount = 0,
  pasteToPlaceMyFurnitureSelectedPreviewUrls = [],
  isMyFurnitureLoading = false,
  isPasteToPlaceMenuPreviewLoading = false,
  pasteToPlaceProgressCardState = null,
  pasteToPlaceProgressCardPreviewUrl = null,
  isPasteToPlaceProgressCardLoading = false,
  pasteToPlaceProgressOperations = [],
  onCancelPasteToPlaceGeneration,
  isPasteToPlaceCancelling = false,
  isPasteToPlaceSettling = false,
  isPasteToPlaceRefreshInteractionLocked = false,
  markupVisible = true,
  visualMode = "blueprint",
  imageUrl,
  frameAspectRatio = null,
  placeholderImageUrl = null,
  showPlaceholder = false,
  finalImageReady = true,
  isHydratingRoom = false,
  suppressEmptyCanvasHint = false,
  pasteToPlaceStatus = null,
  removeMarkerPosition = null,
  removeMarkerTargetingActive = false,
  rotateMarkerPosition = null,
  rotateMarkerTargetingActive = false,
  onPlaceRemoveMarker,
  onClearRemoveMarker,
  onPlaceRotateMarker,
  onClearRotateMarker,
  furnitureLayerEnabled = false,
  onToggleFurnitureLayer,
  keyboardShortcutsBlocked = false,
  placementLayerNodes = [],
  onMovePlacementLayerNodeLocal,
  onCommitPlacementLayerNodeMove,
  onDeletePlacementLayerNode,
  onPlacementLayerDragStateChange,
  removeModeEnabled = false,
  removeModeTargets = [],
  selectedRemoveModeTargetKeys = [],
  onToggleRemoveModeTarget,
  onMoveRemoveModeTarget,
  removeModeManualMarkers = [],
  onPlaceRemoveModeManualMarker,
  onMoveRemoveModeManualMarker,
  onRemoveRemoveModeManualMarker,
}: {
  className?: string;
  canvasMatte?: "legacy" | "retail";
  onRequestSwap?: (id: string) => void;
  pasteToPlaceMenuState?: PasteToPlaceMenuState;
  onOpenPasteToPlaceMenu?: (state: NonNullable<PasteToPlaceMenuState>) => void;
  onPasteToPlaceChoosePlaceHere?: () => void;
  onPasteToPlaceChooseMyFurnitureAdd?: () => void;
  pasteToPlaceAwaitingPasteMessage?: string | null;
  pasteToPlaceProductUrlInput?: string;
  onPasteToPlaceProductUrlInputChange?: (value: string) => void;
  onPasteToPlaceSubmitProductUrl?: () => void;
  isPasteToPlaceProductUrlPreparing?: boolean;
  pasteToPlaceProductDisplayName?: string | null;
  pasteToPlaceProductSupplier?: string | null;
  pasteToPlaceProductSourceUrl?: string | null;
  onPasteToPlaceChooseSwap?: () => void;
  onPasteToPlaceChooseAutoPlace?: () => void;
  onPasteToPlaceRefreshCopiedItem?: () => void;
  onDismissPasteToPlaceMenu?: () => void;
  pasteToPlaceMenuPreviewUrl?: string | null;
  isPasteToPlaceMyFurnitureMultiSelect?: boolean;
  pasteToPlaceMyFurnitureSelectionCount?: number;
  pasteToPlaceMyFurnitureSelectedPreviewUrls?: string[];
  isMyFurnitureLoading?: boolean;
  isPasteToPlaceMenuPreviewLoading?: boolean;
  pasteToPlaceProgressCardState?: PasteToPlaceMenuState;
  pasteToPlaceProgressCardPreviewUrl?: string | null;
  isPasteToPlaceProgressCardLoading?: boolean;
  pasteToPlaceProgressOperations?: PasteToPlaceProgressOperationView[];
  onCancelPasteToPlaceGeneration?: () => void;
  isPasteToPlaceCancelling?: boolean;
  isPasteToPlaceSettling?: boolean;
  isPasteToPlaceRefreshInteractionLocked?: boolean;
  markupVisible?: boolean;
  visualMode?: VisualMode;
  imageUrl?: string | null;
  frameAspectRatio?: number | null;
  placeholderImageUrl?: string | null;
  showPlaceholder?: boolean;
  finalImageReady?: boolean;
  isHydratingRoom?: boolean;
  suppressEmptyCanvasHint?: boolean;
  pasteToPlaceStatus?: PasteToPlaceStatus | null;
  removeMarkerPosition?: { xNorm: number; yNorm: number } | null;
  removeMarkerTargetingActive?: boolean;
  rotateMarkerPosition?: { xNorm: number; yNorm: number } | null;
  rotateMarkerTargetingActive?: boolean;
  onPlaceRemoveMarker?: (marker: { xNorm: number; yNorm: number }) => void;
  onClearRemoveMarker?: () => void;
  onPlaceRotateMarker?: (marker: { xNorm: number; yNorm: number }) => void;
  onClearRotateMarker?: () => void;
  furnitureLayerEnabled?: boolean;
  onToggleFurnitureLayer?: () => void;
  keyboardShortcutsBlocked?: boolean;
  placementLayerNodes?: PlacementLayerNode[];
  onMovePlacementLayerNodeLocal?: (id: string, xNorm: number, yNorm: number) => void;
  onCommitPlacementLayerNodeMove?: (args: {
    id: string;
    xNorm: number;
    yNorm: number;
    previousXNorm: number;
    previousYNorm: number;
  }) => void | Promise<void>;
  onDeletePlacementLayerNode?: (id: string) => void | Promise<void>;
  onPlacementLayerDragStateChange?: (state: PlacementLayerDragState | null) => void;
  removeModeEnabled?: boolean;
  removeModeTargets?: RemoveModeOverlayTarget[];
  selectedRemoveModeTargetKeys?: string[];
  onToggleRemoveModeTarget?: (key: string) => void;
  onMoveRemoveModeTarget?: (key: string, xNorm: number, yNorm: number) => void;
  removeModeManualMarkers?: RemoveModeManualMarker[];
  onPlaceRemoveModeManualMarker?: (marker: { xNorm: number; yNorm: number }) => void;
  onMoveRemoveModeManualMarker?: (id: string, xNorm: number, yNorm: number) => void;
  onRemoveRemoveModeManualMarker?: (id: string) => void;
}) {
  const instanceId = useId();
  const pasteToPlaceHelpTooltipId = `${instanceId}-ptp-help-tooltip`;
  const outerShellRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const baseImageUrl = useEditorStore((s) => s.scene.baseImageUrl);
  const canvasImageUrl = imageUrl ?? baseImageUrl;
  const nodes = useEditorStore((s) => s.scene.nodes);
  const removeMarks = useEditorStore((s) => s.scene.removeMarks ?? []);
  const swapMarks = useEditorStore((s) => s.scene.swapMarks ?? []);
  const selectedNodeId = useEditorStore((s) => s.ui.selectedNodeId);
  const selectedRemoveMarkId = useEditorStore((s) => s.ui.selectedRemoveMarkId);
  const selectedSwapMarkId = useEditorStore((s) => s.ui.selectedSwapMarkId);
  const activeTool: ActiveTool = useEditorStore((s) => s.ui.activeTool);

  const viewport = useEditorStore((s) => s.viewport);
  const calibration = useEditorStore((s) => s.scene.calibration);
  const ppf = useEditorStore((s) => s.scene.calibration?.ppf);

  const setViewport = useEditorStore((s) => s.setViewport);

  const selectNode = useEditorStore((s) => s.selectNode);
  const addNode = useEditorStore((s) => s.addNode);
  const updateNodeTransform = useEditorStore((s) => s.updateNodeTransform);
  const deleteNode = useEditorStore((s) => s.deleteNode);

  const toggleDelete = useEditorStore((s) => s.toggleDelete);
  const setPendingSwap = useEditorStore((s) => s.setPendingSwap);

  const clearCalibrationDraft = useEditorStore((s) => s.clearCalibrationDraft);
  const setCalibrationPoint = useEditorStore((s) => s.setCalibrationPoint);
  const selectRemoveMark = useEditorStore((s) => s.selectRemoveMark);
  const addRemoveMark = useEditorStore((s) => s.addRemoveMark);
  const updateRemoveMark = useEditorStore((s) => s.updateRemoveMark);
  const removeRemoveMark = useEditorStore((s) => s.removeRemoveMark);
  const selectSwapMark = useEditorStore((s) => s.selectSwapMark);
  const addSwapMark = useEditorStore((s) => s.addSwapMark);
  const updateSwapMark = useEditorStore((s) => s.updateSwapMark);
  const removeSwapMark = useEditorStore((s) => s.removeSwapMark);

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredPlacementLayerNodeId, setHoveredPlacementLayerNodeId] = useState<string | null>(null);
  const [selectedPlacementLayerNodeId, setSelectedPlacementLayerNodeId] = useState<string | null>(null);
  const [draggingPlacementLayerNodeId, setDraggingPlacementLayerNodeId] = useState<string | null>(null);
  const [pasteToPlacePulse, setPasteToPlacePulse] = useState<{ x: number; y: number } | null>(
    null
  );
  const placementLayerDragStateRef = useRef<{
    id: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startNormX: number;
    startNormY: number;
    currentNormX: number;
    currentNormY: number;
    didMove: boolean;
  } | null>(null);
  const placementLayerDragCleanupRef = useRef<(() => void) | null>(null);
  const pasteToPlaceMenuRef = useRef<HTMLDivElement | null>(null);
  const [isEditorInteractionContextActive, setIsEditorInteractionContextActive] = useState(false);
  const [pasteToPlaceMenuMeasuredSize, setPasteToPlaceMenuMeasuredSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({
    w: 800,
    h: 600,
  });
  const explicitFrameAspectRatio = getValidAspectRatio(frameAspectRatio);
  const shouldRenderPlaceholder = Boolean(placeholderImageUrl) && showPlaceholder;
  const isFinalLayerVisible = finalImageReady || (!isHydratingRoom && !showPlaceholder);
  const pinnedPlaceholderFrameSize = useMemo(() => {
    if (!explicitFrameAspectRatio) return null;
    let nextW = stageSize.w;
    let nextH = Math.round(nextW / explicitFrameAspectRatio);
    if (nextH > stageSize.h) {
      nextH = stageSize.h;
      nextW = Math.round(nextH * explicitFrameAspectRatio);
    }
    return {
      w: Math.max(1, nextW),
      h: Math.max(1, nextH),
    };
  }, [explicitFrameAspectRatio, stageSize.h, stageSize.w]);
  const shouldUsePinnedPlaceholderShell =
    shouldRenderPlaceholder && Boolean(pinnedPlaceholderFrameSize);
  const pinnedPlaceholderAspectRatio =
    shouldUsePinnedPlaceholderShell && explicitFrameAspectRatio
      ? explicitFrameAspectRatio
      : undefined;

  const [img, imageStatus] = useImage(canvasImageUrl ?? "", "anonymous");
  const [displayImage, setDisplayImage] = useState<HTMLImageElement | null>(null);
  const [displayImageUrl, setDisplayImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (canvasImageUrl) return;
    const timeoutId = window.setTimeout(() => {
      setDisplayImage(null);
      setDisplayImageUrl(null);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [canvasImageUrl]);

  useEffect(() => {
    if (!canvasImageUrl) return;
    if (imageStatus !== "loaded" || !img) return;
    const timeoutId = window.setTimeout(() => {
      setDisplayImage(img);
      setDisplayImageUrl(canvasImageUrl);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [canvasImageUrl, imageStatus, img]);

  useEffect(() => {
    if (!canvasImageUrl) return;
    logEditorCanvas("image-load-start", {
      instanceId,
      canvasImageUrl,
    });
  }, [canvasImageUrl, instanceId]);

  useEffect(() => {
    if (!canvasImageUrl) return;
    if (imageStatus === "loaded" && img) {
      logEditorCanvas("image-load-success", {
        instanceId,
        canvasImageUrl,
        naturalWidth: img.width,
        naturalHeight: img.height,
      });
      return;
    }
    if (imageStatus === "failed") {
      logEditorCanvas("image-load-failed", {
        instanceId,
        canvasImageUrl,
      });
    }
  }, [canvasImageUrl, imageStatus, img, instanceId]);

  const fit = useMemo(() => {
    if (!displayImage) return { x: 0, y: 0, w: stageSize.w, h: stageSize.h, scale: 1 };

    const iw = displayImage.width;
    const ih = displayImage.height;

    const s = Math.min(stageSize.w / iw, stageSize.h / ih);
    const w = iw * s;
    const h = ih * s;
    const x = (stageSize.w - w) / 2;
    const y = (stageSize.h - h) / 2;

    return { x, y, w, h, scale: s };
  }, [displayImage, stageSize.w, stageSize.h]);

  // Publish viewport mapping so Freeze can convert Stage coords -> Image pixel coords
  useEffect(() => {
    if (!displayImage) {
      setViewport(undefined);
      return;
    }

    setViewport({
      imageStageX: fit.x,
      imageStageY: fit.y,
      imageStageW: fit.w,
      imageStageH: fit.h,
      scale: fit.scale, // stage_px per image_px
      imageNaturalW: displayImage.width,
      imageNaturalH: displayImage.height,
    });
  }, [displayImage, fit.x, fit.y, fit.w, fit.h, fit.scale, setViewport]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const overlappingNodeIds = useMemo(() => {
    if (!viewport || nodes.length < 2) return new Set<string>();
    return computeOverlappingNodeIds(nodes, viewport);
  }, [nodes, viewport]);
  const pasteToPlaceProgressMessage = pasteToPlaceStatus
    ? PASTE_TO_PLACE_PROGRESS_COPY[pasteToPlaceStatus]
    : null;
  const pasteToPlaceMenuEstimatedHeight = pasteToPlaceMenuPreviewUrl
    ? PASTE_TO_PLACE_MENU_WITH_PREVIEW_ESTIMATED_HEIGHT_PX
    : PASTE_TO_PLACE_MENU_ESTIMATED_HEIGHT_PX;
  const shouldRenderMyFurnitureMultiSelectPreview =
    isPasteToPlaceMyFurnitureMultiSelect && pasteToPlaceMyFurnitureSelectionCount > 1;
  const myFurnitureMultiSelectPreviewUrls = shouldRenderMyFurnitureMultiSelectPreview
    ? Array.from(
        new Set(
          (pasteToPlaceMyFurnitureSelectedPreviewUrls ?? []).filter(
            (previewUrl): previewUrl is string =>
              typeof previewUrl === "string" && previewUrl.trim().length > 0
          )
        )
      ).slice(0, 3)
    : [];
  const shouldRenderSinglePreview =
    !shouldRenderMyFurnitureMultiSelectPreview &&
    (Boolean(pasteToPlaceMenuPreviewUrl) || isPasteToPlaceMenuPreviewLoading);
  const shouldShowRefreshCopiedItemButton =
    Boolean(pasteToPlaceMenuPreviewUrl) || shouldRenderMyFurnitureMultiSelectPreview;
  const isPasteToPlaceActionLocked =
    isPasteToPlaceSettling || isPasteToPlaceRefreshInteractionLocked;
  const getPasteToPlaceProgressCardPositionForAnchor = useCallback(
    (anchor: NonNullable<PasteToPlaceMenuState>) => {
      if (viewport) {
        const { anchorX, anchorY } = anchor;
        if (
          typeof anchorX === "number" &&
          Number.isFinite(anchorX) &&
          typeof anchorY === "number" &&
          Number.isFinite(anchorY) &&
          viewport.imageNaturalW > 0 &&
          viewport.imageNaturalH > 0
        ) {
          const imgPt = {
            x: clamp(anchorX, 0, 1) * viewport.imageNaturalW,
            y: clamp(anchorY, 0, 1) * viewport.imageNaturalH,
          };
          const projectedAnchor = imageToStagePoint(imgPt, viewport);
          return {
            left: projectedAnchor.x,
            top: projectedAnchor.y,
            centerOnAnchor: true,
          } as const;
        }
      }
      const requestedLeft = anchor.anchorCssX + PASTE_TO_PLACE_MENU_OFFSET_PX;
      const requestedTop = anchor.anchorCssY + PASTE_TO_PLACE_MENU_OFFSET_PX;
      const maxLeft = Math.max(
        PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX,
        stageSize.w - PASTE_TO_PLACE_MENU_ESTIMATED_WIDTH_PX - PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX
      );
      const maxTop = Math.max(
        PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX,
        stageSize.h -
          PASTE_TO_PLACE_PROGRESS_CARD_ESTIMATED_HEIGHT_PX -
          PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX
      );
      return {
        left: clamp(requestedLeft, PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX, maxLeft),
        top: clamp(requestedTop, PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX, maxTop),
        centerOnAnchor: false,
      } as const;
    },
    [stageSize.h, stageSize.w, viewport]
  );
  useLayoutEffect(() => {
    if (!pasteToPlaceMenuState) {
      const frameId = window.requestAnimationFrame(() => {
        setPasteToPlaceMenuMeasuredSize(null);
      });
      return () => window.cancelAnimationFrame(frameId);
    }

    const menuEl = pasteToPlaceMenuRef.current;
    if (!menuEl) return;

    const updateMeasuredSize = () => {
      const rect = menuEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      setPasteToPlaceMenuMeasuredSize((prev) => {
        const nextWidth = Math.ceil(rect.width);
        const nextHeight = Math.ceil(rect.height);
        if (prev && prev.width === nextWidth && prev.height === nextHeight) return prev;
        return { width: nextWidth, height: nextHeight };
      });
    };

    updateMeasuredSize();
    const resizeObserver = new ResizeObserver(updateMeasuredSize);
    resizeObserver.observe(menuEl);

    return () => resizeObserver.disconnect();
  }, [pasteToPlaceMenuState]);
  const clampedPasteToPlaceMenuPosition = useMemo(() => {
    if (!pasteToPlaceMenuState) return null;

    const requestedLeft = pasteToPlaceMenuState.anchorCssX + PASTE_TO_PLACE_MENU_OFFSET_PX;
    const requestedTop = pasteToPlaceMenuState.anchorCssY + PASTE_TO_PLACE_MENU_OFFSET_PX;
    const menuWidth = pasteToPlaceMenuMeasuredSize?.width ?? PASTE_TO_PLACE_MENU_ESTIMATED_WIDTH_PX;
    const menuHeight = pasteToPlaceMenuMeasuredSize?.height ?? pasteToPlaceMenuEstimatedHeight;

    const maxLeft = Math.max(
      PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX,
      stageSize.w - menuWidth - PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX
    );
    const maxTop = Math.max(
      PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX,
      stageSize.h -
        menuHeight -
        PASTE_TO_PLACE_BOTTOM_SAFE_AREA_PX -
        PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX
    );

    return {
      left: clamp(requestedLeft, PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX, maxLeft),
      top: clamp(requestedTop, PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX, maxTop),
    };
  }, [
    pasteToPlaceMenuEstimatedHeight,
    pasteToPlaceMenuMeasuredSize?.height,
    pasteToPlaceMenuMeasuredSize?.width,
    pasteToPlaceMenuState,
    stageSize.h,
    stageSize.w,
  ]);
  const clampedPasteToPlaceProgressCardPosition = useMemo(() => {
    if (!pasteToPlaceProgressCardState) return null;

    const requestedLeft = pasteToPlaceProgressCardState.anchorCssX + PASTE_TO_PLACE_MENU_OFFSET_PX;
    const requestedTop = pasteToPlaceProgressCardState.anchorCssY + PASTE_TO_PLACE_MENU_OFFSET_PX;
    const maxLeft = Math.max(
      PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX,
      stageSize.w - PASTE_TO_PLACE_MENU_ESTIMATED_WIDTH_PX - PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX
    );
    const maxTop = Math.max(
      PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX,
      stageSize.h -
        PASTE_TO_PLACE_PROGRESS_CARD_ESTIMATED_HEIGHT_PX -
        PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX
    );
    return {
      left: clamp(requestedLeft, PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX, maxLeft),
      top: clamp(requestedTop, PASTE_TO_PLACE_MENU_EDGE_GUTTER_PX, maxTop),
    };
  }, [pasteToPlaceProgressCardState, stageSize.h, stageSize.w]);
  const projectedPasteToPlaceProgressCardAnchor = useMemo(() => {
    if (!pasteToPlaceProgressCardState || !viewport) return null;

    const { anchorX, anchorY } = pasteToPlaceProgressCardState;
    if (
      typeof anchorX !== "number" ||
      !Number.isFinite(anchorX) ||
      typeof anchorY !== "number" ||
      !Number.isFinite(anchorY)
    ) {
      return null;
    }

    if (viewport.imageNaturalW <= 0 || viewport.imageNaturalH <= 0) return null;
    const imgPt = {
      x: clamp(anchorX, 0, 1) * viewport.imageNaturalW,
      y: clamp(anchorY, 0, 1) * viewport.imageNaturalH,
    };
    return imageToStagePoint(imgPt, viewport);
  }, [pasteToPlaceProgressCardState, viewport]);
  const pasteToPlaceProgressCardPosition = useMemo(() => {
    if (!pasteToPlaceProgressCardState) return null;
    if (projectedPasteToPlaceProgressCardAnchor) {
      return {
        left: projectedPasteToPlaceProgressCardAnchor.x,
        top: projectedPasteToPlaceProgressCardAnchor.y,
        centerOnAnchor: true,
      };
    }

    return {
      left:
        clampedPasteToPlaceProgressCardPosition?.left ??
        pasteToPlaceProgressCardState.anchorCssX + PASTE_TO_PLACE_MENU_OFFSET_PX,
      top:
        clampedPasteToPlaceProgressCardPosition?.top ??
        pasteToPlaceProgressCardState.anchorCssY + PASTE_TO_PLACE_MENU_OFFSET_PX,
      centerOnAnchor: false,
    };
  }, [
    clampedPasteToPlaceProgressCardPosition,
    pasteToPlaceProgressCardState,
    projectedPasteToPlaceProgressCardAnchor,
  ]);
  const removeMarkerStagePoint = useMemo(() => {
    if (!viewport || !removeMarkerPosition) return null;
    const imagePoint = {
      x: clamp(removeMarkerPosition.xNorm, 0, 1) * viewport.imageNaturalW,
      y: clamp(removeMarkerPosition.yNorm, 0, 1) * viewport.imageNaturalH,
    };
    return imageToStagePoint(imagePoint, viewport);
  }, [removeMarkerPosition, viewport]);
  const rotateMarkerStagePoint = useMemo(() => {
    if (!viewport || !rotateMarkerPosition) return null;
    const imagePoint = {
      x: clamp(rotateMarkerPosition.xNorm, 0, 1) * viewport.imageNaturalW,
      y: clamp(rotateMarkerPosition.yNorm, 0, 1) * viewport.imageNaturalH,
    };
    return imageToStagePoint(imagePoint, viewport);
  }, [rotateMarkerPosition, viewport]);
  const projectedPlacementLayerNodes = useMemo(() => {
    if (!furnitureLayerEnabled || !viewport || placementLayerNodes.length === 0) return [];
    const next: Array<PlacementLayerNode & { stageX: number; stageY: number }> = [];
    for (const node of placementLayerNodes) {
      if (!node?.id || node.isVisible === false) continue;
      const xNorm = Number.isFinite(node.x) ? clamp(node.x, 0, 1) : null;
      const yNorm = Number.isFinite(node.y) ? clamp(node.y, 0, 1) : null;
      if (xNorm === null || yNorm === null) continue;
      const imagePoint = {
        x: xNorm * viewport.imageNaturalW,
        y: yNorm * viewport.imageNaturalH,
      };
      const stagePoint = imageToStagePoint(imagePoint, viewport);
      next.push({
        ...node,
        stageX: stagePoint.x,
        stageY: stagePoint.y,
      });
    }
    return next;
  }, [furnitureLayerEnabled, placementLayerNodes, viewport]);
  const projectedRemoveModeTargets = useMemo(() => {
    if (!removeModeEnabled || !viewport || removeModeTargets.length === 0) return [];
    const next: Array<RemoveModeOverlayTarget & { stageX: number; stageY: number }> = [];
    for (const target of removeModeTargets) {
      if (!target?.key || !target?.label) continue;
      const xNorm = Number.isFinite(target.xNorm) ? clamp(target.xNorm, 0, 1) : null;
      const yNorm = Number.isFinite(target.yNorm) ? clamp(target.yNorm, 0, 1) : null;
      if (xNorm === null || yNorm === null) continue;
      const imagePoint = {
        x: xNorm * viewport.imageNaturalW,
        y: yNorm * viewport.imageNaturalH,
      };
      const stagePoint = imageToStagePoint(imagePoint, viewport);
      next.push({
        ...target,
        stageX: stagePoint.x,
        stageY: stagePoint.y,
      });
    }
    return next;
  }, [removeModeEnabled, removeModeTargets, viewport]);
  const projectedRemoveModeManualMarkers = useMemo(() => {
    if (!removeModeEnabled || !viewport || removeModeManualMarkers.length === 0) return [];
    const next: Array<RemoveModeManualMarker & { stageX: number; stageY: number }> = [];
    for (const marker of removeModeManualMarkers) {
      if (!marker?.id) continue;
      const xNorm = Number.isFinite(marker.xNorm) ? clamp(marker.xNorm, 0, 1) : null;
      const yNorm = Number.isFinite(marker.yNorm) ? clamp(marker.yNorm, 0, 1) : null;
      if (xNorm === null || yNorm === null) continue;
      const imagePoint = {
        x: xNorm * viewport.imageNaturalW,
        y: yNorm * viewport.imageNaturalH,
      };
      const stagePoint = imageToStagePoint(imagePoint, viewport);
      next.push({
        ...marker,
        stageX: stagePoint.x,
        stageY: stagePoint.y,
      });
    }
    return next;
  }, [removeModeEnabled, removeModeManualMarkers, viewport]);

  const transformerRef = useRef<Konva.Transformer | null>(null);
  const selectedNodeRef = useRef<Konva.Group | null>(null);

  // Stage geometry is always full canvas. Room-open pinning only affects the placeholder shell.
  useEffect(() => {
    const el = outerShellRef.current;
    if (!el) return;

    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (!cr) return;
      const outerW = Math.max(1, Math.floor(cr.width));
      const outerH = Math.max(1, Math.floor(cr.height));
      setStageSize({
        w: outerW,
        h: outerH,
      });
    });

    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Attach transformer to selected node (locked if marked for delete, and locked in calibrate mode)
  useEffect(() => {
    const tr = transformerRef.current;
    const node = selectedNodeRef.current;
    if (!tr) return;

    const selected = nodes.find((x) => x.id === selectedNodeId);

    if (
      activeTool === "calibrate" ||
      activeTool === "remove" ||
      activeTool === "swap" ||
      activeTool === "rotate" ||
      removeMarkerTargetingActive ||
      rotateMarkerTargetingActive ||
      !node ||
      selected?.status === "markedForDelete"
    ) {
      tr.nodes([]);
      tr.getLayer()?.batchDraw();
      return;
    }

    tr.nodes([node]);
    tr.getLayer()?.batchDraw();
  }, [activeTool, nodes, removeMarkerTargetingActive, rotateMarkerTargetingActive, selectedNodeId]);

  // Keyboard shortcuts
  // Delete clears active marks, then falls back to legacy node toggles.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const target = e.target;
        if (target instanceof HTMLElement) {
          const isTextInputTarget =
            target.closest("input, textarea, select, [contenteditable='true']") !== null ||
            target.isContentEditable;
          if (isTextInputTarget) return;
        }
        if (selectedPlacementLayerNodeId) {
          if (draggingPlacementLayerNodeId) return;
          setSelectedPlacementLayerNodeId(null);
          return;
        }
        if (pasteToPlaceMenuState && onDismissPasteToPlaceMenu) {
          onDismissPasteToPlaceMenu();
          return;
        }
        if (selectedSwapMarkId) {
          selectSwapMark(null);
          return;
        }
        if (selectedRemoveMarkId) {
          selectRemoveMark(null);
          return;
        }
        selectNode(null);
        return;
      }

      const isSpaceKey = e.code === "Space" || e.key === " " || e.key === "Spacebar";
      if (isSpaceKey) {
        const target = e.target;
        if (target instanceof HTMLElement) {
          const isTextInputTarget =
            target.closest("input, textarea, select, [contenteditable='true']") !== null ||
            target.isContentEditable;
          if (isTextInputTarget) return;
        }
        if (e.repeat) return;
        if (!isEditorInteractionContextActive) return;
        if (keyboardShortcutsBlocked || pasteToPlaceMenuState) return;
        if (draggingPlacementLayerNodeId) return;
        if (!onToggleFurnitureLayer) return;
        e.preventDefault();
        onToggleFurnitureLayer();
        return;
      }

      const isDeleteKey = e.key === "Backspace" || e.key === "Delete";
      if (isDeleteKey && removeMarkerPosition && onClearRemoveMarker) {
        e.preventDefault();
        onClearRemoveMarker();
        return;
      }
      if (isDeleteKey && rotateMarkerPosition && onClearRotateMarker) {
        e.preventDefault();
        onClearRotateMarker();
        return;
      }

      if (selectedSwapMarkId && isDeleteKey) {
        e.preventDefault();
        removeSwapMark(selectedSwapMarkId);
        return;
      }

      if (selectedRemoveMarkId && isDeleteKey) {
        e.preventDefault();
        removeRemoveMark(selectedRemoveMarkId);
        return;
      }

      if (
        isDeleteKey &&
        selectedNodeId &&
        activeTool !== "calibrate"
      ) {
        toggleDelete(selectedNodeId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeTool,
    removeRemoveMark,
    removeMarkerPosition,
    removeSwapMark,
    rotateMarkerPosition,
    selectNode,
    selectRemoveMark,
    selectSwapMark,
    selectedNodeId,
    selectedRemoveMarkId,
    selectedSwapMarkId,
    onClearRemoveMarker,
    onClearRotateMarker,
    pasteToPlaceMenuState,
    onDismissPasteToPlaceMenu,
    draggingPlacementLayerNodeId,
    isEditorInteractionContextActive,
    keyboardShortcutsBlocked,
    onToggleFurnitureLayer,
    selectedPlacementLayerNodeId,
    toggleDelete,
  ]);

  function stagePointerToImage(
    stage: Konva.Stage,
    vp: NonNullable<typeof viewport>
  ) {
    const p = stage.getPointerPosition();
    if (!p) return null;
    const x = (p.x - vp.imageStageX) / vp.scale;
    const y = (p.y - vp.imageStageY) / vp.scale;
    return { x, y };
  }

  function eventPointerToContainerCss(
    evt: MouseEvent | TouchEvent,
    containerEl: HTMLDivElement
  ) {
    const rect = containerEl.getBoundingClientRect();
    const touchEvt = evt as TouchEvent;
    const touch = touchEvt.touches?.[0] ?? touchEvt.changedTouches?.[0];
    if (touch) {
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    }
    const mouseEvt = evt as MouseEvent;
    return {
      x: mouseEvt.clientX - rect.left,
      y: mouseEvt.clientY - rect.top,
    };
  }

  function isInsideImage(
    ptImg: { x: number; y: number },
    vp: NonNullable<typeof viewport>
  ) {
    return (
      ptImg.x >= 0 &&
      ptImg.y >= 0 &&
      ptImg.x <= vp.imageNaturalW &&
      ptImg.y <= vp.imageNaturalH
    );
  }

  function clampToImage(
    ptImg: { x: number; y: number },
    vp: NonNullable<typeof viewport>
  ) {
    return {
      x: clamp(ptImg.x, 0, vp.imageNaturalW),
      y: clamp(ptImg.y, 0, vp.imageNaturalH),
    };
  }

  function imageToStage(
    pt: { x: number; y: number },
    vp: NonNullable<typeof viewport>
  ) {
    return imageToStagePoint(pt, vp);
  }

  function stageToImage(
    pt: { x: number; y: number },
    vp: NonNullable<typeof viewport>
  ) {
    return {
      x: (pt.x - vp.imageStageX) / vp.scale,
      y: (pt.y - vp.imageStageY) / vp.scale,
    };
  }

  function imageToNormalized(
    pt: { x: number; y: number },
    vp: NonNullable<typeof viewport>
  ) {
    return {
      x: vp.imageNaturalW > 0 ? clamp(pt.x / vp.imageNaturalW, 0, 1) : 0,
      y: vp.imageNaturalH > 0 ? clamp(pt.y / vp.imageNaturalH, 0, 1) : 0,
    };
  }

  const calP1 = calibration?.draft?.p1;
  const calP2 = calibration?.draft?.p2;

  const preview = useMemo(() => {
    if (!calP1 || !calP2) return null;
    const feet = calibration?.draft?.realFeet ?? 0;

    const dx = calP2.x - calP1.x;
    const dy = calP2.y - calP1.y;
    const distPx = Math.sqrt(dx * dx + dy * dy);

    const ppfPreview = feet > 0 ? distPx / feet : null;

    return { distPx, feet, ppf: ppfPreview };
  }, [calP1, calP2, calibration?.draft?.realFeet]);

  useEffect(() => {
    if (!pasteToPlacePulse) return;
    const timeoutId = window.setTimeout(() => {
      setPasteToPlacePulse(null);
    }, PASTE_TO_PLACE_PULSE_DURATION_MS);
    return () => window.clearTimeout(timeoutId);
  }, [pasteToPlacePulse]);

  useEffect(() => {
    if (furnitureLayerEnabled) return;
    placementLayerDragCleanupRef.current?.();
    placementLayerDragCleanupRef.current = null;
    placementLayerDragStateRef.current = null;
    onPlacementLayerDragStateChange?.(null);
    const timeoutId = window.setTimeout(() => {
      setDraggingPlacementLayerNodeId(null);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [furnitureLayerEnabled, onPlacementLayerDragStateChange]);

  useEffect(() => {
    const updateInteractionContext = (target: EventTarget | null) => {
      const containerEl = containerRef.current;
      if (!containerEl || !(target instanceof Node)) {
        setIsEditorInteractionContextActive(false);
        return;
      }
      setIsEditorInteractionContextActive(containerEl.contains(target));
    };
    const onPointerDownCapture = (event: PointerEvent) => {
      updateInteractionContext(event.target);
    };
    const onFocusInCapture = (event: FocusEvent) => {
      updateInteractionContext(event.target);
    };
    window.addEventListener("pointerdown", onPointerDownCapture, true);
    window.addEventListener("focusin", onFocusInCapture, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDownCapture, true);
      window.removeEventListener("focusin", onFocusInCapture, true);
    };
  }, []);

  useEffect(
    () => () => {
      placementLayerDragCleanupRef.current?.();
      placementLayerDragCleanupRef.current = null;
      placementLayerDragStateRef.current = null;
      setDraggingPlacementLayerNodeId(null);
      onPlacementLayerDragStateChange?.(null);
    },
    [onPlacementLayerDragStateChange]
  );

  const handleStagePointerDown = async (
    e: Konva.KonvaEventObject<MouseEvent | TouchEvent>
  ) => {
    const stage = e.target.getStage();
    if (!stage) return;

    // Calibration tool intercepts clicks
    if (activeTool === "calibrate") {
      if (!viewport) return;

      const imgPt0 = stagePointerToImage(stage, viewport);
      if (!imgPt0) return;

      // Ignore clicks outside the base image bounds
      if (!isInsideImage(imgPt0, viewport)) return;

      const imgPt = clampToImage(imgPt0, viewport);

      // Point picking logic:
      // click1: set p1
      // click2: set p2
      // click3: start over (new p1)
      if (!calP1) {
        setCalibrationPoint(1, imgPt);
      } else if (calP1 && !calP2) {
        setCalibrationPoint(2, imgPt);
      } else {
        clearCalibrationDraft();
        setCalibrationPoint(1, imgPt);
      }
      return;
    }

    // Remove tool: place red X mark on image
    if (activeTool === "remove") {
      if (!viewport) return;
      if (e.target !== stage) return;

      const imgPt0 = stagePointerToImage(stage, viewport);
      if (!imgPt0) return;

      if (!isInsideImage(imgPt0, viewport)) return;

      const imgPt = clampToImage(imgPt0, viewport);
      const rImage = REMOVE_MARK_STAGE_RADIUS / viewport.scale;
      addRemoveMark(imgPt, rImage);
      return;
    }

    // Swap tool: place swap mark on image
    if (activeTool === "swap") {
      if (!viewport) return;
      if (e.target !== stage) return;

      const imgPt0 = stagePointerToImage(stage, viewport);
      if (!imgPt0) return;

      if (!isInsideImage(imgPt0, viewport)) return;

      const imgPt = clampToImage(imgPt0, viewport);
      addSwapMark(imgPt);
      return;
    }

    if (removeMarkerTargetingActive) {
      if (!viewport) return;
      const imgPt0 = stagePointerToImage(stage, viewport);
      if (!imgPt0 || !isInsideImage(imgPt0, viewport)) return;
      const imgPt = clampToImage(imgPt0, viewport);
      const marker = imageToNormalized(imgPt, viewport);
      onPlaceRemoveMarker?.({ xNorm: marker.x, yNorm: marker.y });
      return;
    }
    if (rotateMarkerTargetingActive) {
      if (!viewport) return;
      const imgPt0 = stagePointerToImage(stage, viewport);
      if (!imgPt0 || !isInsideImage(imgPt0, viewport)) return;
      const imgPt = clampToImage(imgPt0, viewport);
      const marker = imageToNormalized(imgPt, viewport);
      onPlaceRotateMarker?.({ xNorm: marker.x, yNorm: marker.y });
      return;
    }
    if (removeModeEnabled) {
      if (!viewport) return;
      if (e.target !== stage) return;
      const imgPt0 = stagePointerToImage(stage, viewport);
      if (!imgPt0 || !isInsideImage(imgPt0, viewport)) return;
      const imgPt = clampToImage(imgPt0, viewport);
      const marker = imageToNormalized(imgPt, viewport);
      onPlaceRemoveModeManualMarker?.({ xNorm: marker.x, yNorm: marker.y });
      return;
    }

    const clickedOnEmpty = e.target === stage;
    if (clickedOnEmpty && selectedPlacementLayerNodeId) {
      setSelectedPlacementLayerNodeId(null);
    }
    if (clickedOnEmpty && isPasteToPlaceSettling) {
      console.info("[Paste-to-Place][settling] Place blocked because settling", {
        context: "canvas_open_menu",
      });
    }
    if (clickedOnEmpty && viewport && onOpenPasteToPlaceMenu && !isPasteToPlaceSettling) {
      const imgPt0 = stagePointerToImage(stage, viewport);
      if (imgPt0 && isInsideImage(imgPt0, viewport)) {
        const imgPt = clampToImage(imgPt0, viewport);
        const ptNorm = imageToNormalized(imgPt, viewport);
        const containerEl = containerRef.current;
        if (containerEl) {
          const pointerCssPt = eventPointerToContainerCss(e.evt, containerEl);
          setPasteToPlacePulse(pointerCssPt);

          onOpenPasteToPlaceMenu({
            xNorm: ptNorm.x,
            yNorm: ptNorm.y,
            anchorCssX: pointerCssPt.x,
            anchorCssY: pointerCssPt.y,
            anchorX: ptNorm.x,
            anchorY: ptNorm.y,
          });

          return;
        }

        // Fallback path if container ref is temporarily unavailable.
        const pulseStagePt = imageToStage(imgPt, viewport);
        setPasteToPlacePulse(pulseStagePt);
        onOpenPasteToPlaceMenu({
          xNorm: ptNorm.x,
          yNorm: ptNorm.y,
          anchorCssX: pulseStagePt.x,
          anchorCssY: pulseStagePt.y,
          anchorX: ptNorm.x,
          anchorY: ptNorm.y,
        });
        return;
      }
    }
    if (clickedOnEmpty) selectNode(null);
  };

  const handlePlacementLayerMarkerPointerDown = (
    node: PlacementLayerNode,
    event: React.PointerEvent<HTMLButtonElement>
  ) => {
    if (!furnitureLayerEnabled || !viewport) return;
    event.preventDefault();
    event.stopPropagation();
    setSelectedPlacementLayerNodeId(node.id);
    setDraggingPlacementLayerNodeId(node.id);
    const startedAsSuggested =
      node.metadata?.ownership === "vibode" &&
      node.metadata?.placementSource === "model_vision_inferred";
    onPlacementLayerDragStateChange?.({
      nodeId: node.id,
      startedAsSuggested,
    });
    const pointerId = event.pointerId;
    const markerEl = event.currentTarget;
    markerEl.setPointerCapture?.(pointerId);
    placementLayerDragCleanupRef.current?.();
    placementLayerDragCleanupRef.current = null;
    const startNormX = Number.isFinite(node.x) ? clamp(node.x, 0, 1) : 0;
    const startNormY = Number.isFinite(node.y) ? clamp(node.y, 0, 1) : 0;
    placementLayerDragStateRef.current = {
      id: node.id,
      pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startNormX,
      startNormY,
      currentNormX: startNormX,
      currentNormY: startNormY,
      didMove: false,
    };
    const clearListeners = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      markerEl.removeEventListener("lostpointercapture", handleLostPointerCapture);
      placementLayerDragCleanupRef.current = null;
    };
    const handlePointerMove = (moveEvent: PointerEvent) => {
      const drag = placementLayerDragStateRef.current;
      if (!drag || moveEvent.pointerId !== drag.pointerId || !viewport) return;
      const deltaX = moveEvent.clientX - drag.startClientX;
      const deltaY = moveEvent.clientY - drag.startClientY;
      if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) {
        drag.didMove = true;
      }
      const denomX = viewport.imageNaturalW * viewport.scale;
      const denomY = viewport.imageNaturalH * viewport.scale;
      if (denomX <= 0 || denomY <= 0) return;
      const nextX = clamp(drag.startNormX + deltaX / denomX, 0, 1);
      const nextY = clamp(drag.startNormY + deltaY / denomY, 0, 1);
      drag.currentNormX = nextX;
      drag.currentNormY = nextY;
      onMovePlacementLayerNodeLocal?.(drag.id, nextX, nextY);
    };
    const handlePointerUp = (upEvent: PointerEvent) => {
      const drag = placementLayerDragStateRef.current;
      if (!drag || upEvent.pointerId !== drag.pointerId) return;
      clearListeners();
      try {
        markerEl.releasePointerCapture?.(pointerId);
      } catch {
        // no-op
      }
      placementLayerDragStateRef.current = null;
      setDraggingPlacementLayerNodeId((current) => (current === drag.id ? null : current));
      onPlacementLayerDragStateChange?.(null);
      if (!drag.didMove) return;
      void onCommitPlacementLayerNodeMove?.({
        id: drag.id,
        xNorm: drag.currentNormX,
        yNorm: drag.currentNormY,
        previousXNorm: drag.startNormX,
        previousYNorm: drag.startNormY,
      });
    };
    const handleLostPointerCapture = (lostEvent: PointerEvent) => {
      const drag = placementLayerDragStateRef.current;
      if (!drag || lostEvent.pointerId !== drag.pointerId) return;
      clearListeners();
      placementLayerDragStateRef.current = null;
      setDraggingPlacementLayerNodeId((current) => (current === drag.id ? null : current));
      onPlacementLayerDragStateChange?.(null);
    };
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    markerEl.addEventListener("lostpointercapture", handleLostPointerCapture);
    placementLayerDragCleanupRef.current = clearListeners;
  };

  const shouldInterceptForMarkerTargeting =
    removeMarkerTargetingActive ||
    rotateMarkerTargetingActive;

  return (
    <div className={className}>
      <div ref={outerShellRef} className="relative h-full w-full">
        <div
          ref={containerRef}
          data-editor-canvas-matte={canvasMatte}
          className={
            canvasMatte === "retail"
              ? "absolute inset-0 overflow-hidden bg-canvas-warm"
              : "absolute inset-0 overflow-hidden bg-neutral-950"
          }
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
          }}
          onDrop={(e) => {
            e.preventDefault();

            // Do not allow dropping furniture while calibrating or in remove mode
            if (
              activeTool === "calibrate" ||
              activeTool === "remove" ||
              activeTool === "swap" ||
              activeTool === "rotate"
            ) {
              return;
            }

            const raw = e.dataTransfer.getData(DND_MIME);
            if (!raw) return;

            let payload: DragFurniturePayload | null = null;
            try {
              payload = JSON.parse(raw) as DragFurniturePayload;
            } catch {
              return;
            }
            if (!payload?.skuId) return;

            const sku = findSkuById(payload.skuId);
            if (!sku) return;

            const el = containerRef.current;
            if (!el) return;

            const rect = el.getBoundingClientRect();
            const dropX = e.clientX - rect.left;
            const dropY = e.clientY - rect.top;

            // Scale-aware drag defaults:
            // NOTE: ppf is in IMAGE px/ft, but nodes live in STAGE px.
            // Convert to stage px/ft using viewport.scale (stage_px per image_px).
            const stagePpf = ppf && viewport ? ppf * viewport.scale : null;

            const derivedW =
              stagePpf && sku.realWidthFt
                ? Math.round(sku.realWidthFt * stagePpf)
                : sku.defaultPxWidth;

            const derivedH =
              stagePpf && sku.realDepthFt
                ? Math.round(sku.realDepthFt * stagePpf)
                : sku.defaultPxHeight;

            addNode({
              skuId: sku.skuId,
              label: sku.label,
              status: "active",
              zIndex: 9999, // store will normalize zIndex; this is just a hint
              transform: {
                x: Math.max(0, dropX - derivedW / 2),
                y: Math.max(0, dropY - derivedH / 2),
                width: derivedW,
                height: derivedH,
                rotation: 0,
              },
            });
          }}
        >
          <div className="relative h-full w-full">
          {shouldRenderPlaceholder && placeholderImageUrl && (
            <div
              className={`pointer-events-none absolute inset-0 z-0 transition-opacity duration-200 ease-out ${
                finalImageReady ? "opacity-0" : "opacity-100"
              }`}
            >
              <div
                className={
                  canvasMatte === "retail"
                    ? "absolute inset-0 bg-canvas-warm"
                    : "absolute inset-0 bg-neutral-900"
                }
              />
              <div
                className={
                  shouldUsePinnedPlaceholderShell
                    ? canvasMatte === "retail"
                      ? "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden bg-canvas-warm"
                      : "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden bg-neutral-950"
                    : canvasMatte === "retail"
                      ? "absolute inset-0 overflow-hidden bg-canvas-warm"
                      : "absolute inset-0 overflow-hidden bg-neutral-950"
                }
                style={{
                  width: shouldUsePinnedPlaceholderShell ? pinnedPlaceholderFrameSize?.w : "100%",
                  height: shouldUsePinnedPlaceholderShell ? pinnedPlaceholderFrameSize?.h : "100%",
                  aspectRatio: pinnedPlaceholderAspectRatio,
                }}
              >
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- placeholder layer uses runtime room image URL with controlled blur/object-fit behavior */}
                  <img
                    src={placeholderImageUrl}
                    alt=""
                    className="h-full w-full object-contain blur-lg saturate-75 opacity-80"
                    draggable={false}
                  />
                </>
              </div>
              <div className="absolute inset-0 bg-neutral-950/35" />
            </div>
          )}

          <div
            className={`relative z-10 h-full w-full transition-opacity duration-200 ease-out ${
              isFinalLayerVisible ? "opacity-100" : "opacity-0"
            }`}
          >
            <Stage
              width={stageSize.w}
              height={stageSize.h}
              onMouseDown={handleStagePointerDown}
              onTap={handleStagePointerDown}
            >
        <Layer>
          {/* Matte */}
          <Rect
            x={0}
            y={0}
            width={stageSize.w}
            height={stageSize.h}
            fill={canvasMatte === "retail" ? EDITOR_RETAIL_CANVAS_MATTE : "#0a0a0a"}
            listening={false}
          />

          {/* Base image (scaled to fit) */}
          {displayImage ? (
            <KonvaImage
              image={displayImage}
              x={fit.x}
              y={fit.y}
              width={fit.w}
              height={fit.h}
              opacity={canvasImageUrl && displayImageUrl !== canvasImageUrl ? 0.96 : 1}
              listening={false}
            />
          ) : !suppressEmptyCanvasHint ? (
            <Text
              text="Upload a photo to create your new room"
              x={24}
              y={24}
              fontSize={14}
              fill="#9ca3af"
              listening={false}
            />
          ) : null}

          {/* Calibration overlay (image-anchored) */}
          {activeTool === "calibrate" && viewport && calP1 && (
            <Group>
              {(() => {
                const p1s = imageToStage(calP1, viewport);
                const p2s = calP2 ? imageToStage(calP2, viewport) : null;

                return (
                  <>
                    {/* Point 1 */}
                    <Circle x={p1s.x} y={p1s.y} radius={6} fill="#dc2626" />
                    <Circle
                      x={p1s.x}
                      y={p1s.y}
                      radius={12}
                      stroke="#dc2626"
                      strokeWidth={2}
                    />

                    {/* Point 2 + line */}
                    {p2s && (
                      <>
                        <Circle x={p2s.x} y={p2s.y} radius={6} fill="#dc2626" />
                        <Circle
                          x={p2s.x}
                          y={p2s.y}
                          radius={12}
                          stroke="#dc2626"
                          strokeWidth={2}
                        />
                        <Line
                          points={[p1s.x, p1s.y, p2s.x, p2s.y]}
                          stroke="#dc2626"
                          strokeWidth={3}
                          lineCap="round"
                        />

                        {/* Inline label near midpoint */}
                        {preview && (
                          <Group
                            x={(p1s.x + p2s.x) / 2 + 8}
                            y={(p1s.y + p2s.y) / 2 - 10}
                          >
                            <Rect
                              width={170}
                              height={18}
                              fill="#111827"
                              opacity={0.85}
                              cornerRadius={6}
                            />
                            <Text
                              text={`${preview.distPx.toFixed(0)}px • ${preview.feet.toFixed(
                                2
                              )}ft • ${
                                preview.ppf ? preview.ppf.toFixed(2) : "—"
                              } px/ft`}
                              x={8}
                              y={4}
                              fontSize={10}
                              fill="#e5e7eb"
                              listening={false}
                            />
                          </Group>
                        )}
                      </>
                    )}

                    {/* Hint text */}
                    <Text
                      text={calP2 ? "Press Apply to set scale" : "Click point 2"}
                      x={viewport.imageStageX + 12}
                      y={viewport.imageStageY + 12}
                      fontSize={12}
                      fill="#e5e7eb"
                      listening={false}
                    />
                  </>
                );
              })()}
            </Group>
          )}

          {/* Remove marks (red X) overlay */}
          {viewport && removeMarks.length > 0 && (
            <Group>
              {removeMarks.map((m) => {
                const center = imageToStage({ x: m.x, y: m.y }, viewport);
                const rStage = m.r * viewport.scale;
                const x1 = -rStage;
                const y1 = -rStage;
                const x2 = rStage;
                const y2 = rStage;
                const isSelected = m.id === selectedRemoveMarkId;
                const commitDragPoint = (stageX: number, stageY: number) => {
                  const imgPt = clampToImage(stageToImage({ x: stageX, y: stageY }, viewport), viewport);
                  updateRemoveMark(m.id, imgPt);
                };
                return (
                  <Group
                    key={m.id}
                    x={center.x}
                    y={center.y}
                    draggable={activeTool === "remove"}
                    dragBoundFunc={(pos) => {
                      const imgPt = clampToImage(stageToImage(pos, viewport), viewport);
                      return imageToStage(imgPt, viewport);
                    }}
                    onMouseDown={(e) => {
                      e.cancelBubble = true;
                    }}
                    onTouchStart={(e) => {
                      e.cancelBubble = true;
                    }}
                    onClick={(e) => {
                      e.cancelBubble = true;
                      if (activeTool !== "remove") return;
                      if (e.evt.altKey || e.evt.metaKey) {
                        removeRemoveMark(m.id);
                        return;
                      }
                      selectRemoveMark(m.id);
                    }}
                    onTap={(e) => {
                      e.cancelBubble = true;
                      if (activeTool !== "remove") return;
                      selectRemoveMark(m.id);
                    }}
                    onDragEnd={(e) => {
                      if (activeTool !== "remove") return;
                      const pos = e.target.getAbsolutePosition();
                      commitDragPoint(pos.x, pos.y);
                    }}
                  >
                    {isSelected && (
                      <Circle
                        x={0}
                        y={0}
                        radius={rStage + 4}
                        stroke="#fca5a5"
                        strokeWidth={Math.max(1.5, 2 * viewport.scale)}
                      />
                    )}
                    <Line
                      points={[x1, y1, x2, y2]}
                      stroke="#dc2626"
                      strokeWidth={Math.max(2, 3 * viewport.scale)}
                      lineCap="round"
                    />
                    <Line
                      points={[x1, y2, x2, y1]}
                      stroke="#dc2626"
                      strokeWidth={Math.max(2, 3 * viewport.scale)}
                      lineCap="round"
                    />
                    {m.labelIndex != null && m.labelIndex > 0 && (
                      <Text
                        x={rStage + 4}
                        y={-8}
                        text={String(m.labelIndex)}
                        fontSize={Math.max(10, 12 * viewport.scale)}
                        fill="#dc2626"
                      />
                    )}
                  </Group>
                );
              })}
            </Group>
          )}
          {removeMarkerStagePoint && (
            <Group x={removeMarkerStagePoint.x} y={removeMarkerStagePoint.y} listening={false}>
              <Circle radius={11} fill="#dc2626" stroke="#fee2e2" strokeWidth={1.5} />
              <Line
                points={[-5, -5, 5, 5]}
                stroke="#fff"
                strokeWidth={2.5}
                lineCap="round"
              />
              <Line
                points={[-5, 5, 5, -5]}
                stroke="#fff"
                strokeWidth={2.5}
                lineCap="round"
              />
            </Group>
          )}

          {/* Swap marks overlay */}
          {viewport && swapMarks.length > 0 && (
            <Group>
              {swapMarks.map((m) => {
                const center = imageToStage(
                  { x: m.ptImage.x, y: m.ptImage.y },
                  viewport
                );
                const isSelected = m.id === selectedSwapMarkId;
                const hasReplacement = !!m.replacement;
                const commitDragPoint = (stageX: number, stageY: number) => {
                  const imgPt = clampToImage(
                    stageToImage({ x: stageX, y: stageY }, viewport),
                    viewport
                  );
                  updateSwapMark(m.id, imgPt);
                };

                return (
                  <Group
                    key={m.id}
                    x={center.x}
                    y={center.y}
                    draggable={activeTool === "swap"}
                    dragBoundFunc={(pos) => {
                      const imgPt = clampToImage(stageToImage(pos, viewport), viewport);
                      return imageToStage(imgPt, viewport);
                    }}
                    onMouseDown={(e) => {
                      e.cancelBubble = true;
                    }}
                    onTouchStart={(e) => {
                      e.cancelBubble = true;
                    }}
                    onClick={(e) => {
                      e.cancelBubble = true;
                      if (activeTool !== "swap") return;
                      selectSwapMark(m.id);
                    }}
                    onTap={(e) => {
                      e.cancelBubble = true;
                      if (activeTool !== "swap") return;
                      selectSwapMark(m.id);
                    }}
                    onDragEnd={(e) => {
                      if (activeTool !== "swap") return;
                      const pos = e.target.getAbsolutePosition();
                      commitDragPoint(pos.x, pos.y);
                    }}
                  >
                    {isSelected && (
                      <Circle
                        x={0}
                        y={0}
                        radius={SWAP_MARK_STAGE_RADIUS + 4}
                        stroke="#93c5fd"
                        strokeWidth={2}
                      />
                    )}
                    <Circle
                      x={0}
                      y={0}
                      radius={SWAP_MARK_STAGE_RADIUS}
                      fill={hasReplacement ? "#2563eb" : "rgba(17, 24, 39, 0.35)"}
                      stroke={hasReplacement ? "#dbeafe" : "#bfdbfe"}
                      strokeWidth={2}
                      dash={hasReplacement ? undefined : [4, 3]}
                      shadowColor="#000"
                      shadowBlur={6}
                      shadowOpacity={0.35}
                    />
                    <Text
                      x={-6}
                      y={-8}
                      text={hasReplacement ? "⇄" : "?"}
                      fontSize={14}
                      fontStyle="bold"
                      fill="#f8fafc"
                      listening={false}
                    />
                  </Group>
                );
              })}
            </Group>
          )}

          {rotateMarkerStagePoint && (
            <Group x={rotateMarkerStagePoint.x} y={rotateMarkerStagePoint.y} listening={false}>
              <Circle
                radius={ROTATE_MARK_STAGE_RADIUS}
                fill="rgba(76, 29, 149, 0.35)"
                stroke="#c4b5fd"
                strokeWidth={2}
              />
              <Text
                x={-5}
                y={-8}
                text="R"
                fontSize={13}
                fontStyle="bold"
                fill="#ede9fe"
                listening={false}
              />
            </Group>
          )}

          {/* Render nodes in z-order */}
          {[...nodes]
            .sort((a, b) => a.zIndex - b.zIndex)
            .map((n) => {
              if (n.skuId === "__remove_marker__") return null;
              const isSelected = n.id === selectedNodeId;
              const isHovered = hoveredId === n.id;
              const isCalibrate = activeTool === "calibrate";
              const showBadges = markupVisible && (isSelected || isHovered) && !isCalibrate;
              const showLegacyNodeBadges = showBadges && !removeMarkerTargetingActive;

              const t = n.transform;
              const cx = t.width / 2;
              const cy = t.height / 2;
              const padding = Math.max(4, Math.min(12, Math.min(t.width, t.height) * 0.08));
              const innerW = t.width - padding * 2;
              const innerH = t.height - padding * 2;
              const canRenderVisuals = innerW > 6 && innerH > 6;
              const kind = inferSilhouetteKind(n);
              const thumbnailUrl = n.imageUrl;
              const resolvedThumbnailUrl =
                thumbnailUrl?.includes("ikea.com") && thumbnailUrl
                  ? `/api/img?url=${encodeURIComponent(thumbnailUrl)}`
                  : thumbnailUrl;
              const showThumbnail =
                !!resolvedThumbnailUrl &&
                (visualMode === "thumbnails" ||
                  (visualMode === "blueprint" && (isHovered || isSelected)));
              const thumbnailOpacity = visualMode === "thumbnails" ? 0.35 : 0.4;
              const silhouetteOpacity =
                visualMode === "thumbnails" ? 0.06 : showThumbnail ? 0.1 : 0.2;
              const baseFillOpacity =
                visualMode === "blueprint" ? (isSelected ? 0.82 : 0.7) : 1;
              const nodeOpacity = n.status === "markedForDelete" ? 0.35 : baseFillOpacity;

              return (
                <Group
                  key={n.id}
                  ref={isSelected ? selectedNodeRef : undefined}
                  x={t.x + cx}
                  y={t.y + cy}
                  rotation={t.rotation}
                  offsetX={cx}
                  offsetY={cy}
                  draggable={
                    activeTool !== "calibrate" && n.status !== "markedForDelete"
                  }
                  onMouseEnter={() => setHoveredId(n.id)}
                  onMouseLeave={() =>
                    setHoveredId((cur) => (cur === n.id ? null : cur))
                  }
                  onClick={(e) => {
                    if (activeTool === "calibrate") return;
                    if (shouldInterceptForMarkerTargeting) {
                      e.cancelBubble = true;
                      return;
                    }
                    selectNode(n.id);
                  }}
                  onTap={(e) => {
                    if (activeTool === "calibrate") return;
                    if (shouldInterceptForMarkerTargeting) {
                      e.cancelBubble = true;
                      return;
                    }
                    selectNode(n.id);
                  }}
                  onDragEnd={(e) => {
                    if (activeTool === "calibrate") return;
                    const node = e.target as Konva.Group;
                    updateNodeTransform(n.id, {
                      x: node.x() - t.width / 2,
                      y: node.y() - t.height / 2,
                    });
                  }}
                  onTransformEnd={(e) => {
                    if (activeTool === "calibrate") return;

                    const node = e.target as Konva.Group;

                    const scaleX = node.scaleX();
                    const scaleY = node.scaleY();

                    // Prevent compounding transforms
                    node.scaleX(1);
                    node.scaleY(1);

                    const newW = Math.max(20, t.width * scaleX);
                    const newH = Math.max(20, t.height * scaleY);

                    updateNodeTransform(n.id, {
                      x: node.x() - newW / 2,
                      y: node.y() - newH / 2,
                      rotation: node.rotation(),
                      width: newW,
                      height: newH,
                    });
                  }}
                >
                  <Rect
                    x={0}
                    y={0}
                    width={t.width}
                    height={t.height}
                    fill="#1f2937"
                    opacity={nodeOpacity}
                    stroke={isSelected ? "#e5e7eb" : "#374151"}
                    strokeWidth={isSelected ? 2 : 1}
                  />

                  {/* Overlap warning badge — top-right, hidden during calibrate */}
                  {markupVisible && !isCalibrate && overlappingNodeIds.has(n.id) && (
                    <Group
                      x={t.width - 28}
                      y={12}
                      listening={false}
                    >
                      <Rect
                        width={18}
                        height={18}
                        x={-9}
                        y={-9}
                        fill="#f59e0b"
                        cornerRadius={4}
                        opacity={0.95}
                      />
                      <Text
                        text="⚠"
                        x={-7}
                        y={-10}
                        fontSize={14}
                        fill="#fff"
                        align="center"
                        listening={false}
                      />
                    </Group>
                  )}

                  {canRenderVisuals && (
                    <>
                      <SilhouetteLayer
                        kind={kind}
                        x={padding}
                        y={padding}
                        width={innerW}
                        height={innerH}
                        opacity={silhouetteOpacity}
                      />
                      {showThumbnail && resolvedThumbnailUrl && (
                        <ThumbnailLayer
                          url={resolvedThumbnailUrl}
                          x={padding}
                          y={padding}
                          width={innerW}
                          height={innerH}
                          opacity={thumbnailOpacity}
                        />
                      )}
                    </>
                  )}

                  {/* Vibode vibe-flow overlays */}
                  {showLegacyNodeBadges && (
                    <Group>
                      {/* RED X (delete/restore toggle) — top-left */}
                      <Group
                        x={12}
                        y={12}
                        onMouseDown={(e) => {
                          e.cancelBubble = true;
                        }}
                        onClick={() => {
                          if (markupVisible) {
                            deleteNode(n.id);
                          } else {
                            toggleDelete(n.id);
                          }
                        }}
                        onTap={() => {
                          if (markupVisible) {
                            deleteNode(n.id);
                          } else {
                            toggleDelete(n.id);
                          }
                        }}
                      >
                        <Circle radius={11} fill="#dc2626" />
                        <Line
                          points={[-5, -5, 5, 5]}
                          stroke="#fff"
                          strokeWidth={2.5}
                          lineCap="round"
                        />
                        <Line
                          points={[-5, 5, 5, -5]}
                          stroke="#fff"
                          strokeWidth={2.5}
                          lineCap="round"
                        />
                      </Group>

                      {/* RED CIRCLE (swap) — top-right */}
                      <Group
                        x={t.width - 12}
                        y={12}
                        onMouseDown={(e) => {
                          e.cancelBubble = true;
                        }}
                        onClick={() => {
                          selectNode(n.id);
                          setPendingSwap(n.id, true);
                          onRequestSwap?.(n.id);
                        }}
                        onTap={() => {
                          selectNode(n.id);
                          setPendingSwap(n.id, true);
                          onRequestSwap?.(n.id);
                        }}
                      >
                        <Circle
                          radius={11}
                          fill={
                            n.status === "pendingSwap" ? "#dc2626" : "transparent"
                          }
                          stroke="#dc2626"
                          strokeWidth={2.5}
                        />
                      </Group>

                      {/* Marked-for-delete hint */}
                      {n.status === "markedForDelete" && (
                        <Group x={12} y={t.height - 18}>
                          <Rect
                            width={150}
                            height={16}
                            fill="#991b1b"
                            cornerRadius={6}
                            opacity={0.92}
                          />
                          <Text
                            text="Queued for removal"
                            x={8}
                            y={2}
                            fontSize={10}
                            fill="#fff"
                            listening={false}
                          />
                        </Group>
                      )}
                    </Group>
                  )}
                </Group>
              );
            })}

          <Transformer
            ref={transformerRef}
            rotateEnabled
            enabledAnchors={[
              "top-left",
              "top-right",
              "bottom-left",
              "bottom-right",
              "middle-left",
              "middle-right",
              "top-center",
              "bottom-center",
            ]}
            boundBoxFunc={(oldBox, newBox) => {
              if (newBox.width < 20 || newBox.height < 20) return oldBox;
              return newBox;
            }}
          />
        </Layer>
      </Stage>
          </div>

      {furnitureLayerEnabled && projectedPlacementLayerNodes.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-20">
          {projectedPlacementLayerNodes.map((node) => {
            const markerUrl =
              (typeof node.thumbnailUrl === "string" && node.thumbnailUrl.trim().length > 0
                ? node.thumbnailUrl.trim()
                : node.sourceImageUrl.trim()) || "";
            const isSelected = selectedPlacementLayerNodeId === node.id;
            const isHovered = hoveredPlacementLayerNodeId === node.id;
            const isDragging = draggingPlacementLayerNodeId === node.id;
            const hasMarkerInteractionFocus = Boolean(
              hoveredPlacementLayerNodeId || selectedPlacementLayerNodeId || draggingPlacementLayerNodeId
            );
            const shouldDim = hasMarkerInteractionFocus && !isHovered && !isSelected && !isDragging;
            const markerScaleClass = isDragging
              ? "scale-[1.32]"
              : isSelected
                ? "scale-[1.28]"
                : isHovered
                  ? "scale-[1.18]"
                  : "scale-100";
            const markerZIndex = isDragging ? 40 : isSelected ? 30 : isHovered ? 20 : 10;
            const isVibodeSuggestedMarker =
              node.metadata?.ownership === "vibode" &&
              node.metadata?.placementSource === "model_vision_inferred";
            return (
              <div
                key={node.id}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${node.stageX}px`, top: `${node.stageY}px`, zIndex: markerZIndex }}
              >
                <button
                  type="button"
                  aria-label="Select furniture marker"
                  title={
                    isVibodeSuggestedMarker
                      ? "Vibode placed this here. Drag to refine."
                      : undefined
                  }
                  className={`pointer-events-auto relative h-8 w-8 overflow-hidden rounded-md border bg-neutral-900/85 transform-gpu will-change-transform transition-[transform,box-shadow,border-color,opacity] duration-150 ease-out cursor-grab active:cursor-grabbing ${markerScaleClass} ${
                    isVibodeSuggestedMarker
                      ? "border-sky-200/80 border-dashed ring-1 ring-sky-300/70 bg-sky-950/35 shadow-[0_8px_16px_rgba(56,189,248,0.24)]"
                      : isDragging
                      ? "border-blue-100/95 ring-2 ring-blue-300/80 shadow-[0_12px_26px_rgba(59,130,246,0.5),0_0_0_1px_rgba(191,219,254,0.45)]"
                      : isSelected
                        ? "border-blue-200 ring-2 ring-blue-400/70 shadow-[0_10px_22px_rgba(59,130,246,0.42),0_0_0_1px_rgba(147,197,253,0.35)]"
                        : isHovered
                          ? "border-neutral-100/90 ring-1 ring-white/25 shadow-[0_8px_16px_rgba(0,0,0,0.4)]"
                          : "border-white/20 shadow-[0_4px_10px_rgba(0,0,0,0.28)]"
                  } ${
                    shouldDim ? "opacity-80" : "opacity-100"
                  }`}
                  onPointerDown={(event) => handlePlacementLayerMarkerPointerDown(node, event)}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setSelectedPlacementLayerNodeId(node.id);
                  }}
                  onPointerEnter={() => setHoveredPlacementLayerNodeId(node.id)}
                  onPointerLeave={() =>
                    setHoveredPlacementLayerNodeId((current) => (current === node.id ? null : current))
                  }
                >
                  {markerUrl ? (
                    <>
                      <span className="absolute inset-0 block bg-neutral-700/70" />
                      {/* eslint-disable-next-line @next/next/no-img-element -- placement marker thumbnails are runtime URLs and must use simple img fallback behavior */}
                      <img
                        src={markerUrl}
                        alt=""
                        className="relative h-full w-full object-cover"
                        draggable={false}
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    </>
                  ) : (
                    <span className="absolute inset-0 block bg-neutral-700/70" />
                  )}
                  {isVibodeSuggestedMarker ? (
                    <span className="pointer-events-none absolute right-0.5 top-0.5 rounded bg-sky-500/90 px-1 text-[8px] font-semibold uppercase tracking-wide text-white">
                      S
                    </span>
                  ) : null}
                </button>
                {isSelected && (
                  <button
                    type="button"
                    aria-label="Delete selected furniture marker"
                    className="pointer-events-auto absolute -right-2 -top-2 h-5 w-5 rounded-full border border-rose-200/80 bg-rose-600 text-[10px] font-semibold text-white shadow hover:bg-rose-500"
                    onPointerDown={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                    }}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      void onDeletePlacementLayerNode?.(node.id);
                      setSelectedPlacementLayerNodeId((current) => (current === node.id ? null : current));
                    }}
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {removeModeEnabled && projectedRemoveModeManualMarkers.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-[31]">
          {projectedRemoveModeManualMarkers.map((marker) => (
            <div
              key={marker.id}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${marker.stageX}px`, top: `${marker.stageY}px` }}
            >
              <div
                className="pointer-events-auto relative rounded-full border border-rose-100/90 bg-rose-600/85 p-1 shadow-[0_8px_16px_rgba(225,29,72,0.45)]"
                title="Manual remove marker"
                aria-label="Manual remove marker"
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  const markerEl = event.currentTarget;
                  const pointerId = event.pointerId;
                  markerEl.setPointerCapture?.(pointerId);
                  const startClientX = event.clientX;
                  const startClientY = event.clientY;
                  const startXNorm = clamp(marker.xNorm, 0, 1);
                  const startYNorm = clamp(marker.yNorm, 0, 1);
                  let didMove = false;
                  const clearListeners = () => {
                    window.removeEventListener("pointermove", handlePointerMove);
                    window.removeEventListener("pointerup", handlePointerUp);
                    window.removeEventListener("pointercancel", handlePointerUp);
                    markerEl.removeEventListener("lostpointercapture", handleLostPointerCapture);
                  };
                  const handlePointerMove = (moveEvent: PointerEvent) => {
                    if (moveEvent.pointerId !== pointerId || !viewport) return;
                    const deltaX = moveEvent.clientX - startClientX;
                    const deltaY = moveEvent.clientY - startClientY;
                    if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) {
                      didMove = true;
                    }
                    const denomX = viewport.imageNaturalW * viewport.scale;
                    const denomY = viewport.imageNaturalH * viewport.scale;
                    if (denomX <= 0 || denomY <= 0) return;
                    const nextXNorm = clamp(startXNorm + deltaX / denomX, 0, 1);
                    const nextYNorm = clamp(startYNorm + deltaY / denomY, 0, 1);
                    onMoveRemoveModeManualMarker?.(marker.id, nextXNorm, nextYNorm);
                  };
                  const handlePointerUp = (upEvent: PointerEvent) => {
                    if (upEvent.pointerId !== pointerId) return;
                    clearListeners();
                    try {
                      markerEl.releasePointerCapture?.(pointerId);
                    } catch {
                      // no-op
                    }
                    if (!didMove) return;
                    upEvent.preventDefault();
                    upEvent.stopPropagation();
                  };
                  const handleLostPointerCapture = (lostEvent: PointerEvent) => {
                    if (lostEvent.pointerId !== pointerId) return;
                    clearListeners();
                  };
                  window.addEventListener("pointermove", handlePointerMove);
                  window.addEventListener("pointerup", handlePointerUp);
                  window.addEventListener("pointercancel", handlePointerUp);
                  markerEl.addEventListener("lostpointercapture", handleLostPointerCapture);
                }}
              >
                <div className="relative h-4 w-4" aria-hidden="true">
                  <span className="absolute left-1/2 top-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded bg-white" />
                  <span className="absolute left-1/2 top-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 -rotate-45 rounded bg-white" />
                </div>
                <button
                  type="button"
                  aria-label="Remove manual marker"
                  title="Remove manual marker"
                  className="absolute -right-1.5 -top-1.5 h-4 w-4 rounded-full border border-rose-100/95 bg-rose-700 text-[10px] leading-none text-white hover:bg-rose-600"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onTouchStart={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onRemoveRemoveModeManualMarker?.(marker.id);
                  }}
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {removeModeEnabled && projectedRemoveModeTargets.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-30">
          {projectedRemoveModeTargets.map((target) => {
            const isSelected = selectedRemoveModeTargetKeys.includes(target.key);
            const title = isSelected
              ? `${target.label} marked for removal`
              : `Mark ${target.label} for removal`;
            return (
              <button
                key={target.key}
                type="button"
                aria-label={title}
                title={title}
                className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-md border px-2 py-1 text-[11px] shadow transition ${
                  isSelected
                    ? "border-rose-200/95 bg-rose-600/85 text-white shadow-[0_8px_16px_rgba(225,29,72,0.45)]"
                    : "border-rose-300/55 bg-neutral-950/75 text-rose-100 hover:border-rose-200/85 hover:bg-rose-900/45"
                }`}
                style={{ left: `${target.stageX}px`, top: `${target.stageY}px` }}
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  const markerEl = event.currentTarget;
                  const pointerId = event.pointerId;
                  markerEl.setPointerCapture?.(pointerId);
                  const startClientX = event.clientX;
                  const startClientY = event.clientY;
                  const startXNorm = clamp(target.xNorm, 0, 1);
                  const startYNorm = clamp(target.yNorm, 0, 1);
                  let didMove = false;
                  const clearListeners = () => {
                    window.removeEventListener("pointermove", handlePointerMove);
                    window.removeEventListener("pointerup", handlePointerUp);
                    window.removeEventListener("pointercancel", handlePointerUp);
                    markerEl.removeEventListener("lostpointercapture", handleLostPointerCapture);
                  };
                  const handlePointerMove = (moveEvent: PointerEvent) => {
                    if (moveEvent.pointerId !== pointerId || !viewport) return;
                    const deltaX = moveEvent.clientX - startClientX;
                    const deltaY = moveEvent.clientY - startClientY;
                    if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) {
                      didMove = true;
                    }
                    const denomX = viewport.imageNaturalW * viewport.scale;
                    const denomY = viewport.imageNaturalH * viewport.scale;
                    if (denomX <= 0 || denomY <= 0) return;
                    const nextXNorm = clamp(startXNorm + deltaX / denomX, 0, 1);
                    const nextYNorm = clamp(startYNorm + deltaY / denomY, 0, 1);
                    onMoveRemoveModeTarget?.(target.key, nextXNorm, nextYNorm);
                  };
                  const handlePointerUp = (upEvent: PointerEvent) => {
                    if (upEvent.pointerId !== pointerId) return;
                    clearListeners();
                    try {
                      markerEl.releasePointerCapture?.(pointerId);
                    } catch {
                      // no-op
                    }
                    if (!didMove) return;
                    upEvent.preventDefault();
                    upEvent.stopPropagation();
                  };
                  const handleLostPointerCapture = (lostEvent: PointerEvent) => {
                    if (lostEvent.pointerId !== pointerId) return;
                    clearListeners();
                  };
                  window.addEventListener("pointermove", handlePointerMove);
                  window.addEventListener("pointerup", handlePointerUp);
                  window.addEventListener("pointercancel", handlePointerUp);
                  markerEl.addEventListener("lostpointercapture", handleLostPointerCapture);
                }}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onToggleRemoveModeTarget?.(target.key);
                }}
              >
                <span className="mr-1 inline-block rounded border border-current/35 px-1 leading-none">x</span>
                <span className="max-w-[132px] truncate align-middle inline-block">{target.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {pasteToPlacePulse && (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${pasteToPlacePulse.x}px`, top: `${pasteToPlacePulse.y}px` }}
          aria-hidden="true"
        >
          <div className="paste-to-place-pulse-ring" />
        </div>
      )}

      {pasteToPlaceProgressMessage && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-neutral-950/75 px-3 py-1.5 text-xs font-medium text-neutral-100 shadow-[0_8px_20px_rgba(0,0,0,0.35)] backdrop-blur-sm">
            <span className="h-3 w-3 animate-spin rounded-full border border-neutral-300/80 border-t-transparent" />
            <span>{pasteToPlaceProgressMessage}</span>
            {pasteToPlaceStatus === "placing" && onCancelPasteToPlaceGeneration && (
              <button
                type="button"
                className={`pointer-events-auto rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                  isPasteToPlaceCancelling
                    ? "cursor-not-allowed border-white/10 text-neutral-500"
                    : "border-white/20 text-neutral-200 hover:border-white/35 hover:text-white"
                }`}
                onClick={onCancelPasteToPlaceGeneration}
                disabled={isPasteToPlaceCancelling}
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      )}

      {pasteToPlaceMenuState && onDismissPasteToPlaceMenu && (
        <button
          type="button"
          aria-label="Dismiss Paste-to-Place menu"
          className="absolute inset-0 z-20 bg-transparent"
          onClick={onDismissPasteToPlaceMenu}
        />
      )}
      {isPasteToPlaceSettling && !pasteToPlaceProgressMessage && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-neutral-950/75 px-3 py-1.5 text-xs font-medium text-neutral-100 shadow-[0_8px_20px_rgba(0,0,0,0.35)] backdrop-blur-sm">
            <span className="h-3 w-3 animate-spin rounded-full border border-neutral-300/80 border-t-transparent" />
            <span>Cancelling... this may take a moment.</span>
          </div>
        </div>
      )}

      {pasteToPlaceMenuState && (
        <div
          ref={pasteToPlaceMenuRef}
          className="absolute z-30 w-[280px] min-w-0 max-w-[calc(100vw-2rem)] overflow-hidden"
          style={{
            left:
              clampedPasteToPlaceMenuPosition?.left ??
              pasteToPlaceMenuState.anchorCssX + PASTE_TO_PLACE_MENU_OFFSET_PX,
            top:
              clampedPasteToPlaceMenuPosition?.top ??
              pasteToPlaceMenuState.anchorCssY + PASTE_TO_PLACE_MENU_OFFSET_PX,
          }}
        >
          <div className="flex w-full min-w-0 flex-col overflow-hidden rounded-lg border border-white/10 bg-neutral-950/85 shadow-lg backdrop-blur-sm">
            {shouldRenderSinglePreview && (
              <div className="relative mx-2 mt-2 mb-1 flex justify-center overflow-hidden rounded-md border border-white/10 bg-neutral-900/70">
                {pasteToPlaceMenuPreviewUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- preview can be clipboard/data URLs and must preserve current draggable/sizing behavior */}
                    <img
                      src={pasteToPlaceMenuPreviewUrl}
                      alt="Clipboard product preview"
                      className="mx-auto h-24 w-full max-w-[220px] object-contain"
                      draggable={false}
                    />
                  </>
                ) : (
                  <div className="h-24 w-[220px] max-w-full bg-neutral-900/70" />
                )}
                {isPasteToPlaceMenuPreviewLoading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-neutral-950/35">
                    <span className="h-4 w-4 animate-spin rounded-full border border-neutral-100/85 border-t-transparent" />
                  </div>
                )}
                {shouldShowRefreshCopiedItemButton && (
                  <div className="absolute top-1.5 right-1.5 z-10" title="Refresh preview">
                    <button
                      type="button"
                      aria-label="Refresh preview"
                      title="Refresh preview"
                      className={`h-6 w-6 rounded-full border text-xs transition-colors ${
                        isPasteToPlaceActionLocked || isPasteToPlaceMenuPreviewLoading
                          ? "cursor-not-allowed border-white/15 bg-neutral-900/80 text-neutral-500"
                          : "border-white/25 bg-neutral-950/80 text-neutral-200 hover:bg-neutral-800"
                      }`}
                      onClick={onPasteToPlaceRefreshCopiedItem}
                      disabled={
                        isPasteToPlaceActionLocked ||
                        isPasteToPlaceMenuPreviewLoading ||
                        !onPasteToPlaceRefreshCopiedItem
                      }
                    >
                      ↻
                    </button>
                  </div>
                )}
              </div>
            )}
            {!isPasteToPlaceMyFurnitureMultiSelect &&
              (pasteToPlaceProductDisplayName || pasteToPlaceProductSupplier || pasteToPlaceProductSourceUrl) && (
                <div className="mx-2 mt-1 mb-1 min-w-0 overflow-hidden rounded-md border border-white/10 bg-neutral-900/70 px-3 py-2 text-xs text-neutral-200">
                  {pasteToPlaceProductDisplayName && (
                    <div className="line-clamp-2 min-w-0 break-words overflow-hidden font-medium text-neutral-100">
                      {pasteToPlaceProductDisplayName}
                    </div>
                  )}
                  <div className="mt-0.5 flex min-w-0 items-center gap-2 overflow-hidden text-neutral-400">
                    {pasteToPlaceProductSupplier && (
                      <span className="min-w-0 truncate">{pasteToPlaceProductSupplier}</span>
                    )}
                    {pasteToPlaceProductSourceUrl && (
                      <span className="min-w-0 truncate">
                        {(() => {
                          try {
                            return formatSourceHostLabel(new URL(pasteToPlaceProductSourceUrl).hostname);
                          } catch {
                            return null;
                          }
                        })()}
                      </span>
                    )}
                  </div>
                </div>
              )}
            {pasteToPlaceAwaitingPasteMessage && (
              <div className="mx-2 mt-2 mb-1 rounded-md border border-blue-500/30 bg-blue-950/25 px-3 py-2 text-xs text-blue-100">
                {pasteToPlaceAwaitingPasteMessage}
              </div>
            )}
            {shouldRenderMyFurnitureMultiSelectPreview ? (
              <div className="relative mx-2 mt-2 mb-1 rounded-md border border-white/10 bg-neutral-900/70 px-3 py-2">
                {shouldShowRefreshCopiedItemButton && (
                  <div className="absolute top-1.5 right-1.5 z-10" title="Refresh preview">
                    <button
                      type="button"
                      aria-label="Refresh preview"
                      title="Refresh preview"
                      className={`h-6 w-6 rounded-full border text-xs transition-colors ${
                        isPasteToPlaceActionLocked || isPasteToPlaceMenuPreviewLoading
                          ? "cursor-not-allowed border-white/15 bg-neutral-900/80 text-neutral-500"
                          : "border-white/25 bg-neutral-950/80 text-neutral-200 hover:bg-neutral-800"
                      }`}
                      onClick={onPasteToPlaceRefreshCopiedItem}
                      disabled={
                        isPasteToPlaceActionLocked ||
                        isPasteToPlaceMenuPreviewLoading ||
                        !onPasteToPlaceRefreshCopiedItem
                      }
                    >
                      ↻
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <div className="relative h-11 w-[74px] shrink-0">
                    {myFurnitureMultiSelectPreviewUrls.length > 0 ? (
                      myFurnitureMultiSelectPreviewUrls.map((previewUrl, index) => (
                        <div
                          key={`${previewUrl}-${index}`}
                          className="absolute top-0 h-11 w-8 overflow-hidden rounded-md border border-white/20 bg-neutral-950 shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
                          style={{ left: `${index * 14}px`, zIndex: index + 1 }}
                        >
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element -- stacked preview cards render dynamic selected-item URLs in menu UI */}
                            <img
                              src={previewUrl}
                              alt=""
                              className="h-full w-full object-cover"
                              draggable={false}
                            />
                          </>
                        </div>
                      ))
                    ) : (
                      <div className="flex h-11 w-8 items-center justify-center rounded-md border border-white/20 bg-neutral-950 text-[10px] text-neutral-400">
                        ...
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 text-xs text-blue-200">
                    {pasteToPlaceMyFurnitureSelectionCount} items selected
                  </div>
                </div>
                {isPasteToPlaceMenuPreviewLoading && (
                  <div className="mt-2 flex items-center gap-2 text-[11px] text-neutral-400">
                    <span className="h-3 w-3 animate-spin rounded-full border border-neutral-100/70 border-t-transparent" />
                    <span>Refreshing preview...</span>
                  </div>
                )}
              </div>
            ) : null}
            <button
              className={`px-3 py-2 text-left text-sm ${
                isPasteToPlaceMyFurnitureMultiSelect || isPasteToPlaceActionLocked
                  ? "cursor-not-allowed text-neutral-500"
                  : "text-white hover:bg-white/10"
              }`}
              onClick={onPasteToPlaceChoosePlaceHere}
              disabled={isPasteToPlaceMyFurnitureMultiSelect || isPasteToPlaceActionLocked}
            >
              Place here
            </button>
            <button
              className={`px-3 py-2 text-left text-sm ${
                isPasteToPlaceMyFurnitureMultiSelect || isPasteToPlaceActionLocked
                  ? "cursor-not-allowed text-neutral-500"
                  : "text-neutral-300 hover:bg-white/10"
              }`}
              onClick={onPasteToPlaceChooseSwap}
              disabled={isPasteToPlaceMyFurnitureMultiSelect || isPasteToPlaceActionLocked}
            >
              Swap item
            </button>
            <button
              className={`px-3 py-2 text-left text-sm ${
                isPasteToPlaceActionLocked
                  ? "cursor-not-allowed text-neutral-500"
                  : "text-neutral-300 hover:bg-white/10"
              }`}
              onClick={onPasteToPlaceChooseAutoPlace}
              disabled={isPasteToPlaceActionLocked}
            >
              Let Vibode decide
            </button>
            {isPasteToPlaceActionLocked && (
              <div className="px-3 pb-2 text-[11px] text-neutral-400">
                Cancelling... this may take a moment.
              </div>
            )}
            <div className="mx-2 my-1 h-px bg-white/10" />
            <div className="mx-3 mb-2 mt-1 text-[11px] text-neutral-400">
              <div className="inline-flex items-start gap-1.5">
                <span>
                  Copy a furniture image, paste a product link, or select from My Furniture. Then click
                  where you want it.
                </span>
                <span className="group relative inline-flex shrink-0 items-center">
                  <button
                    type="button"
                    aria-label="Paste-to-Place help"
                    aria-describedby={pasteToPlaceHelpTooltipId}
                    className="h-4 w-4 rounded-full border border-white/25 text-[10px] font-semibold leading-none text-neutral-300 transition hover:border-white/40 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-300/70"
                  >
                    ?
                  </button>
                  <span
                    id={pasteToPlaceHelpTooltipId}
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full right-0 z-40 mb-2 w-56 max-w-[min(16rem,calc(100vw-2rem))] rounded-md border border-white/15 bg-neutral-900/95 px-2.5 py-2 text-[10px] leading-relaxed text-neutral-200 opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
                  >
                    Best in Chrome or Edge for instant preview. In Safari, or if clipboard preview is
                    off, press ⌘V to paste. Copied furniture images are the most reliable. Product links
                    work when retailers allow preview. You can upload furniture images in My Furniture area.
                  </span>
                </span>
              </div>
            </div>
            <button
              className={`px-3 py-2 text-left text-sm hover:bg-white/10 ${
                isMyFurnitureLoading ? "cursor-not-allowed text-neutral-500" : "text-neutral-300"
              }`}
              onClick={onPasteToPlaceChooseMyFurnitureAdd}
              disabled={isMyFurnitureLoading || !onPasteToPlaceChooseMyFurnitureAdd}
            >
              {isMyFurnitureLoading ? "Loading My Furniture..." : "My Furniture"}
            </button>
          </div>
        </div>
      )}
      {pasteToPlaceProgressCardState &&
        pasteToPlaceProgressOperations.length === 0 &&
        (pasteToPlaceProgressCardPreviewUrl || isPasteToPlaceProgressCardLoading) && (
          <div
            className={`pointer-events-none absolute z-30 ${
              pasteToPlaceProgressCardPosition?.centerOnAnchor
                ? "-translate-x-1/2 -translate-y-1/2"
                : ""
            }`}
            style={{
              left: pasteToPlaceProgressCardPosition?.left,
              top: pasteToPlaceProgressCardPosition?.top,
            }}
          >
            <div className="flex flex-col rounded-lg border border-white/10 bg-neutral-950/85 shadow-lg backdrop-blur-sm">
              <div className="relative mx-2 my-2 overflow-hidden rounded-md border border-white/10 bg-neutral-900/70">
                {pasteToPlaceProgressCardPreviewUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- progress card preview uses dynamic clipboard/runtime URLs */}
                    <img
                      src={pasteToPlaceProgressCardPreviewUrl}
                      alt="Clipboard product preview"
                      className="h-24 w-full max-w-[220px] object-contain"
                      draggable={false}
                    />
                  </>
                ) : (
                  <div className="h-24 w-[220px] bg-neutral-900/70" />
                )}
                {isPasteToPlaceProgressCardLoading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-neutral-950/35">
                    <span className="h-4 w-4 animate-spin rounded-full border border-neutral-100/85 border-t-transparent" />
                  </div>
                )}
              </div>
              {onCancelPasteToPlaceGeneration && (
                <div className="mx-2 mb-2 flex justify-end">
                  <button
                    type="button"
                    className={`pointer-events-auto rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                      isPasteToPlaceCancelling
                        ? "cursor-not-allowed border-white/10 text-neutral-500"
                        : "border-white/20 text-neutral-200 hover:border-white/35 hover:text-white"
                    }`}
                    onClick={onCancelPasteToPlaceGeneration}
                    disabled={isPasteToPlaceCancelling}
                  >
                    {isPasteToPlaceCancelling ? "Cancelling..." : "Cancel"}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      {pasteToPlaceProgressOperations.length > 0 &&
        pasteToPlaceProgressOperations.map((operation) => {
          if (!operation.previewUrl && !operation.isLoading) return null;
          const progressCardPosition = getPasteToPlaceProgressCardPositionForAnchor(operation.anchor);
          const canceling = operation.isCancelling || isPasteToPlaceCancelling;
          return (
            <div
              key={operation.operationId}
              className={`pointer-events-none absolute z-30 ${
                progressCardPosition.centerOnAnchor ? "-translate-x-1/2 -translate-y-1/2" : ""
              }`}
              style={{
                left: progressCardPosition.left,
                top: progressCardPosition.top,
              }}
            >
              <div className="flex flex-col rounded-lg border border-white/10 bg-neutral-950/85 shadow-lg backdrop-blur-sm">
                <div className="relative mx-2 my-2 overflow-hidden rounded-md border border-white/10 bg-neutral-900/70">
                  {operation.previewUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element -- progress card preview uses dynamic clipboard/runtime URLs */}
                      <img
                        src={operation.previewUrl}
                        alt="Clipboard product preview"
                        className="h-24 w-full max-w-[220px] object-contain"
                        draggable={false}
                      />
                    </>
                  ) : (
                    <div className="h-24 w-[220px] bg-neutral-900/70" />
                  )}
                  {operation.isLoading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-neutral-950/35">
                      <span className="h-4 w-4 animate-spin rounded-full border border-neutral-100/85 border-t-transparent" />
                    </div>
                  )}
                </div>
                {operation.canCancel && onCancelPasteToPlaceGeneration && (
                  <div className="mx-2 mb-2 flex justify-end">
                    <button
                      type="button"
                      className={`pointer-events-auto rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                        canceling
                          ? "cursor-not-allowed border-white/10 text-neutral-500"
                          : "border-white/20 text-neutral-200 hover:border-white/35 hover:text-white"
                      }`}
                      onClick={onCancelPasteToPlaceGeneration}
                      disabled={canceling}
                    >
                      {canceling ? "Cancelling..." : "Cancel"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

      {/* Tiny HUD (temporary) */}
      <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1 rounded bg-neutral-950/60 px-2 py-1 text-xs text-neutral-300">
        {markupVisible &&
          activeTool !== "calibrate" &&
          hoveredId &&
          overlappingNodeIds.has(hoveredId) && (
            <div className="text-amber-400" title="Possible overlap with another item.">
              Possible overlap with another item.
            </div>
          )}
        {activeTool === "calibrate"
          ? calP1
            ? calP2
              ? "Calibration: line set — enter feet and click Apply"
              : "Calibration: click point 2"
            : "Calibration: click point 1"
          : activeTool === "swap"
          ? "Swap mode: Click an item in your room to swap"
          : selectedNode
          ? `Selected: ${selectedNode.label}${
              selectedNode.variant?.label ? ` — ${selectedNode.variant.label}` : ""
            } (${selectedNode.skuId}) — Drag/Transform — Del deletes (temp)`
          : displayImage
          ? "Drag furniture in — click to select — Esc to deselect"
          : "Upload a room photo → then drag furniture in"}
      </div>

      {/* PPF preview HUD (calibration only) */}
      {activeTool === "calibrate" && (
        <div className="pointer-events-none absolute left-3 top-12 rounded bg-neutral-950/70 px-3 py-2 text-xs text-neutral-200">
          {!calP1 && <div>Click point 1 on the photo</div>}
          {calP1 && !calP2 && <div>Click point 2 on the photo</div>}
          {preview && (
            <div className="mt-1">
              <div>Distance: {preview.distPx.toFixed(1)} px</div>
              <div>Real: {preview.feet.toFixed(2)} ft</div>
              <div className="font-medium">
                Preview: {preview.ppf ? `${preview.ppf.toFixed(2)} px/ft` : "—"}
              </div>
            </div>
          )}
        </div>
      )}
          </div>
        </div>
      </div>
    </div>
  );
}
