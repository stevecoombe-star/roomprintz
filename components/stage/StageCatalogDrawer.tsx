"use client";

import { useCallback, useLayoutEffect, useRef } from "react";

import { StageMyFurniturePanel } from "@/components/stage/StageMyFurniturePanel";
import { vibodeButtonClassName } from "@/components/ui/VibodeButton";
import { StageProductCard } from "@/components/stage/StageProductCard";
import { StageProductDetail } from "@/components/stage/StageProductDetail";
import { useBringForward } from "@/components/stage/BringForwardSession";
import { useRemoveAlignment } from "@/components/stage/RemoveAlignmentSession";
import {
  allStageProducts,
  useStageEditor,
} from "@/components/stage/StageEditorContext";
import {
  favoriteKey,
  STAGE_BROWSE_CATEGORIES,
  stageProductById,
  visibleStageCollections,
} from "@/lib/vibode-stage/catalog";
import { visibleStageCatalogProducts } from "@/lib/vibode-stage/catalog-query";
import { resolveStagePlacement } from "@/lib/vibode-stage/catalog";
import { removeInspectionAllowsCatalogPlacement } from "@/lib/vibode-stage/remove-alignment";
import { stageAddLockKey } from "@/lib/vibode-stage/stage-runtime-placement";
import {
  STAGE_CATALOG_MODES,
  STAGE_CATALOG_WIDTH_PX,
} from "@/lib/vibode-stage/types";

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
const FIELD =
  "rounded-md border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink outline-none placeholder:text-ink-secondary/70 focus:border-ink-secondary";

export function StageCatalogDrawer() {
  const stage = useStageEditor();
  const removeActive = useRemoveAlignment()?.active === true;
  const bringForwardEditing = useBringForward()?.editing === true;
  const placementOpen = removeInspectionAllowsCatalogPlacement(removeActive || bringForwardEditing);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const pendingScrollTopRef = useRef<number | null>(null);
  const products = allStageProducts(stage.extraProducts, stage.catalog);
  const visible = visibleStageCatalogProducts({
    products,
    variants: [...stage.catalog.variants, ...stage.extraVariants],
    partners: stage.catalog.partners,
    catalog: stage.catalog,
    mode: stage.catalogMode,
    query: stage.catalogQuery,
    categoryId: stage.catalogCategoryId,
    subcategoryId: stage.catalogSubcategoryId,
    collectionId: stage.collectionId,
    favoriteKeys: stage.favorites,
    favoriteKeyFor: (product) => favoriteKey(product.productId, product.defaultVariantId),
    recentlyUsedProductIds: stage.recentlyUsedProductIds,
  });
  const category = STAGE_BROWSE_CATEGORIES.find((item) => item.id === stage.catalogCategoryId);
  const furniturePanel = stage.drawerPanel === "furniture";

  useLayoutEffect(() => {
    if (pendingScrollTopRef.current == null && scrollerRef.current) {
      scrollerRef.current.scrollTop = 0;
    }
  }, [stage.catalogMode]);

  useLayoutEffect(() => {
    const pending = pendingScrollTopRef.current;
    const scroller = scrollerRef.current;
    if (pending == null || !scroller) return;
    scroller.scrollTop = pending;
    pendingScrollTopRef.current = null;
  });

  const addProductPreservingScroll = useCallback((productId: string, variantId?: string | null) => {
    if (!placementOpen) return;
    const scroller = scrollerRef.current;
    if (scroller) pendingScrollTopRef.current = scroller.scrollTop;
    stage.addProductToRoom(productId, variantId);
  }, [placementOpen, stage]);

  return (
    <aside
      className={`flex h-full shrink-0 flex-col overflow-hidden border-r ${
        furniturePanel ? "border-line bg-canvas text-ink" : "border-line bg-canvas text-ink"
      } ${
        stage.catalogMotion === "smooth" ? "transition-[width] duration-200" : ""
      } ${
        stage.catalogSettled && stage.catalogOpen ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      style={{ width: stage.catalogSettled && stage.catalogOpen ? STAGE_CATALOG_WIDTH_PX : 0 }}
      data-stage-catalog={
        stage.catalogSettled ? (stage.catalogOpen ? "open" : "closed") : "pending"
      }
      data-stage-catalog-pinned={stage.catalogPinned ? "true" : "false"}
      data-catalog-placement={placementOpen ? "open" : "blocked"}
      data-stage-catalog-authority={stage.catalogAuthority}
      data-stage-catalog-mode={stage.catalogMode}
      data-stage-drawer-panel={stage.drawerPanel}
      aria-hidden={!stage.catalogSettled || !stage.catalogOpen}
    >
      <div className="flex min-h-0 w-[340px] flex-1 flex-col px-3 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className={furniturePanel ? "type-section-heading text-ink" : "type-section-heading text-ink"}>
            {stage.drawerPanel === "furniture" ? "My Furniture" : "Catalog"}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-pressed={stage.catalogPinned}
              aria-label={stage.catalogPinned ? "Unpin catalog" : "Pin catalog"}
              onClick={stage.catalogPinned ? stage.collapseCatalog : stage.pinCatalog}
              className={
                furniturePanel
                  ? `${vibodeButtonClassName({
                      variant: "outline",
                      size: "compact",
                      selected: stage.catalogPinned,
                    })} type-button-compact`
                  : `${vibodeButtonClassName({
                      variant: "outline",
                      size: "compact",
                      selected: stage.catalogPinned,
                    })} type-button-compact`
              }
            >
              {stage.catalogPinned ? "Pinned" : "Pin"}
            </button>
            <button
              type="button"
              aria-label="Collapse catalog"
              onClick={stage.collapseCatalog}
              className={
                furniturePanel
                  ? `${vibodeButtonClassName({ variant: "outline", size: "compact" })} type-button-compact`
                  : `${vibodeButtonClassName({ variant: "outline", size: "compact" })} type-button-compact`
              }
            >
              Collapse
            </button>
          </div>
        </div>

        {stage.drawerPanel === "furniture" ? (
          <StageMyFurniturePanel placementOpen={placementOpen} />
        ) : stage.detailProductId ? (
          <div className="mt-3 min-h-0 flex-1 overflow-y-auto bg-canvas pr-1 text-ink">
            <StageProductDetail />
          </div>
        ) : (
          <>
            <input
              value={stage.catalogQuery}
              onChange={(event) => stage.setCatalogQuery(event.target.value)}
              aria-label="Search furniture"
              placeholder="Search furniture..."
              className={`mt-3 w-full ${FIELD}`}
            />
            <div className="mt-3 flex flex-wrap gap-1" role="tablist" aria-label="Catalog modes">
              {STAGE_CATALOG_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  role="tab"
                  aria-selected={stage.catalogMode === mode.id}
                  onClick={() => stage.setCatalogMode(mode.id)}
                  className={`rounded-md px-2 py-1 text-[11px] ${FOCUS} ${
                    stage.catalogMode === mode.id
                      ? "bg-canvas-warm text-ink"
                      : "text-ink-secondary hover:bg-canvas-warm hover:text-ink"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {stage.catalogMode === "browse" ? (
              <div className="mt-3 flex flex-wrap gap-1">
                {STAGE_BROWSE_CATEGORIES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => stage.setCatalogCategoryId(
                      stage.catalogCategoryId === item.id ? null : item.id,
                    )}
                    className={`rounded-full border px-2 py-0.5 text-[10px] ${FOCUS} ${
                      stage.catalogCategoryId === item.id
                        ? "border-ink-secondary bg-canvas-warm text-ink"
                        : "border-line text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ) : null}

            {stage.catalogMode === "browse" && category && category.subcategories.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1">
                {category.subcategories.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => stage.setCatalogSubcategoryId(
                      stage.catalogSubcategoryId === item.id ? null : item.id,
                    )}
                    className={`rounded-full px-2 py-0.5 text-[10px] ${FOCUS} ${
                      stage.catalogSubcategoryId === item.id
                        ? "bg-canvas-warm text-ink"
                        : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ) : null}

            {stage.catalogMode === "collections" ? (
              <div className="mt-3 flex flex-wrap gap-1">
                {visibleStageCollections(stage.catalog).map((collection) => (
                  <button
                    key={collection.collectionId}
                    type="button"
                    onClick={() => stage.setCollectionId(collection.collectionId)}
                    className={`rounded-full border px-2 py-0.5 text-[10px] ${FOCUS} ${
                      stage.collectionId === collection.collectionId
                        ? "border-ink-secondary bg-canvas-warm text-ink"
                        : "border-line text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {collection.name}
                  </button>
                ))}
              </div>
            ) : null}

            <div
              ref={scrollerRef}
              className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1 [overflow-anchor:none]"
              data-stage-catalog-scroller="true"
            >
              {visible.length === 0 ? (
                <div className="type-supporting py-8 text-center text-ink-secondary">
                  Nothing here yet.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {visible.map((product) => (
                    <CatalogCard
                      key={product.productId}
                      productId={product.productId}
                      placementOpen={placementOpen}
                      onAdd={addProductPreservingScroll}
                    />
                  ))}
                </div>
              )}
            </div>

            <form
              className="mt-3 border-t border-line pt-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (!placementOpen) return;
                void stage.pasteProductLink();
              }}
            >
              <div className="text-[11px] text-ink-secondary">Can’t find it here? Bring your own.</div>
              <div className="mt-2 flex gap-1.5">
                <input
                  value={stage.pasteUrl}
                  onChange={(event) => stage.setPasteUrl(event.target.value)}
                  placeholder="Paste product link"
                  className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-2 py-1.5 text-xs text-ink outline-none placeholder:text-ink-secondary/70 focus:border-ink-secondary"
                />
                <button
                  type="submit"
                  aria-label="Preview product link"
                  disabled={!placementOpen || stage.pasteBusy}
                  title={placementOpen ? undefined : "Placement is paused during Remove inspection."}
                  className={`${vibodeButtonClassName({ variant: "outline", size: "compact" })} type-button-compact`}
                >
                  {stage.pasteBusy ? "…" : "+"}
                </button>
              </div>
              {stage.pasteError ? (
                <div className="mt-1.5 text-[11px] text-amber-800">{stage.pasteError}</div>
              ) : null}
            </form>
          </>
        )}
      </div>
    </aside>
  );
}

function CatalogCard({
  productId,
  placementOpen,
  onAdd,
}: {
  productId: string;
  placementOpen: boolean;
  onAdd: (productId: string, variantId?: string | null) => void;
}) {
  const stage = useStageEditor();
  const product = stageProductById(productId, stage.extraProducts, stage.catalog);
  if (!product) return null;
  const canAdd = Boolean(resolveStagePlacement({
    productId: product.productId,
    variantId: product.defaultVariantId,
    extras: stage.extraProducts,
    extraVariants: stage.extraVariants,
    catalog: stage.catalog,
  }));
  const addKey = stageAddLockKey(product.productId, product.defaultVariantId);
  return (
    <StageProductCard
      product={product}
      favorited={stage.favorites.has(favoriteKey(product.productId, product.defaultVariantId))}
      added={stage.addedProductId === product.productId}
      canAdd={canAdd && placementOpen}
      addPending={stage.addPendingKey === addKey}
      addError={stage.addErrorKey === addKey ? stage.addError : null}
      onOpen={() => stage.openProductDetail(product.productId)}
      onToggleFavorite={() => stage.toggleFavorite(product.productId, product.defaultVariantId)}
      onAdd={() => onAdd(product.productId, product.defaultVariantId)}
    />
  );
}
