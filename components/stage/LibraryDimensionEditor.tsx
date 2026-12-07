"use client";

import type { DimensionDraft, DimensionUnit } from "@/lib/vibode-furniture/dimension-edit";
import {
  DIMENSION_INDEPENDENT_NOTE,
  DIMENSION_PLACEMENT_NOTE,
  dimensionDraftCanSave,
} from "@/lib/vibode-furniture/dimension-edit";
import type { ModelDimensionAxis } from "@/lib/vibode-stage/model-dimensions";
import { vibodeButtonClassName } from "@/components/ui/VibodeButton";

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

const FIELD =
  `type-input mt-1 w-full rounded-md border border-line bg-canvas px-2 py-1.5 text-ink ${FOCUS}`;

export function LibraryDimensionEditor({
  draft,
  saving,
  notice,
  onEdit,
  onUnit,
  onLocked,
  onBlur,
  onSave,
  onCancel,
}: {
  draft: DimensionDraft;
  saving: boolean;
  notice: string | null;
  onEdit: (axis: ModelDimensionAxis, value: string) => void;
  onUnit: (unit: DimensionUnit) => void;
  onLocked: (locked: boolean) => void;
  onBlur: () => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const unitLabel = draft.unit === "cm" ? "centimetres" : "inches";
  const canSave = dimensionDraftCanSave(draft) && !saving;
  return (
    <div className="mt-3" data-dimension-editor="open">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border border-line bg-canvas p-0.5" role="group" aria-label="Measurement unit">
          {(["cm", "in"] as const).map((unit) => (
            <button
              key={unit}
              type="button"
              aria-pressed={draft.unit === unit}
              data-dimension-unit={unit}
              onClick={() => onUnit(unit)}
              className={`${vibodeButtonClassName({
                variant: "outline",
                size: "compact",
                selected: draft.unit === unit,
              })} type-button-compact`}
            >
              {unit}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-pressed={draft.locked}
          aria-label={draft.locked ? "Proportions locked" : "Proportions unlocked"}
          data-dimension-lock={draft.locked ? "locked" : "unlocked"}
          onClick={() => onLocked(!draft.locked)}
          className={`${vibodeButtonClassName({
            variant: "outline",
            size: "compact",
            selected: draft.locked,
          })} type-button-compact`}
        >
          <LockIcon locked={draft.locked} />
          {draft.locked ? "Proportions locked" : "Proportions unlocked"}
        </button>
      </div>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <DimensionField label="Width" unit={unitLabel} value={draft.texts.width} onChange={(value) => onEdit("width", value)} onBlur={onBlur} />
        <DimensionField label="Depth" unit={unitLabel} value={draft.texts.depth} onChange={(value) => onEdit("depth", value)} onBlur={onBlur} />
        <DimensionField label="Height" unit={unitLabel} value={draft.texts.height} onChange={(value) => onEdit("height", value)} onBlur={onBlur} />
      </div>
      <p className="type-supporting mt-2 text-ink-secondary">
        {draft.locked ? "Changing one side changes the others to match." : DIMENSION_INDEPENDENT_NOTE}
        {" "}
        {DIMENSION_PLACEMENT_NOTE}
      </p>
      {draft.issue ? (
        <p role="alert" className="type-supporting mt-2 text-amber-800">{draft.issue}</p>
      ) : null}
      {notice ? (
        <p role="status" className="type-supporting mt-2 text-amber-800">{notice}</p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!canSave}
          onClick={onSave}
          className={`${vibodeButtonClassName({ variant: "secondary", size: "compact" })} type-button-compact`}
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          className={`${vibodeButtonClassName({ variant: "outline", size: "compact" })} type-button-compact`}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function DimensionField({
  label,
  unit,
  value,
  onChange,
  onBlur,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  return (
    <label className="type-supporting block text-ink-secondary">
      {label}
      <input
        value={value}
        inputMode="decimal"
        aria-label={`${label} in ${unit}`}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        className={FIELD}
      />
    </label>
  );
}

function LockIcon({ locked }: { locked: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
      <rect x="2.25" y="5.25" width="7.5" height="5.25" rx="1" fill="none" stroke="currentColor" strokeWidth="1.2" />
      {locked ? (
        <path d="M3.75 5.25V3.7a2.25 2.25 0 0 1 4.5 0V5.25" fill="none" stroke="currentColor" strokeWidth="1.2" />
      ) : (
        <path d="M3.75 5.25V3.7a2.25 2.25 0 0 1 4.2-1.15" fill="none" stroke="currentColor" strokeWidth="1.2" />
      )}
    </svg>
  );
}
