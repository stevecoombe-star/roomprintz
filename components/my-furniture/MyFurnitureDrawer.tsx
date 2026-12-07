"use client";

import { useEffect, useState } from "react";
import { vibodeButtonClassName } from "@/components/ui/VibodeButton";
import { getSupabaseBrowserAccessToken } from "@/lib/supabaseBrowser";
import {
  getMyFurnitureDisplayTitle,
  getMyFurniturePriceLabel,
  getMyFurniturePreferredImageUrl,
  getMyFurnitureSourceUrl,
  getMyFurnitureSubtitle,
  getMyFurnitureSupplier,
  getMyFurnitureUsageSignal,
  normalizeMyFurnitureItem,
  type MyFurnitureItem,
} from "@/lib/myFurniture";

type MyFurnitureDrawerProps = {
  item: MyFurnitureItem | null;
  onClose: () => void;
  onUseInRoom: (itemId: string) => void;
  onDelete: (itemId: string) => void;
  onUpdated?: () => Promise<void> | void;
  isActing?: boolean;
};

type DrawerFormState = {
  displayName: string;
  supplier: string;
  priceText: string;
  sourceUrl: string;
  category: string;
};

type MyFurnitureUpdateResponse = {
  success?: boolean;
  item?: unknown;
  error?: string;
};

type MyFurnitureOutboundResponse = {
  url?: string;
  error?: string;
};

type MyFurnitureDeleteResponse = {
  success?: boolean;
  id?: string;
  error?: string;
};

function buildFormState(item: MyFurnitureItem | null): DrawerFormState {
  if (!item) {
    return {
      displayName: "",
      supplier: "",
      priceText: "",
      sourceUrl: "",
      category: "",
    };
  }
  return {
    displayName: item.resolved.displayName ?? "",
    supplier: item.resolved.supplier ?? "",
    priceText: item.resolved.priceLabel ?? "",
    sourceUrl: item.resolved.sourceUrl ?? "",
    category: item.resolved.category ?? "",
  };
}

function formatDateTime(value: string | null): string {
  if (!value) return "Unknown";
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return "Unknown";
  return new Date(parsed).toLocaleString();
}

export function MyFurnitureDrawer({
  item,
  onClose,
  onUseInRoom,
  onDelete,
  onUpdated,
  isActing = false,
}: MyFurnitureDrawerProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isOpeningOutbound, setIsOpeningOutbound] = useState(false);
  const [outboundError, setOutboundError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [localItem, setLocalItem] = useState<MyFurnitureItem | null>(item);
  const [form, setForm] = useState<DrawerFormState>(() => buildFormState(item));

  useEffect(() => {
    setLocalItem(item);
    setForm(buildFormState(item));
    setIsEditing(false);
    setIsSaving(false);
    setSaveError(null);
    setIsOpeningOutbound(false);
    setOutboundError(null);
    setIsDeleting(false);
    setDeleteError(null);
  }, [item]);

  const effectiveItem = localItem ?? item;
  if (!effectiveItem) return null;

  const title = getMyFurnitureDisplayTitle(effectiveItem);
  const imageUrl = getMyFurniturePreferredImageUrl(effectiveItem);
  const supplier = getMyFurnitureSupplier(effectiveItem);
  const priceLabel = getMyFurniturePriceLabel(effectiveItem);
  const productUrl = effectiveItem.resolvedProductUrl ?? getMyFurnitureSourceUrl(effectiveItem);
  const subtitle = getMyFurnitureSubtitle(effectiveItem);
  const hasCommercialMetadata = Boolean(
    effectiveItem.partnerId ||
      effectiveItem.partnerName ||
      effectiveItem.affiliateUrl ||
      effectiveItem.discountUrl ||
      effectiveItem.hasExclusiveDiscount
  );
  const discountPercentLabel =
    effectiveItem.hasExclusiveDiscount && typeof effectiveItem.discountPercent === "number"
      ? `${effectiveItem.discountPercent}% off`
      : null;
  const ctaLabel = effectiveItem.hasExclusiveDiscount ? "View Deal" : "View Product";

  async function handleSave() {
    setIsSaving(true);
    setSaveError(null);

    try {
      const accessToken = await getSupabaseBrowserAccessToken();
      if (!accessToken) {
        throw new Error("Please sign in to edit saved furniture.");
      }

      const response = await fetch("/api/vibode/my-furniture/update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          id: effectiveItem!.id,
          overrideDisplayName: form.displayName || null,
          overrideSupplierName: form.supplier || null,
          overridePriceText: form.priceText || null,
          overridePriceAmount: null,
          overridePriceCurrency: null,
          overrideSourceUrl: form.sourceUrl || null,
          overrideCategory: form.category || null,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as MyFurnitureUpdateResponse;
      if (!response.ok) {
        throw new Error(payload.error || `Failed to update item (HTTP ${response.status}).`);
      }

      const normalized = normalizeMyFurnitureItem(payload.item ?? null);
      if (normalized) {
        setLocalItem(normalized);
        setForm(buildFormState(normalized));
      }

      await onUpdated?.();
      setIsEditing(false);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Could not save your edits right now. Please try again.";
      setSaveError(message);
    } finally {
      setIsSaving(false);
    }
  }

  function handleCancel() {
    setForm(buildFormState(effectiveItem!));
    setIsEditing(false);
    setSaveError(null);
  }

  async function handleOpenOutbound() {
    const outboundItemId = effectiveItem?.id;
    if (!productUrl || !outboundItemId) return;
    setIsOpeningOutbound(true);
    setOutboundError(null);
    try {
      const accessToken = await getSupabaseBrowserAccessToken();
      if (!accessToken) {
        throw new Error("Please sign in to view product links.");
      }

      const response = await fetch("/api/vibode/my-furniture/outbound", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ id: outboundItemId }),
      });

      const payload = (await response.json().catch(() => ({}))) as MyFurnitureOutboundResponse;
      const url = typeof payload.url === "string" ? payload.url : null;
      if (!response.ok || !url) {
        throw new Error(payload.error || `Could not open product link (HTTP ${response.status}).`);
      }

      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Could not open product link right now.";
      setOutboundError(message);
    } finally {
      setIsOpeningOutbound(false);
    }
  }

  async function handleDelete() {
    const itemToDelete = effectiveItem;
    if (!itemToDelete) return;
    if (isDeleting) return;

    const confirmed = window.confirm(
      "Delete this saved furniture item? You can’t undo this from My Furniture."
    );
    if (!confirmed) return;

    setDeleteError(null);
    setIsDeleting(true);
    try {
      const accessToken = await getSupabaseBrowserAccessToken();
      if (!accessToken) {
        throw new Error("Please sign in to delete saved furniture.");
      }

      const response = await fetch("/api/vibode/my-furniture/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ id: itemToDelete.id }),
      });
      const payload = (await response.json().catch(() => ({}))) as MyFurnitureDeleteResponse;
      if (!response.ok) {
        throw new Error(payload.error || `Failed to delete item (HTTP ${response.status}).`);
      }
      setIsDeleting(false);
      onDelete(itemToDelete.id);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Could not delete this item right now. Please try again.";
      setDeleteError(message);
      setIsDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink/40"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <aside className="h-full w-full max-w-md overflow-y-auto border-l border-line bg-canvas p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="type-dialog-heading text-ink">{title}</h2>
            <p className="mt-1 type-supporting text-ink-secondary">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            {!isEditing ? (
              <button
                type="button"
                disabled={isActing || isSaving || isDeleting}
                onClick={() => setIsEditing(true)}
                className="rounded-md border border-line px-2 py-1 type-supporting text-ink-secondary transition hover:border-ink hover:text-ink disabled:opacity-50"
              >
                Edit details
              </button>
            ) : null}
            <button
              type="button"
              disabled={isDeleting}
              onClick={onClose}
              className="rounded-md border border-line px-2 py-1 type-supporting text-ink-secondary transition hover:border-ink hover:text-ink"
            >
              Close
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl bg-[rgb(237,237,237)] ring-1 ring-black/5">
          {imageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element -- drawer preview uses runtime item URLs with controlled object-fit behavior */
            <img src={imageUrl} alt={title} className="h-64 w-full object-contain p-3" />
          ) : (
            <div className="flex h-64 items-center justify-center type-supporting text-ink-secondary">No preview</div>
          )}
        </div>

        <dl className="mt-4 space-y-3 rounded-xl border border-line bg-canvas-warm p-3 text-xs">
          <div>
            <dt className="text-ink-secondary">Usage</dt>
            <dd className="mt-0.5 text-ink">{getMyFurnitureUsageSignal(effectiveItem)}</dd>
          </div>
          <div>
            <dt className="text-ink-secondary">Created</dt>
            <dd className="mt-0.5 text-ink">{formatDateTime(effectiveItem.createdAt)}</dd>
          </div>
          {!isEditing && supplier ? (
            <div>
              <dt className="text-ink-secondary">Supplier</dt>
              <dd className="mt-0.5 text-ink">{supplier}</dd>
            </div>
          ) : null}
          {!isEditing && priceLabel ? (
            <div>
              <dt className="text-ink-secondary">Price</dt>
              <dd className="mt-0.5 text-ink">{priceLabel}</dd>
            </div>
          ) : null}
          {!isEditing && productUrl ? (
            <div>
              <dt className="text-ink-secondary">View product</dt>
              <dd className="mt-0.5 break-all text-ink-secondary">
                <a
                  href={productUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline decoration-ink-secondary underline-offset-2 hover:text-ink"
                >
                  {productUrl}
                </a>
              </dd>
            </div>
          ) : null}
        </dl>

        {!isEditing && hasCommercialMetadata ? (
          <section className="mt-4 rounded-xl border border-line bg-canvas-warm p-3 text-xs">
            <h3 className="text-ink-secondary">Commercial</h3>
            {effectiveItem.partnerName ? (
              <p className="mt-2 text-ink">
                <span className="text-ink-secondary">Partner:</span> {effectiveItem.partnerName}
              </p>
            ) : null}
            {effectiveItem.hasExclusiveDiscount && effectiveItem.discountDisplayLabel ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="type-supporting inline-flex items-center rounded-full border border-line bg-canvas px-2.5 py-1 text-ink-secondary">
                  {effectiveItem.discountDisplayLabel}
                </span>
                {discountPercentLabel ? (
                  <span className="type-supporting text-ink-secondary">{discountPercentLabel}</span>
                ) : null}
              </div>
            ) : null}
            {effectiveItem.hasExclusiveDiscount && priceLabel && effectiveItem.discountedPriceText ? (
              <p className="mt-2 text-ink">
                <span className="text-ink-secondary line-through decoration-ink-secondary/80">{priceLabel}</span>{" "}
                <span className="font-medium text-ink">{effectiveItem.discountedPriceText}</span>
              </p>
            ) : null}
          </section>
        ) : null}

        {isEditing ? (
          <div className="mt-4 rounded-xl border border-line bg-canvas-warm p-3">
            <div className="grid gap-3">
              <input
                value={form.displayName}
                onChange={(event) => setForm({ ...form, displayName: event.target.value })}
                placeholder="Name"
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none transition focus:border-ink-secondary"
              />
              <input
                value={form.supplier}
                onChange={(event) => setForm({ ...form, supplier: event.target.value })}
                placeholder="Supplier"
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none transition focus:border-ink-secondary"
              />
              <input
                value={form.priceText}
                onChange={(event) => setForm({ ...form, priceText: event.target.value })}
                placeholder="Price (e.g. $499)"
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none transition focus:border-ink-secondary"
              />
              <input
                value={form.sourceUrl}
                onChange={(event) => setForm({ ...form, sourceUrl: event.target.value })}
                placeholder="Product link"
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none transition focus:border-ink-secondary"
              />
              <input
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
                placeholder="Category"
                className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none transition focus:border-ink-secondary"
              />
            </div>
            {saveError ? <p className="mt-2 text-xs text-danger">{saveError}</p> : null}
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                disabled={isSaving || isDeleting}
                onClick={() => void handleSave()}
                className={`${vibodeButtonClassName({ variant: "secondary", size: "standard" })} type-button`}
              >
                {isSaving ? "Saving..." : "Save"}
              </button>
              <button
                type="button"
                disabled={isSaving || isDeleting}
                onClick={handleCancel}
                className={`${vibodeButtonClassName({ variant: "outline", size: "standard" })} type-button`}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        <div className="mt-4 flex items-center gap-2">
          {!isEditing && productUrl ? (
            <button
              type="button"
              disabled={isActing || isSaving || isOpeningOutbound || isDeleting}
              onClick={() => void handleOpenOutbound()}
              className="rounded-lg border border-line px-3 py-2 text-xs font-medium text-ink transition hover:border-ink hover:text-ink disabled:opacity-50"
            >
              {isOpeningOutbound ? "Opening..." : ctaLabel}
            </button>
          ) : null}
          <button
            type="button"
            disabled={isActing || isSaving || isDeleting}
            onClick={() => onUseInRoom(effectiveItem!.id)}
            className={`${vibodeButtonClassName({ variant: "secondary", size: "standard" })} type-button`}
          >
            Use in Room
          </button>
          <button
            type="button"
            disabled={isActing || isSaving || isDeleting}
            onClick={() => void handleDelete()}
            className="type-supporting rounded-lg border border-danger px-3 py-2 font-medium text-danger transition hover:bg-danger/10 disabled:opacity-50"
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
        {outboundError ? <p className="mt-2 text-xs text-danger">{outboundError}</p> : null}
        {deleteError ? <p className="mt-2 text-xs text-danger">{deleteError}</p> : null}
        <p className="mt-2 type-supporting text-ink-secondary">
          Load this item into Paste-to-Place so you can place it in your room.
        </p>
      </aside>
    </div>
  );
}
