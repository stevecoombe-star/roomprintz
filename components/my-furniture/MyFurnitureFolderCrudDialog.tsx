"use client";

import { useEffect, useMemo, useState } from "react";
import type { MyFurnitureFolder } from "@/components/my-furniture/MyFurnitureFoldersBar";
import { vibodeButtonClassName } from "@/components/ui/VibodeButton";

type FolderCrudMode = "create" | "rename" | "delete";

type MyFurnitureFolderCrudDialogProps = {
  isOpen: boolean;
  mode: FolderCrudMode;
  folder: MyFurnitureFolder | null;
  isSubmitting?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (name: string | null) => Promise<void> | void;
};

export function MyFurnitureFolderCrudDialog({
  isOpen,
  mode,
  folder,
  isSubmitting = false,
  error = null,
  onClose,
  onSubmit,
}: MyFurnitureFolderCrudDialogProps) {
  const [name, setName] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
  const timeoutId = window.setTimeout(() => {
    setName(mode === "rename" ? folder?.name ?? "" : "");
    setLocalError(null);
  }, 0);
  return () => window.clearTimeout(timeoutId);
  }, [folder?.name, isOpen, mode]);

  const title = useMemo(() => {
    if (mode === "create") return "New Folder";
    if (mode === "rename") return "Rename Folder";
    return "Delete Folder";
  }, [mode]);

  const submitLabel = useMemo(() => {
    if (isSubmitting) {
      if (mode === "create") return "Creating...";
      if (mode === "rename") return "Saving...";
      return "Deleting...";
    }
    if (mode === "create") return "Create Folder";
    if (mode === "rename") return "Save Name";
    return "Delete Folder";
  }, [isSubmitting, mode]);

  if (!isOpen) return null;

  async function handleSubmit() {
    setLocalError(null);
    if (mode === "create" || mode === "rename") {
      const nextName = name.trim();
      if (!nextName) {
        setLocalError("Enter a folder name.");
        return;
      }
      if (mode === "rename" && folder && nextName === folder.name) {
        onClose();
        return;
      }
      await onSubmit(nextName);
      return;
    }
    await onSubmit(null);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-md rounded-2xl border border-line bg-canvas p-4 shadow-2xl">
        <h2 className="type-dialog-heading text-ink">{title}</h2>

        {mode === "delete" ? (
          <p className="mt-2 type-supporting text-ink-secondary">
            Delete &quot;{folder?.name ?? "this folder"}&quot;? Any items in it will be moved to Unfiled.
          </p>
        ) : (
          <div className="mt-3">
            <label className="block type-supporting text-ink-secondary" htmlFor="my-furniture-folder-name">
              Folder name
            </label>
            <input
              id="my-furniture-folder-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={isSubmitting}
              placeholder="Folder name"
              className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none transition focus:border-ink-secondary disabled:opacity-50"
            />
          </div>
        )}

        {localError ? <p className="mt-3 text-xs text-danger">{localError}</p> : null}
        {error ? <p className="mt-3 text-xs text-danger">{error}</p> : null}

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleSubmit()}
            className={
              mode === "delete"
                ? `${vibodeButtonClassName({ variant: "outline", size: "standard" })} type-button border-danger text-danger`
                : `${vibodeButtonClassName({ variant: "secondary", size: "standard" })} type-button`
            }
          >
            {submitLabel}
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className={`${vibodeButtonClassName({ variant: "outline", size: "standard" })} type-button`}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
