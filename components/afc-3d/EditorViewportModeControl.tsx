"use client";

import type { EditorViewportMode } from "@/lib/afc-v2-runtime/editor-viewport-mode";
import { vibodeButtonClassName } from "@/components/ui/VibodeButton";

type Props = Readonly<{
  mode: EditorViewportMode;
  disabled?: boolean;
  busy?: boolean;
  onChange: (mode: EditorViewportMode) => void;
}>;

export function EditorViewportModeControl({
  mode,
  disabled = false,
  busy = false,
  onChange,
}: Props) {
  const threeDDisabled = disabled || busy;

  return (
    <div
      className="flex items-center gap-1"
      role="group"
      aria-label="Editor view mode"
      aria-busy={busy}
      data-editor-viewport-mode-control="true"
      data-editor-viewport-mode={mode}
      data-editor-viewport-3d-busy={busy ? "true" : "false"}
    >
      <button
        type="button"
        aria-pressed={mode === "2d"}
        aria-label="2D"
        onClick={() => {
          if (mode !== "2d") onChange("2d");
        }}
        className={`${vibodeButtonClassName({ variant: "outline", size: "compact", selected: mode === "2d" })} type-button-compact`}
      >
        2D
      </button>
      <button
        type="button"
        aria-pressed={mode === "3d"}
        aria-label="3D"
        aria-busy={busy}
        disabled={threeDDisabled}
        onClick={() => {
          if (threeDDisabled || mode === "3d") return;
          onChange("3d");
        }}
        className={`${vibodeButtonClassName({ variant: "outline", size: "compact", selected: mode === "3d" })} type-button-compact`}
      >
        3D
      </button>
    </div>
  );
}
