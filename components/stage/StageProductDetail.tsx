"use client";

import { useState } from "react";

import { vibodeButtonClassName } from "@/components/ui/VibodeButton";
import {
  favoriteKey,
  formatStagePrice,
  isStageCommercialActive,
  resolveStagePlacement,
  stageAssetById,
  stageProductById,
  stageVariantById,
  stageVariantsForProduct,
} from "@/lib/vibode-stage/catalog";
import { resolveEffectiveModelDimensions } from "@/lib/vibode-stage/model-dimensions";
import { stageAddLockKey } from "@/lib/vibode-stage/stage-runtime-placement";
import { useStageEditor } from "@/components/stage/StageEditorContext";
import { useBringForward } from "@/components/stage/BringForwardSession";
import { useRemoveAlignment } from "@/components/stage/RemoveAlignmentSession";
import { removeInspectionAllowsCatalogPlacement } from "@/lib/vibode-stage/remove-alignment";
import type {
  StageCatalogSnapshot,
  StageProduct,
  StageVariant,
} from "@/lib/vibode-stage/types";

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

function meaningfulPrimaryMaterial(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** An empty variant string clears the product value. Null or absence inherits it. */
function visiblePrimaryMaterial(
  product: StageProduct,
  variant: StageVariant | null,
): string | null {
  if (variant && variant.primaryMaterial !== undefined && variant.primaryMaterial !== null) {
    return meaningfulPrimaryMaterial(variant.primaryMaterial);
  }
  return meaningfulPrimaryMaterial(product.primaryMaterial);
}

function resolveSelectedVariantId(
  product: StageProduct,
  requestedVariantId: string,
  extraVariants: readonly StageVariant[],
  catalog: StageCatalogSnapshot,
): string {
  const currentId = requestedVariantId || product.defaultVariantId;
  const current = stageVariantById(currentId, extraVariants, catalog);
  if (
    current &&
    current.productId === product.productId &&
    isStageCommercialActive(current.status)
  ) {
    return currentId;
  }
  const fallback = stageVariantById(
    product.defaultVariantId,
    extraVariants,
    catalog,
  );
  if (fallback && isStageCommercialActive(fallback.status)) {
    return product.defaultVariantId;
  }
  return currentId;
}

export function StageProductDetail() {
  const stage = useStageEditor();
  const removeActive = useRemoveAlignment()?.active === true;
  const bringForwardEditing = useBringForward()?.editing === true;
  const placementOpen = removeInspectionAllowsCatalogPlacement(removeActive || bringForwardEditing);
  const product = stage.detailProductId
    ? stageProductById(stage.detailProductId, stage.extraProducts, stage.catalog)
    : null;
  const [requestedVariantId, setSelectedVariantId] = useState("");

  if (!product) return null;
  const selectedVariantId = resolveSelectedVariantId(
    product,
    requestedVariantId,
    stage.extraVariants,
    stage.catalog,
  );
  const variants = stageVariantsForProduct(
    product.productId,
    stage.extraVariants,
    stage.catalog,
  ).filter((item) => isStageCommercialActive(item.status));
  const variant = stageVariantById(
    selectedVariantId || product.defaultVariantId,
    stage.extraVariants,
    stage.catalog,
  );
  const placement = resolveStagePlacement({
    productId: product.productId,
    variantId: selectedVariantId || product.defaultVariantId,
    extras: stage.extraProducts,
    extraVariants: stage.extraVariants,
    catalog: stage.catalog,
  });
  const asset = placement ? stageAssetById(placement.assetId, stage.catalog) : null;
  const canAdd = Boolean(placement) && placementOpen;
  const addKey = stageAddLockKey(
    product.productId,
    selectedVariantId || product.defaultVariantId,
  );
  const addPending = stage.addPendingKey === addKey;
  const addError = stage.addErrorKey === addKey ? stage.addError : null;
  const favorited = stage.favorites.has(
    favoriteKey(product.productId, selectedVariantId || product.defaultVariantId),
  );
  const price = formatStagePrice(
    variant?.priceAmount ?? product.priceAmount,
    variant?.priceCurrency ?? product.priceCurrency,
  );
  const primaryMaterial = visiblePrimaryMaterial(product, variant);

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      data-stage-product-detail={product.productId}
      data-stage-selected-variant={selectedVariantId || product.defaultVariantId}
    >
      <button
        type="button"
        onClick={stage.closeProductDetail}
        className={`${vibodeButtonClassName({ variant: "outline", size: "compact" })} type-button-compact mb-3 self-start`}
      >
        ← Back
      </button>
      <div className="overflow-hidden rounded-lg bg-canvas-warm">
        {/* eslint-disable-next-line @next/next/no-img-element -- catalog hero images are STAGE fixtures or remote previews */}
        <img src={product.imageUrl} alt="" className="aspect-[4/3] w-full object-cover" />
      </div>
      <div className="mt-3 text-[10px] uppercase tracking-wide text-ink-secondary">{product.brand}</div>
      <div className="type-dialog-heading break-words text-ink">{product.name}</div>
      {price ? <div className="type-numeric mt-1 text-ink">{price}</div> : null}
      {variants.length > 1 ? (
        <label className="mt-3 block">
          <span className="sr-only">Variant</span>
          <select
            aria-label="Variant"
            value={selectedVariantId || product.defaultVariantId}
            onChange={(event) => setSelectedVariantId(event.target.value)}
            className={`type-input w-full rounded-md border border-line bg-canvas px-2.5 py-1.5 text-ink ${FOCUS}`}
          >
            {variants.map((item) => {
              const placeable = Boolean(resolveStagePlacement({
                productId: product.productId,
                variantId: item.variantId,
                extras: stage.extraProducts,
                extraVariants: stage.extraVariants,
                catalog: stage.catalog,
              }));
              return (
                <option
                  key={item.variantId}
                  value={item.variantId}
                  disabled={!placeable}
                >
                  {item.finishLabel || item.variantId}
                </option>
              );
            })}
          </select>
        </label>
      ) : null}
      {variant?.finishLabel ? (
        <div className="type-supporting mt-2 text-ink-secondary">{variant.finishLabel}</div>
      ) : null}
      {primaryMaterial ? (
        <div className="type-supporting mt-2 text-ink-secondary">{primaryMaterial}</div>
      ) : null}
      {asset ? (
        <div className="type-supporting mt-2 text-ink-secondary">
          {(() => {
            const size = resolveEffectiveModelDimensions(variant, asset) ?? {
              widthM: asset.authoredWidthM,
              depthM: asset.authoredDepthM,
              heightM: asset.authoredHeightM,
            };
            return `${size.widthM.toFixed(1)}m × ${size.depthM.toFixed(1)}m × ${size.heightM.toFixed(1)}m`;
          })()}
        </div>
      ) : (
        <div className="type-supporting mt-2 text-ink-secondary">
          3D model not available yet. Saved as a catalog product.
        </div>
      )}
      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          disabled={!canAdd || addPending}
          data-stage-add-pending={addPending ? "true" : "false"}
          title={placementOpen ? undefined : "Placement is paused during Remove inspection."}
          onClick={() => {
            if (!placementOpen) return;
            stage.addProductToRoom(
              product.productId,
              selectedVariantId || product.defaultVariantId,
            );
          }}
          className={`${vibodeButtonClassName({
            variant: "secondary",
            size: "standard",
            className: "min-w-0 grow",
          })} type-button`}
        >
          {addPending ? "Adding…" : "Add to Room"}
        </button>
        <button
          type="button"
          aria-label={favorited ? "Remove favorite" : "Favorite"}
          aria-pressed={favorited}
          onClick={() => stage.toggleFavorite(
            product.productId,
            selectedVariantId || product.defaultVariantId,
          )}
          className={vibodeButtonClassName({
            variant: "outline",
            size: "standard",
            iconOnly: true,
            selected: favorited,
          })}
        >
          {favorited ? "♥" : "♡"}
        </button>
      </div>
      {addError ? (
        <div className="type-supporting mt-2 text-amber-800" role="alert">
          {addError}
        </div>
      ) : null}
      {product.productUrl ? (
        <a
          href={product.productUrl}
          target="_blank"
          rel="noreferrer"
          className={`type-supporting mt-3 text-ink-secondary underline decoration-line underline-offset-2 hover:text-ink ${FOCUS}`}
        >
          View retailer product
        </a>
      ) : null}
    </div>
  );
}
