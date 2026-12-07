"use client";

import { BringForwardControl, useBringForward } from "@/components/stage/BringForwardSession";
import { HarmonizeButton } from "@/components/stage/HarmonizeExperience";
import { RemoveAlignmentControl, useRemoveAlignment } from "@/components/stage/RemoveAlignmentSession";
import { RoomScaleControl } from "@/components/stage/RoomScaleControl";
import { useStageEditor } from "@/components/stage/StageEditorContext";
import { vibodeButtonClassName } from "@/components/ui/VibodeButton";
import { removeInspectionInteraction } from "@/lib/vibode-stage/remove-alignment";

export function StageEditorHeader() {
  const stage = useStageEditor();
  const bringForwardEditing = useBringForward()?.editing === true;
  const inspection = removeInspectionInteraction(
    useRemoveAlignment()?.active === true || bringForwardEditing,
  );
  const undoEnabled = stage.canUndo && inspection.undo;
  const catalogActive = stage.catalogOpen && stage.drawerPanel === "catalog";
  const furnitureActive = stage.catalogOpen && stage.drawerPanel === "furniture";
  return (
    <div
      className="relative z-40 flex h-10 min-w-0 shrink-0 items-center justify-between gap-2 border-b border-line bg-canvas px-3 text-ink"
      data-stage-header="true"
    >
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          aria-pressed={catalogActive}
          aria-label="Catalog"
          onClick={stage.toggleCatalog}
          className={`${vibodeButtonClassName({ variant: "outline", size: "compact", selected: catalogActive })} type-button-compact`}
        >
          Catalog
        </button>
        <button
          type="button"
          aria-pressed={furnitureActive}
          aria-label="My Furniture"
          onClick={stage.toggleFurniture}
          className={`${vibodeButtonClassName({ variant: "outline", size: "compact", selected: furnitureActive })} type-button-compact`}
        >
          My Furniture
        </button>
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
        <RoomScaleControl />
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto py-1 -my-1 px-1 -mx-1">
          <button
            type="button"
            aria-label="Undo"
            disabled={!undoEnabled}
            title={inspection.undo ? undefined : "Undo is paused during Remove inspection"}
            onClick={() => {
              if (!undoEnabled) return;
              stage.undo();
            }}
            className={`${vibodeButtonClassName({ variant: "outline", size: "compact" })} type-button-compact`}
          >
            Undo
          </button>
          <button
            type="button"
            aria-pressed={stage.summaryOpen}
            aria-label="Summary"
            onClick={stage.toggleSummary}
            className={`${vibodeButtonClassName({ variant: "outline", size: "compact", selected: stage.summaryOpen })} type-button-compact`}
          >
            Summary →
          </button>
        </div>
        <RemoveAlignmentControl blocked={bringForwardEditing} />
        <BringForwardControl />
        <HarmonizeButton />
      </div>
    </div>
  );
}
