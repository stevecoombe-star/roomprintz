import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { StageProduct, StageVariant } from "@/lib/vibode-stage/types";

function source(path: string): string {
  return readFileSync(path, "utf8");
}

test("STAGE header, drawers, and image history use retail surfaces locally", () => {
  const editor = source("app/editor/page.tsx");
  const shell = source("components/stage/StageEditorShell.tsx");
  const header = source("components/stage/StageEditorHeader.tsx");
  const catalog = source("components/stage/StageCatalogDrawer.tsx");
  const card = source("components/stage/StageProductCard.tsx");
  const summary = source("components/stage/StageSummaryDrawer.tsx");
  const history = source("components/editor/ImageHistoryTimeline.tsx");
  const roomScale = source("components/stage/RoomScaleControl.tsx");
  const remove = source("components/stage/RemoveAlignmentSession.tsx");
  const forward = source("components/stage/BringForwardSession.tsx");
  const harmonize = source("components/stage/HarmonizeExperience.tsx");
  const furniture = source("components/stage/StageMyFurniturePanel.tsx");
  const canvas = source("components/editor/EditorCanvas.tsx");
  const toolbar = source("components/stage/StageFurnitureToolbar.tsx");

  assert.equal(editor.match(/<ImageHistoryTimeline/g)?.length, 1);
  assert.match(editor, /className="w-\[70vw\] max-w-\[1200px\]"/);
  assert.match(shell, /if \(!active \|\| !stage\) return children;/);
  assert.match(shell, /<StageEditorHeader \/>/);

  assert.match(header, /flex h-10 min-w-0 shrink-0 items-center justify-between gap-2 border-b border-line bg-canvas px-3 text-ink/);
  assert.match(header, /flex min-w-0 items-center gap-2 overflow-x-auto py-1 -my-1 px-1 -mx-1/);
  assert.match(header, /aria-label="Catalog"/);
  assert.match(header, /aria-label="My Furniture"/);
  assert.match(header, /aria-label="Undo"/);
  assert.match(header, /Summary →/);
  assert.match(header, /stage\.toggleCatalog/);
  assert.match(header, /stage\.undo\(\)/);
  assert.match(header, /<RoomScaleControl \/>/);
  assert.match(header, /<RemoveAlignmentControl/);
  assert.match(header, /<BringForwardControl \/>/);
  assert.match(header, /vibodeButtonClassName\(\{ variant: "outline", size: "compact", selected: catalogActive \}\)/);
  assert.match(header, /vibodeButtonClassName\(\{ variant: "outline", size: "compact", selected: furnitureActive \}\)/);
  assert.match(header, /vibodeButtonClassName\(\{ variant: "outline", size: "compact" \}\)/);
  assert.match(header, /selected: stage\.summaryOpen/);
  assert.equal((header.match(/type-button-compact/g) ?? []).length, 4);
  assert.doesNotMatch(header, /bg-action|type-button(?!-compact)|type-section-heading|typography="vibode"/);

  const roomScaleTrigger = roomScale.slice(0, roomScale.indexOf("Decrease room scale"));
  const roomScalePopover = roomScale.slice(roomScale.indexOf("Decrease room scale"));
  assert.match(roomScaleTrigger, /aria-expanded=\{open\}/);
  assert.match(roomScaleTrigger, /vibodeButtonClassName\(\{ variant: "outline", size: "compact" \}\)/);
  assert.match(roomScaleTrigger, /type-button-compact/);
  assert.doesNotMatch(roomScalePopover, /type-button/);
  assert.doesNotMatch(roomScaleTrigger, /selected:/);
  assert.doesNotMatch(roomScaleTrigger, /outline-focus/);
  assert.doesNotMatch(roomScalePopover, /vibodeButtonClassName/);
  const roomScaleShell = roomScale.slice(roomScale.indexOf('aria-label="Room scale"'), roomScale.indexOf("Decrease room scale"));
  assert.match(roomScaleShell, /w-\[280px\]/);
  assert.match(roomScaleShell, /border-line bg-canvas p-2 text-ink shadow-lg/);
  assert.match(roomScalePopover, /h-7 w-7/);
  assert.match(roomScalePopover, /w-12/);
  assert.match(roomScalePopover, /type-numeric-compact/);
  assert.match(roomScalePopover, /tabular-nums/);
  assert.match(roomScalePopover, /outline-focus/);
  const removeTrigger = remove.slice(0, remove.indexOf("function RemoveInspectionPanel"));
  const removeOverlayAt = remove.indexOf("export function RemoveAlignmentOverlay");
  const removePanel = remove.slice(remove.indexOf("function RemoveInspectionPanel"), removeOverlayAt);
  const removeOverlay = remove.slice(removeOverlayAt);
  assert.match(removeTrigger, /aria-pressed=\{session\.active\}/);
  assert.match(removeTrigger, /selected: session\.active/);
  assert.match(removeTrigger, /type-button-compact/);
  assert.doesNotMatch(removeTrigger, /variant: "primary"|variant: "secondary"/);
  assert.match(removePanel, /border-line bg-canvas text-ink shadow-lg/);
  assert.match(removePanel, /w-80/);
  assert.match(removePanel, /max-h-\[70vh\]/);
  assert.match(removePanel, /removeChromeClass\("secondary", false, "mt-2"\)/);
  assert.match(removePanel, /data-remove-objects="done"/);
  assert.match(removePanel, /data-remove-edit="cancel"/);
  assert.match(removePanel, /size: "compact"/);
  assert.doesNotMatch(removePanel, /variant: "primary"/);
  assert.doesNotMatch(removeOverlay, /vibodeButtonClassName|type-button|bg-canvas|outline-focus|border-line/);
  assert.match(removeOverlay, /data-remove-alignment-overlay="true"/);
  assert.match(removeOverlay, /<RemoveObjectOutlines/);
  assert.match(removeOverlay, /<RemoveBrushCanvas/);
  assert.match(remove, /aria-label="Remove"/);
  const forwardTrigger = forward.slice(0, forward.indexOf('data-bring-forward="panel"'));
  const forwardPanel = forward.slice(forward.indexOf('data-bring-forward="panel"'), forward.indexOf("export function BringForwardSelectionSurface"));
  const forwardSurface = forward.slice(forward.indexOf("export function BringForwardSelectionSurface"));
  assert.match(forwardTrigger, /aria-label="Bring Forward"/);
  assert.match(forwardTrigger, /aria-pressed=\{forward\.editing\}/);
  assert.match(forwardTrigger, /selected: forward\.editing/);
  assert.match(forward, /whitespace-nowrap/);
  assert.match(forwardTrigger, /type-button-compact/);
  assert.match(forwardTrigger, /variant: "outline" \| "secondary"/);
  assert.match(forwardPanel, /border-line bg-canvas text-ink shadow-lg/);
  assert.match(forwardPanel, /w-80/);
  assert.match(forwardPanel, /bringForwardChromeClass\("secondary"\)/);
  assert.match(forwardPanel, /bringForwardChromeClass\("outline", "mt-2 ml-1"\)/);
  assert.match(forwardPanel, /data-bring-forward="done"/);
  assert.match(forwardPanel, /data-bring-forward="cancel"/);
  assert.doesNotMatch(forwardPanel, /vibodeButtonClassName|variant: "primary"/);
  assert.doesNotMatch(forwardSurface, /vibodeButtonClassName|bg-canvas|type-button/);
  const harmonizeTrigger = harmonize.slice(0, harmonize.indexOf("harmonize-disclosure-title"));
  const harmonizeDialog = harmonize.slice(harmonize.indexOf("harmonize-disclosure-title"));
  assert.match(harmonizeTrigger, /aria-label="Harmonize"/);
  assert.match(harmonizeTrigger, /vibodeButtonClassName\(\{ variant: "outline", size: "compact" \}\)/);
  assert.doesNotMatch(harmonizeTrigger, /selected:/);
  assert.doesNotMatch(harmonizeTrigger, /variant: "primary"|variant: "secondary"/);
  assert.match(harmonizeTrigger, /type-button-compact/);
  assert.match(harmonizeDialog, /border-line bg-canvas p-4 text-ink shadow-xl/);
  assert.match(harmonizeDialog, /type-dialog-heading text-ink/);
  assert.match(harmonizeDialog, /variant: "outline", size: "standard"/);
  assert.match(harmonizeDialog, /variant: "secondary", size: "standard"/);
  assert.doesNotMatch(harmonizeDialog, /variant: "primary"/);

  assert.match(catalog, /furniturePanel \? "border-line bg-canvas text-ink" : "border-line bg-canvas text-ink"/);
  assert.match(catalog, /w-\[340px\]/);
  assert.match(catalog, /data-stage-catalog-scroller="true"/);
  assert.match(catalog, /grid grid-cols-2 gap-2/);
  assert.match(catalog, /aria-label="Search furniture"/);
  assert.match(catalog, /placeholder="Search furniture\.\.\."/);
  assert.match(catalog, /aria-label="Preview product link"/);
  assert.match(catalog, /Can’t find it here\? Bring your own\./);
  assert.match(catalog, /mt-3 min-h-0 flex-1 overflow-y-auto bg-canvas pr-1 text-ink/);
  assert.doesNotMatch(catalog, /bg-neutral-950 pr-1 text-neutral-100/);
  assert.match(catalog, /<StageMyFurniturePanel/);
  assert.match(card, /aspect-\[4\/3\] w-full object-cover/);
  assert.match(card, /bg-neutral-800/);
  assert.match(card, /bg-canvas-warm/);
  assert.match(source("components/stage/PersonalFurniturePreview.tsx"), /relative h-24 overflow-hidden rounded-md bg-neutral-900/);
  assert.doesNotMatch(furniture, /bg-neutral-900/);

  assert.match(summary, /border-l border-line bg-canvas text-ink/);
  assert.match(summary, /w-\[340px\]/);
  assert.match(summary, /h-12 w-12 shrink-0 overflow-hidden rounded-md bg-canvas-warm/);
  assert.match(summary, /Estimated total/);
  assert.match(summary, /Shop This Room/);
  assert.match(summary, /disabled=\{!summary\.shoppable\}/);
  assert.match(summary, /variant: "outline",\n\s+size: "standard",\n\s+className: "mt-3 w-full"/);
  assert.match(summary, /type-section-heading text-ink">Summary/);
  assert.match(summary, /type-numeric-compact text-ink/);
  assert.match(summary, /\}\)\} type-button`/);
  assert.match(catalog, /type-section-heading text-ink/);
  assert.match(catalog, /furniturePanel \? "type-section-heading text-ink" : "type-section-heading text-ink"/);
  assert.match(card, /type-numeric-compact/);
  assert.match(card, /type-supporting line-clamp-2 min-h-\[2\.8em\] break-words text-ink/);
  assert.doesNotMatch(card, /type-supporting truncate text-ink/);
  const cardCopy = card.slice(card.indexOf("mt-1.5 min-w-0"), card.indexOf("mt-1.5 flex items-center"));
  assert.ok(cardCopy.indexOf("{product.name}") < cardCopy.indexOf("{product.brand}"));
  assert.doesNotMatch(card, /Multiple finishes|primaryMaterial/);
  assert.match(summary, /aria-label="Close summary"/);
  assert.match(summary, /iconOnly: true/);
  assert.doesNotMatch(summary, /variant: "primary"/);
  assert.match(catalog, /selected: stage\.catalogPinned/);
  assert.match(catalog, /aria-label="Collapse catalog"/);
  assert.match(catalog, /type="submit"/);
  assert.match(catalog, /role="tablist"/);
  assert.doesNotMatch(catalog.slice(catalog.indexOf('role="tablist"'), catalog.indexOf("type=\"submit\"")), /vibodeButtonClassName/);
  assert.match(card, /aria-pressed=\{favorited\}/);
  assert.match(card, /iconOnly: true/);
  assert.match(card, /Adding…/);
  assert.match(card, /✓ Added/);
  assert.doesNotMatch(card.slice(0, card.indexOf("aria-label={favorited")), /vibodeButtonClassName\(/);
  assert.doesNotMatch(history, /vibodeButtonClassName/);

  assert.match(history, /border border-line bg-canvas px-3 py-2/);
  assert.match(history, /Image History/);
  assert.match(history, /border-sky-400\/70 ring-1 ring-sky-400\/50/);
  assert.match(history, /On canvas/);
  assert.match(history, /No SETUP images yet/);
  assert.match(history, /h-9 w-9 shrink-0 overflow-hidden rounded border border-line bg-canvas-warm/);
  assert.match(history, /overflow-x-auto/);

  assert.match(editor, /<VibodeWordmark className="h-8 w-auto shrink-0 text-ink-secondary" \/>/);
  assert.match(editor, /h-\[70vh\] w-\[70vw\] max-w-\[1200px\]/);
  assert.match(editor, /data-editor-right-panel-surface="workflow"/);
  assert.match(editor, /border-l border-line bg-canvas/);
  assert.match(editor, /canvasMatte="retail"/);
  assert.match(canvas, /EDITOR_RETAIL_CANVAS_MATTE/);
  assert.match(source("lib/editor/retail-canvas-matte.ts"), /export const EDITOR_RETAIL_CANVAS_MATTE = "#FCF9F4"/);
  assert.match(canvas, /fill=\{canvasMatte === "retail" \? EDITOR_RETAIL_CANVAS_MATTE : "#0a0a0a"\}/);
  assert.match(canvas, /"absolute inset-0 overflow-hidden bg-neutral-950"/);
  assert.match(toolbar, /bg-neutral-950\/90/);
  assert.doesNotMatch(harmonize, /bg-neutral-950 p-4 shadow-xl/);
  const stageSources = [header, roomScale, remove, forward, harmonize]
    .map((text) => text.replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n', ""))
    .join("\n");
  const utilitySources = [catalog, card, summary]
    .map((text) => text.replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n', ""))
    .join("\n");
  assert.doesNotMatch(
    [editor
      .replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n', "")
      .replace('import { vibodeTypographyVariables } from "@/lib/typography/fonts";\n', "")
      .replace("${vibodeTypographyVariables}", ""), stageSources, utilitySources, history].join("\n"),
    /VibodeButton|VibodeIconButton|vibodeTypographyVariables|type-page-heading|bg-action|bg-quiet/,
  );
});

test("Product Detail uses the light retail system without changing placement", () => {
  const detail = source("components/stage/StageProductDetail.tsx");
  const catalog = source("components/stage/StageCatalogDrawer.tsx");
  const summary = source("components/stage/StageSummaryDrawer.tsx");

  assert.match(detail, /type-dialog-heading break-words text-ink">\{product\.name\}/);
  assert.doesNotMatch(detail, /truncate/);
  assert.match(detail, /type-numeric mt-1 text-ink/);
  assert.match(detail, /aspect-\[4\/3\] w-full object-cover/);
  assert.match(detail, /variant: "outline", size: "compact" \}\)\} type-button-compact mb-3 self-start/);
  assert.match(detail, /← Back/);
  const addCall = detail.slice(detail.indexOf("variant: \"secondary\""), detail.indexOf("Adding…"));
  assert.match(addCall, /size: "standard"/);
  assert.match(addCall, /type-button/);
  assert.doesNotMatch(addCall, /selected:/);
  assert.match(detail, /Adding…/);
  assert.match(detail, /Add to Room/);
  assert.match(detail, /focus-visible:outline-focus/);
  assert.match(detail, /aria-label=\{favorited \? "Remove favorite" : "Favorite"\}/);
  assert.match(detail, /iconOnly: true/);
  assert.match(detail, /selected: favorited/);
  assert.match(detail, /target="_blank"/);
  assert.match(detail, /rel="noreferrer"/);
  assert.match(detail, /View retailer product/);
  assert.match(detail, /addProductToRoom\(\s*product\.productId,\s*selectedVariantId/);
  assert.match(detail, /toggleFavorite\(\s*product\.productId,\s*selectedVariantId/);
  assert.match(detail, /variants\.length > 1/);
  assert.match(detail, /disabled=\{!placeable\}/);
  assert.match(detail, /3D model not available yet\. Saved as a catalog product\./);
  assert.match(detail, /visiblePrimaryMaterial\(product, variant\)/);
  assert.match(detail, /variant\.primaryMaterial !== undefined && variant\.primaryMaterial !== null/);
  assert.match(detail, /\{primaryMaterial \? \(/);
  assert.doesNotMatch(detail, /dangerouslySetInnerHTML|>Material</);
  assert.doesNotMatch(detail, /partnerId|Demo Furniture|variant: "primary"/);
  assert.match(catalog, /furniturePanel \? "border-line bg-canvas text-ink" : "border-line bg-canvas text-ink"/);
  assert.match(catalog, /furniturePanel \? "type-section-heading text-ink" : "type-section-heading text-ink"/);
  assert.match(summary, /variant: "outline",\n\s+size: "standard",\n\s+className: "mt-3 w-full"/);
  assert.doesNotMatch(summary, /variant: "secondary"|type-dialog-heading/);
  assert.doesNotMatch(detail, /Shop This Room/);
  assert.ok(detail.indexOf("variant?.finishLabel") < detail.indexOf("{primaryMaterial ?"));
  assert.ok(detail.indexOf("{primaryMaterial ?") < detail.indexOf("resolveEffectiveModelDimensions(variant, asset)"));
});

function materialProduct(primaryMaterial?: string | null): StageProduct {
  return {
    productId: "product-1",
    brand: "Atelier",
    name: "Linen sofa",
    retailer: "Atelier",
    categoryId: "living-room",
    subcategoryId: null,
    productUrl: null,
    imageUrl: "https://example.test/sofa.jpg",
    priceAmount: 1200,
    priceCurrency: "USD",
    defaultVariantId: "variant-1",
    collectionIds: [],
    source: "partner_catalog",
    partnerId: null,
    primaryMaterial,
  };
}

function materialVariant(primaryMaterial?: string | null): StageVariant {
  return {
    variantId: "variant-1",
    productId: "product-1",
    assetId: null,
    finishLabel: "Natural",
    sku: null,
    priceAmount: 1200,
    priceCurrency: "USD",
    productUrl: null,
    primaryMaterial,
  };
}

function meaningfulPrimaryMaterial(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function visiblePrimaryMaterial(
  product: StageProduct,
  variant: StageVariant | null,
): string | null {
  if (variant && variant.primaryMaterial !== undefined && variant.primaryMaterial !== null) {
    return meaningfulPrimaryMaterial(variant.primaryMaterial);
  }
  return meaningfulPrimaryMaterial(product.primaryMaterial);
}

test("primary material renders only a meaningful existing value", () => {
  const detail = source("components/stage/StageProductDetail.tsx");
  const implementation = detail.slice(
    detail.indexOf("function meaningfulPrimaryMaterial"),
    detail.indexOf("function resolveSelectedVariantId"),
  );
  assert.match(implementation, /const trimmed = value\.trim\(\);\n {2}return trimmed\.length > 0 \? trimmed : null;/);
  assert.match(implementation, /variant\.primaryMaterial !== undefined && variant\.primaryMaterial !== null/);
  assert.match(implementation, /return meaningfulPrimaryMaterial\(variant\.primaryMaterial\);/);
  assert.match(implementation, /return meaningfulPrimaryMaterial\(product\.primaryMaterial\);/);
  const inherited = materialProduct("Chenille Helios");
  assert.equal(visiblePrimaryMaterial(inherited, materialVariant(null)), "Chenille Helios");
  assert.equal(visiblePrimaryMaterial(inherited, null), "Chenille Helios");
  assert.equal(visiblePrimaryMaterial(inherited, materialVariant(undefined)), "Chenille Helios");
  assert.equal(visiblePrimaryMaterial(inherited, materialVariant("  Oak  ")), "Oak");
  assert.equal(visiblePrimaryMaterial(inherited, materialVariant("")), null);
  assert.equal(visiblePrimaryMaterial(inherited, materialVariant("   ")), null);
  assert.equal(visiblePrimaryMaterial(materialProduct(null), null), null);
  assert.equal(visiblePrimaryMaterial(materialProduct(""), null), null);
  assert.equal(visiblePrimaryMaterial(materialProduct("   "), materialVariant(null)), null);
});
