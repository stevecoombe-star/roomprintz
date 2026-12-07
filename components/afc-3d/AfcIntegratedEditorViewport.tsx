"use client";

import { useEffect, type ReactNode } from "react";

import type { AfcProductionRuntimeLoadState } from "@/lib/afc-v2-runtime/production-runtime-client";
import type { Prepare3dRoomState } from "@/lib/afc-v2-runtime/prepare-3d-room-client";
import type { RuntimeTransformMode } from "@/lib/afc-v2-runtime/types";
import { integrated3dViewportPresentation, INTEGRATED_3D_LOADING_MESSAGE, INTEGRATED_3D_RESTORE_ERROR_MESSAGE } from "@/lib/afc-v2-runtime/editor-viewport-mode";
import {
  PI4C_SCENE_SAVE_ERROR_MESSAGE,
  usePersisted3dScene,
} from "@/lib/afc-v2-runtime/use-persisted-3d-scene";

import { AfcProductionRoomViewer } from "@/components/afc-3d/AfcProductionRoomViewer";
import { useAfcSceneObjectCrudSession } from "@/components/afc-3d/AfcSceneObjectCrudSession";
import { Prepare3dRoomControl } from "@/components/afc-3d/Prepare3dRoomControl";
import { useBringForward } from "@/components/stage/BringForwardSession";
import { RemoveAlignmentOverlay, useRemoveAlignment } from "@/components/stage/RemoveAlignmentSession";
import { StageFurnitureToolbar } from "@/components/stage/StageFurnitureToolbar";
import { useOptionalStageEditor } from "@/components/stage/StageEditorContext";
import { useStageTransformGizmos } from "@/lib/vibode-stage/use-stage-transform-gizmos";
import {
  registerModelAxisScaleLookup,
  replaceScenePlacementFootprints,
  type ModelAxisScale,
} from "@/lib/afc-v2-runtime/model-axis-scale";
import { modelAxisScaleForPlacement, stageModelAxisScale } from "@/lib/vibode-stage/furniture-model-scale";
import { harmonizeMaterialCatalogFromStage } from "@/lib/vibode-stage/harmonize-materials";
import {
  removeFurnitureRenderingVisible,
  removeInspectionAllowsFurnitureManipulation,
} from "@/lib/vibode-stage/remove-alignment";
import type { StageCatalogSnapshot, StageVariant } from "@/lib/vibode-stage/types";

type Props = Readonly<{
  roomId: string;
  versionId?: string | null;
  harmonizeAssetId?: string | null;
  spatialAuthorityId?: string | null;
  prepareState: Prepare3dRoomState;
  onPrepare: () => void;
  onRetryRestore?: () => void;
  runtime: AfcProductionRuntimeLoadState;
  backgroundImageUrl?: string | null;
  lockBackgroundImage?: boolean;
  transformMode: RuntimeTransformMode;
  onTransformModeChange: (mode: RuntimeTransformMode) => void;
  viewportMatte?: "legacy" | "retail";
}>;

function stagePlacementScale(input: Readonly<{
  assetId: string;
  variantId?: string;
  catalog: StageCatalogSnapshot;
  extraVariants?: readonly StageVariant[];
}>): ModelAxisScale {
  const variant = input.variantId
    ? [...input.extraVariants ?? [], ...input.catalog.variants].find((item) => item.variantId === input.variantId) ?? null
    : null;
  const asset = input.catalog.assets.find((item) => item.assetId === input.assetId) ?? null;
  return stageModelAxisScale({
    assetId: input.assetId,
    variant,
    asset,
  });
}

function ViewportMessage({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "error";
}) {
  return (
    <div
      className={`px-6 text-center text-sm ${
        tone === "error" ? "text-red-200" : "text-neutral-300"
      }`}
      role={tone === "error" ? "alert" : "status"}
      aria-live={tone === "error" ? "assertive" : "polite"}
    >
      {children}
    </div>
  );
}

export function AfcIntegratedEditorViewport({
  roomId,
  versionId = null,
  harmonizeAssetId = null,
  spatialAuthorityId = null,
  prepareState,
  onPrepare,
  onRetryRestore,
  runtime,
  backgroundImageUrl,
  lockBackgroundImage = false,
  transformMode,
  onTransformModeChange,
  viewportMatte = "legacy",
}: Props) {
  const presentation = integrated3dViewportPresentation({
    preparePhase: prepareState.phase,
    runtimeLoading: runtime.loading,
    runtimeError: runtime.error,
    hasAuthority: runtime.authority != null,
    hasOriginalImage: Boolean(runtime.originalImageUrl),
  });
  const persistedScene = usePersisted3dScene({
    roomId,
    versionId,
    spatialAuthorityId,
    harmonizeAssetId,
    enabled: presentation.surface === "viewer" &&
      Boolean(runtime.authority && versionId && spatialAuthorityId),
  });
  const sceneCrud = useAfcSceneObjectCrudSession();
  const showTransformGizmos = useStageTransformGizmos();
  const removeInspection = useRemoveAlignment();
  const removeActive = removeInspection?.active === true;
  const bringForwardEditing = useBringForward()?.editing === true;
  const stage = useOptionalStageEditor();
  const harmonizeMaterialCatalog = stage
    ? harmonizeMaterialCatalogFromStage({
      products: stage.catalog.products,
      variants: stage.catalog.variants,
      extraProducts: stage.extraProducts,
      extraVariants: stage.extraVariants,
    })
    : null;
  const bindScene = stage?.bindScene;
  const stageCatalog = stage?.catalog;
  const stageExtraVariants = stage?.extraVariants;

  useEffect(() => {
    if (!stageCatalog) return registerModelAxisScaleLookup(null);
    return registerModelAxisScaleLookup(({ assetId, variantId }) => (
      stagePlacementScale({
        assetId,
        variantId,
        catalog: stageCatalog,
        extraVariants: stageExtraVariants,
      })
    ));
  }, [stageCatalog, stageExtraVariants]);

  useEffect(() => {
    if (!stageCatalog) return replaceScenePlacementFootprints([]);
    return replaceScenePlacementFootprints(persistedScene.objects.map((object) => ({
      objectId: object.objectId,
      assetId: object.assetId,
      scale: modelAxisScaleForPlacement({
        persisted: object.modelAxisScale,
        lookedUp: stagePlacementScale({
          assetId: object.assetId,
          variantId: object.variantId,
          catalog: stageCatalog,
          extraVariants: stageExtraVariants,
        }),
      }),
    })));
  }, [persistedScene.objects, stageCatalog, stageExtraVariants]);
  const setSelection = stage?.setSelection;
  const noteFurnitureBaseline = stage?.noteFurnitureBaseline;

  useEffect(() => {
    noteFurnitureBaseline?.(roomId, persistedScene.furnitureBaseline);
  }, [noteFurnitureBaseline, persistedScene.furnitureBaseline, roomId]);

  useEffect(() => {
    bindScene?.({
      objects: persistedScene.objects,
      canUndo: persistedScene.canUndo,
      undo: persistedScene.undo,
      sceneReady: persistedScene.sceneReady,
    });
  }, [bindScene, persistedScene.canUndo, persistedScene.objects, persistedScene.sceneReady, persistedScene.undo]);

  if (presentation.surface === "status") {
    return (
      <div
        className="absolute inset-0 flex items-center justify-center bg-neutral-950"
        data-editor-viewport-renderer="afc"
        data-afc-integrated-phase={presentation.phase}
      >
        <ViewportMessage>{presentation.message}</ViewportMessage>
      </div>
    );
  }

  if (presentation.surface === "prepare-error") {
    return (
      <div
        className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-neutral-950"
        data-editor-viewport-renderer="afc"
        data-afc-integrated-phase="error"
      >
        <Prepare3dRoomControl state={prepareState} onPrepare={onPrepare} />
      </div>
    );
  }

  if (presentation.surface === "restore-error") {
    return (
      <div
        className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-neutral-950"
        data-editor-viewport-renderer="afc"
        data-afc-integrated-phase="error"
      >
        <ViewportMessage tone="error">{presentation.message}</ViewportMessage>
        {onRetryRestore ? (
          <button
            type="button"
            onClick={onRetryRestore}
            className="rounded-md border border-emerald-500/70 bg-emerald-950/40 px-2.5 py-1 text-xs text-emerald-100 transition hover:bg-emerald-900/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-400"
          >
            Try Again
          </button>
        ) : null}
      </div>
    );
  }

  if (!runtime.authority || !runtime.originalImageUrl) {
    return (
      <div
        className="absolute inset-0 flex items-center justify-center bg-neutral-950"
        data-editor-viewport-renderer="afc"
        data-afc-integrated-phase="error"
      >
        <ViewportMessage tone="error">
          {presentation.message ?? INTEGRATED_3D_RESTORE_ERROR_MESSAGE}
        </ViewportMessage>
      </div>
    );
  }

  return (
    <div
      className={
        viewportMatte === "retail"
          ? "absolute inset-0 [&_[data-furniture-rendering]]:bg-canvas-warm [&_[data-afc-runtime-viewport]]:bg-canvas-warm"
          : "absolute inset-0"
      }
      data-editor-viewport-renderer="afc"
      data-afc-integrated-phase="ready"
      data-editor-viewport-matte={viewportMatte}
    >
      <AfcProductionRoomViewer
        roomId={roomId}
        authority={runtime.authority}
        backgroundImageUrl={backgroundImageUrl}
        lockBackgroundImage={lockBackgroundImage}
        originalImageUrl={runtime.originalImageUrl}
        transformMode={transformMode}
        onTransformModeChange={onTransformModeChange}
        showInternalControls={false}
        showTransformGizmos={showTransformGizmos}
        sceneObjects={persistedScene.objects}
        sceneInstanceId={persistedScene.sceneInstanceId}
        sceneReady={persistedScene.sceneReady}
        runtimeAssetOverlay={persistedScene.runtimeAssetOverlay}
        refreshRuntimeAsset={persistedScene.refreshRuntimeAsset}
        ensureCommercialPlacement={persistedScene.ensureCommercialPlacement}
        ensurePersonalPlacement={persistedScene.ensurePersonalPlacement}
        onObjectTransformCommitted={persistedScene.onObjectTransformCommitted}
        onSelectedObjectIdChange={sceneCrud?.setSelectedObjectId}
        onLiveSceneHostChange={sceneCrud?.setHost}
        onLiveSceneSnapshotChange={sceneCrud?.setSnapshot}
        onSelectionPresentationChange={setSelection}
        onSelectedObjectTranslated={stage?.noteSelectedObjectTranslated}
        roomScaleMultiplier={stage?.roomScaleMultiplier}
        trustedPath={stage?.trustedPath ?? null}
        trustedPathVisible={stage?.trustedPathVisible === true}
        harmonizeMaterialCatalog={harmonizeMaterialCatalog}
        harmonizeSourceVersionId={versionId}
        harmonizeCertifiedCamera={runtime.certifiedFrozenCamera}
        harmonizeFlushScene={persistedScene.flushPersistedScene}
        harmonizeFlushRoomScale={stage?.flushRoomScale}
        furnitureManipulationEnabled={removeInspectionAllowsFurnitureManipulation(removeActive) && !bringForwardEditing}
        furnitureRenderingVisible={removeFurnitureRenderingVisible({
          active: removeActive,
          furnitureHidden: removeInspection?.furnitureHidden === true,
        })}
        scenePointerEvents={
          bringForwardEditing
          || (removeActive && (removeInspection?.mode === "brush" || removeInspection?.mode === "objects"))
            ? "none"
            : "auto"
        }
        inspectionOverlay={<RemoveAlignmentOverlay />}
      />
      <StageFurnitureToolbar />
      {!persistedScene.sceneReady ? (
        <div
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
          role="status"
          aria-live="polite"
        >
          <div className="rounded-md bg-neutral-950/70 px-3 py-1.5 text-sm text-neutral-100">
            {INTEGRATED_3D_LOADING_MESSAGE}
          </div>
        </div>
      ) : null}
      {persistedScene.saveError ? (
        <div
          className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2"
          role="status"
          aria-live="polite"
        >
          <div className="rounded-md border border-amber-500/40 bg-neutral-950/80 px-3 py-1.5 text-xs text-amber-100">
            {PI4C_SCENE_SAVE_ERROR_MESSAGE}
          </div>
        </div>
      ) : null}
    </div>
  );
}
