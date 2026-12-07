import type { MyFurnitureSortMode, MyFurnitureViewMode } from "@/lib/myFurniture";

type MyFurnitureToolbarProps = {
  viewMode: MyFurnitureViewMode;
  onViewModeChange: (next: MyFurnitureViewMode) => void;
  sort: MyFurnitureSortMode;
  onSortChange: (next: MyFurnitureSortMode) => void;
  itemCount: number;
  selectionMode: boolean;
  selectedCount: number;
  onToggleSelectionMode: () => void;
  onClearSelection: () => void;
  onBulkMove: () => void;
};

export function MyFurnitureToolbar({
  viewMode,
  onViewModeChange,
  sort,
  onSortChange,
  itemCount,
  selectionMode,
  selectedCount,
  onToggleSelectionMode,
  onClearSelection,
  onBulkMove,
}: MyFurnitureToolbarProps) {
  return (
    <section className="mt-3 rounded-xl border border-line bg-canvas-warm p-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="type-supporting text-ink-secondary">
          {itemCount} item{itemCount === 1 ? "" : "s"}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSelectionMode}
            className={`rounded-lg border px-3 py-1.5 text-xs transition ${
              selectionMode
                ? "border-ink-secondary bg-canvas-warm text-ink"
                : "border-line text-ink hover:border-ink hover:text-ink"
            }`}
          >
            {selectionMode ? "Selection on" : "Select"}
          </button>
          {selectionMode && selectedCount > 0 ? (
            <>
              <button
                type="button"
                onClick={onBulkMove}
                className="rounded-lg border border-line px-3 py-1.5 text-xs text-ink transition hover:border-ink hover:text-ink"
              >
                Move to Folder ({selectedCount})
              </button>
              <button
                type="button"
                onClick={onClearSelection}
                className="rounded-lg border border-line px-3 py-1.5 type-supporting text-ink-secondary transition hover:border-ink hover:text-ink"
              >
                Clear
              </button>
            </>
          ) : null}

          <div className="inline-flex rounded-lg border border-line bg-canvas p-0.5">
            <button
              type="button"
              onClick={() => onViewModeChange("grid")}
              className={`rounded-md px-2 py-1 text-xs transition ${
                viewMode === "grid"
                  ? "bg-canvas-warm text-ink"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              Grid
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("list")}
              className={`rounded-md px-2 py-1 text-xs transition ${
                viewMode === "list"
                  ? "bg-canvas-warm text-ink"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              List
            </button>
          </div>

          <label className="type-supporting text-ink-secondary" htmlFor="my-furniture-sort">
            Sort
          </label>
          <select
            id="my-furniture-sort"
            value={sort}
            onChange={(event) => onSortChange(event.target.value as MyFurnitureSortMode)}
            className="rounded-lg border border-line bg-canvas px-2 py-1.5 text-xs text-ink outline-none transition focus:border-ink-secondary"
          >
            <option value="recent">Most Recent</option>
            <option value="used">Most Used</option>
            <option value="oldest">Oldest</option>
          </select>
        </div>
      </div>
    </section>
  );
}
