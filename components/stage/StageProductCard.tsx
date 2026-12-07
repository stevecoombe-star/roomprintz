"use client";

import { vibodeButtonClassName } from "@/components/ui/VibodeButton";
import { favoriteKey } from "@/lib/vibode-stage/catalog";
import { formatStagePrice } from "@/lib/vibode-stage/catalog";
import type { StageProduct } from "@/lib/vibode-stage/types";

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

export function StageProductCard({
  product,
  favorited,
  added,
  canAdd,
  addPending = false,
  addError = null,
  onOpen,
  onToggleFavorite,
  onAdd,
}: {
  product: StageProduct;
  favorited: boolean;
  added: boolean;
  canAdd: boolean;
  addPending?: boolean;
  addError?: string | null;
  onOpen: () => void;
  onToggleFavorite: () => void;
  onAdd: () => void;
}) {
  const price = formatStagePrice(product.priceAmount, product.priceCurrency);
  return (
    <article
      className="group rounded-lg bg-canvas-warm p-1.5 transition hover:bg-canvas"
      data-stage-product-card={product.productId}
      data-favorite-key={favoriteKey(product.productId, product.defaultVariantId)}
    >
      <button
        type="button"
        onClick={onOpen}
        className={`block w-full overflow-hidden rounded-md bg-neutral-800 ${FOCUS}`}
        aria-label={`${product.name} details`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- catalog thumbnails are static STAGE fixtures or remote previews */}
        <img
          src={product.imageUrl}
          alt=""
          className="aspect-[4/3] w-full object-cover"
        />
      </button>
      <div className="mt-1.5 min-w-0 px-0.5">
        <div className="type-supporting line-clamp-2 min-h-[2.8em] break-words text-ink">{product.name}</div>
        <div className="truncate text-[10px] uppercase tracking-wide text-ink-secondary">
          {product.brand}
        </div>
        {price ? (
          <div className="type-numeric-compact mt-0.5 text-ink">{price}</div>
        ) : (
          <div className="type-supporting mt-0.5 text-ink-secondary">Price on request</div>
        )}
      </div>
      <div className="mt-1.5 flex items-center justify-between px-0.5">
        <button
          type="button"
          aria-label={favorited ? "Remove favorite" : "Favorite"}
          aria-pressed={favorited}
          onClick={onToggleFavorite}
          className={vibodeButtonClassName({
            variant: "outline",
            size: "compact",
            iconOnly: true,
            selected: favorited,
          })}
        >
          {favorited ? "♥" : "♡"}
        </button>
        <button
          type="button"
          aria-label={`Add ${product.name}`}
          disabled={!canAdd || addPending}
          data-stage-add-pending={addPending ? "true" : "false"}
          onMouseDown={(event) => {
            event.preventDefault();
          }}
          onClick={onAdd}
          className={`${vibodeButtonClassName({ variant: "outline", size: "compact" })} type-button-compact`}
        >
          {addPending ? "Adding…" : added ? "✓ Added" : "+"}
        </button>
      </div>
      {addError ? (
        <div className="mt-1 px-0.5 text-[11px] text-amber-800" role="alert">
          {addError}
        </div>
      ) : null}
    </article>
  );
}
