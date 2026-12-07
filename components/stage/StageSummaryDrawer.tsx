"use client";

import { useStageEditor } from "@/components/stage/StageEditorContext";
import { vibodeButtonClassName } from "@/components/ui/VibodeButton";
import {
  buildStageSummary,
  formatEstimatedTotal,
  formatSummaryQuantityPrice,
  summaryItemCountLabel,
} from "@/lib/vibode-stage/summary";
import { STAGE_SUMMARY_WIDTH_PX } from "@/lib/vibode-stage/types";

export function StageSummaryDrawer() {
  const stage = useStageEditor();
  const summary = buildStageSummary({
    objects: stage.objects,
    extraProducts: stage.extraProducts,
    extraVariants: stage.extraVariants,
    catalog: stage.catalog,
  });

  return (
    <aside
      className={`flex h-full shrink-0 flex-col overflow-hidden border-l border-line bg-canvas text-ink transition-[width] duration-200 ${
        stage.summaryOpen ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      style={{ width: stage.summaryOpen ? STAGE_SUMMARY_WIDTH_PX : 0 }}
      data-stage-summary={stage.summaryOpen ? "open" : "closed"}
      aria-hidden={!stage.summaryOpen}
    >
      <div className="flex min-h-0 w-[340px] flex-1 flex-col">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="type-section-heading text-ink">Summary</div>
          <button
            type="button"
            aria-label="Close summary"
            onClick={stage.closeSummary}
            className={vibodeButtonClassName({
              variant: "outline",
              size: "compact",
              iconOnly: true,
            })}
          >
            ×
          </button>
        </div>
        <div className="type-supporting px-4 text-ink-secondary">
          {summaryItemCountLabel(summary.itemCount)}
        </div>
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-4 pb-3">
          {summary.lines.length === 0 ? (
            <div className="type-supporting py-8 text-ink-secondary">
              Nothing placed in this version yet.
            </div>
          ) : (
            <ul className="space-y-3">
              {summary.lines.map((line) => (
                <li
                  key={line.key}
                  className="flex gap-3 border-b border-line pb-3"
                  data-stage-summary-line={line.key}
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-canvas-warm">
                    {line.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- summary thumbs follow catalog sources
                      <img src={line.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10px] uppercase tracking-wide text-ink-secondary">
                      {line.brand}
                    </div>
                    <div className="type-supporting truncate text-ink">{line.name}</div>
                    {line.variantLabel ? (
                      <div className="truncate text-[11px] text-ink-secondary">{line.variantLabel}</div>
                    ) : null}
                    <div className="type-numeric-compact mt-0.5 text-ink">
                      {formatSummaryQuantityPrice(line.unitPrice, line.currency, line.quantity)}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="sticky bottom-0 border-t border-line bg-canvas px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="type-supporting text-ink-secondary">Estimated total</span>
            <span className="type-numeric-compact text-ink">
              {formatEstimatedTotal(summary.estimatedTotal, summary.currency)}
            </span>
          </div>
          <button
            type="button"
            disabled={!summary.shoppable}
            className={`${vibodeButtonClassName({
              variant: "outline",
              size: "standard",
              className: "mt-3 w-full",
            })} type-button`}
          >
            Shop This Room
          </button>
        </div>
      </div>
    </aside>
  );
}
