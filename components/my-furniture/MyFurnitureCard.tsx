import {
  getMyFurnitureDisplayTitle,
  getMyFurniturePriceLabel,
  getMyFurniturePreferredImageUrl,
  getMyFurnitureSubtitle,
  getMyFurnitureUsageSignal,
  type MyFurnitureItem,
} from "@/lib/myFurniture";

type MyFurnitureCardProps = {
  item: MyFurnitureItem;
  onOpen: (item: MyFurnitureItem) => void;
  onUseInRoom: (itemId: string) => void;
  onMoveToFolder: (itemId: string) => void;
  selectionMode: boolean;
  isSelected: boolean;
  onToggleSelected: (itemId: string) => void;
  isActing?: boolean;
};

function formatDate(value: string | null): string {
  if (!value) return "Unknown date";
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return "Unknown date";
  return new Date(parsed).toLocaleDateString();
}

export function MyFurnitureCard({
  item,
  onOpen,
  onUseInRoom,
  onMoveToFolder,
  selectionMode,
  isSelected,
  onToggleSelected,
  isActing = false,
}: MyFurnitureCardProps) {
  const imageUrl = getMyFurniturePreferredImageUrl(item);
  const title = getMyFurnitureDisplayTitle(item);
  const usage = getMyFurnitureUsageSignal(item);
  const subtitle = getMyFurnitureSubtitle(item);
  const priceLabel = getMyFurniturePriceLabel(item);

  return (
    <article
      className="group relative overflow-visible rounded-2xl bg-canvas-warm transition hover:bg-canvas-warm"
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(item);
        }
      }}
    >
      <div className="relative">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[rgb(237,237,237)] ring-1 ring-black/5">
          {imageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element -- image URLs are user/item-provided and rendered with fixed card sizing */
            <img src={imageUrl} alt={title} className="h-full w-full object-contain p-3" loading="lazy" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-canvas px-4 type-supporting text-ink-secondary">
              No preview
            </div>
          )}
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 rounded-t-xl bg-gradient-to-b from-black/10 to-transparent opacity-0 transition group-hover:opacity-100" />
        <div className="absolute left-2 top-2 flex items-center gap-2">
          {selectionMode ? (
            <label
              className="pointer-events-auto inline-flex items-center gap-1 rounded-md border border-line bg-canvas/95 px-2 py-1 text-[11px] text-ink"
              onClick={(event) => event.stopPropagation()}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleSelected(item.id)}
                className="h-3.5 w-3.5 accent-ink"
              />
              Select
            </label>
          ) : null}
        </div>
        <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition group-hover:opacity-100">
          <details
            className="pointer-events-auto relative"
            onClick={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <summary className="flex cursor-pointer list-none items-center rounded-md border border-ink-secondary bg-canvas/95 px-2 py-1 text-[11px] text-ink transition hover:border-ink">
              ...
            </summary>
            <div className="absolute right-0 z-10 mt-1 w-40 rounded-md border border-line bg-canvas p-1 shadow-xl">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onMoveToFolder(item.id);
                }}
                className="w-full rounded px-2 py-1.5 text-left text-xs text-ink transition hover:bg-quiet-hover"
              >
                Move to Folder
              </button>
            </div>
          </details>
          <button
            type="button"
            disabled={isActing}
            onClick={(event) => {
              event.stopPropagation();
              onUseInRoom(item.id);
            }}
            className="rounded-md border border-ink-secondary bg-canvas/95 px-2 py-1 text-[11px] text-ink transition hover:border-ink disabled:opacity-50"
          >
            Use in Room
          </button>
        </div>
      </div>

      <div className="space-y-1 px-1 pb-2 pt-2">
        <div className="line-clamp-2 break-words text-sm font-medium text-ink" title={title}>
          {title}
        </div>
        <div className="truncate type-supporting text-ink-secondary" title={subtitle}>
          {subtitle}
        </div>
        {priceLabel ? (
          <div className="truncate type-supporting text-ink-secondary" title={priceLabel}>
            {priceLabel}
          </div>
        ) : null}
        <div className="truncate text-[11px] text-ink-secondary">
          {usage} • Added {formatDate(item.createdAt)}
        </div>
      </div>
    </article>
  );
}
