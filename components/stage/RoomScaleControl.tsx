"use client";

import { useEffect, useId, useRef, useState } from "react";

import { useBringForward } from "@/components/stage/BringForwardSession";
import { useRemoveAlignment } from "@/components/stage/RemoveAlignmentSession";
import { useStageEditor } from "@/components/stage/StageEditorContext";
import {
  ROOM_SCALE_MAX,
  ROOM_SCALE_MIN,
  ROOM_SCALE_STEP,
  formatRoomScaleMultiplier,
  roomScaleButtonLabel,
  stepRoomScaleMultiplier,
} from "@/lib/vibode-stage/room-scale";
import { removeInspectionInteraction } from "@/lib/vibode-stage/remove-alignment";
import { TRUSTED_PATH_UNAVAILABLE_TITLE } from "@/lib/vibode-stage/trusted-path";
import { vibodeButtonClassName } from "@/components/ui/VibodeButton";

export function RoomScaleControl() {
  const stage = useStageEditor();
  const removeActive = useRemoveAlignment()?.active === true;
  const bringForwardEditing = useBringForward()?.editing === true;
  const roomScaleEnabled = removeInspectionInteraction(removeActive || bringForwardEditing).roomScale;
  const [open, setOpen] = useState(false);
  const [trackedScaleEnabled, setTrackedScaleEnabled] = useState(roomScaleEnabled);
  if (trackedScaleEnabled !== roomScaleEnabled) {
    setTrackedScaleEnabled(roomScaleEnabled);
    if (!roomScaleEnabled) setOpen(false);
  }
  const rootRef = useRef<HTMLDivElement | null>(null);
  const labelId = useId();
  const multiplier = stage.roomScaleMultiplier;

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: PointerEvent) => {
      const root = rootRef.current;
      if (!root || !(event.target instanceof Node) || root.contains(event.target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={labelId}
        aria-label={roomScaleButtonLabel(multiplier)}
        disabled={!roomScaleEnabled}
        title={roomScaleEnabled ? undefined : "Room scale is paused during Remove inspection"}
        onClick={() => {
          if (!roomScaleEnabled) return;
          setOpen((current) => !current);
        }}
        className={`${vibodeButtonClassName({ variant: "outline", size: "compact" })} type-button-compact`}
      >
        {roomScaleButtonLabel(multiplier)}
      </button>
      {open ? (
        <div
          id={labelId}
          aria-label="Room scale"
          className="absolute right-0 top-full z-30 mt-1 w-[280px] rounded-md border border-line bg-canvas p-2 text-ink shadow-lg"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Decrease room scale"
              onClick={() => stage.setRoomScaleMultiplier(stepRoomScaleMultiplier(multiplier, -1))}
              className={`h-7 w-7 shrink-0 rounded-md border border-ink-secondary bg-canvas text-sm text-ink-secondary hover:bg-canvas-warm ${FOCUS}`}
            >
              −
            </button>
            <span className="type-numeric-compact w-12 shrink-0 text-center text-ink tabular-nums">
              {formatRoomScaleMultiplier(multiplier)}
            </span>
            <input
              type="range"
              aria-label="Room scale"
              min={ROOM_SCALE_MIN}
              max={ROOM_SCALE_MAX}
              step={ROOM_SCALE_STEP}
              value={multiplier}
              onChange={(event) => stage.setRoomScaleMultiplier(Number(event.target.value))}
              className="h-1 min-w-0 flex-1 accent-ink-secondary"
            />
            <button
              type="button"
              aria-label="Increase room scale"
              onClick={() => stage.setRoomScaleMultiplier(stepRoomScaleMultiplier(multiplier, 1))}
              className={`h-7 w-7 shrink-0 rounded-md border border-ink-secondary bg-canvas text-sm text-ink-secondary hover:bg-canvas-warm ${FOCUS}`}
            >
              +
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => stage.setRoomScaleMultiplier(1)}
              className={`type-technical-label text-ink-secondary hover:text-ink ${FOCUS}`}
            >
              Reset
            </button>
            <span title={stage.trustedPath ? undefined : TRUSTED_PATH_UNAVAILABLE_TITLE}>
              <button
                type="button"
                aria-pressed={stage.trustedPathVisible}
                aria-label="Path"
                disabled={!stage.trustedPath}
                title={stage.trustedPath
                  ? stage.trustedPathVisible
                    ? "Hide trusted path"
                    : "Show trusted path"
                  : TRUSTED_PATH_UNAVAILABLE_TITLE}
                onClick={stage.toggleTrustedPath}
                className={`type-technical-label rounded-md border px-2 py-0.5 disabled:opacity-50 ${FOCUS} ${
                  stage.trustedPathVisible
                    ? "border-ink-secondary bg-canvas-warm text-ink underline decoration-2 underline-offset-[3px]"
                    : "border-line bg-canvas text-ink-secondary hover:bg-canvas-warm"
                }`}
              >
                Path
              </button>
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
