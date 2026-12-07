import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path: string): string {
  return readFileSync(path, "utf8");
}

function mainEditorHeader(editor: string): string {
  const start = editor.indexOf(
    '<header className="flex h-12 shrink-0 items-center justify-between border-b border-line bg-canvas px-4 text-ink">',
  );
  const end = editor.indexOf("</header>", start);
  assert.ok(start >= 0 && end > start);
  return editor.slice(start, end);
}

function workflowAdoptionRegion(editor: string): string {
  const start = editor.indexOf('data-editor-right-panel-surface="workflow"');
  const end = editor.indexOf('<div className="type-section-heading">Versions</div>', start);
  assert.ok(start >= 0 && end > start);
  return editor.slice(start, end);
}

function versionShelfUtilities(editor: string): string {
  const start = editor.indexOf('<div className="type-section-heading">Versions</div>');
  const end = editor.indexOf('id="versions-panel-body"', start);
  assert.ok(start >= 0 && end > start);
  return editor.slice(start, end);
}

function versionRowUtilities(editor: string): string {
  const start = editor.indexOf("w-[68px]");
  const end = editor.indexOf("const renderCollapsedVersionShelf");
  assert.ok(start >= 0 && end > start);
  return editor.slice(start, end);
}

test("the editor shell uses the retail surround and the official wordmark", () => {
  const editor = source("app/editor/page.tsx");
  const wordmark = source("components/brand/VibodeWordmark.tsx");
  const canvas = source("components/editor/EditorCanvas.tsx");
  const mode = source("components/afc-3d/EditorViewportModeControl.tsx");
  const toolbar = source("components/stage/StageFurnitureToolbar.tsx");

  assert.match(editor, /scheme-light fixed inset-0 z-0 flex min-h-0 flex-col overflow-hidden bg-canvas-warm/);
  assert.match(editor, /flex h-12 shrink-0 items-center justify-between border-b border-line bg-canvas px-4 text-ink/);
  assert.match(editor, /<VibodeWordmark className="h-8 w-auto shrink-0 text-ink-secondary" \/>/);
  assert.match(editor, /<span className="sr-only">Editor<\/span>/);
  assert.doesNotMatch(editor, /h-6 w-6 rounded bg-neutral-700/);
  assert.doesNotMatch(editor, />Vibode Editor</);
  assert.doesNotMatch(editor, />\s*V0\s*</);
  assert.match(editor, /← My Rooms/);
  assert.match(editor, /My Furniture/);
  assert.match(editor, /Furniture Layer:/);
  assert.match(editor, /Top up tokens/);
  assert.match(editor, /<SignOutButton/);
  assert.match(editor, /shellClassName="border-ink-secondary bg-canvas text-ink-secondary"/);
  assert.match(editor, /<LatestFurnitureCollectionImportBanner appearance="retail" \/>/);
  assert.equal((editor.match(/<LatestFurnitureCollectionImportBanner\b/g) ?? []).length, 1);
  assert.equal((editor.match(/appearance="retail"/g) ?? []).length, 1);
  assert.doesNotMatch(editor, /typography="vibode"/);
  assert.match(editor, /import \{ vibodeTypographyVariables \} from "@\/lib\/typography\/fonts";/);
  assert.equal((editor.match(/\$\{vibodeTypographyVariables\}/g) ?? []).length, 1);
  assert.match(
    editor,
    /scheme-light fixed inset-0 z-0 flex min-h-0 flex-col overflow-hidden bg-canvas-warm text-neutral-100 \$\{vibodeTypographyVariables\}/,
  );
  assert.match(editor, /h-\[70vh\] w-\[70vw\] max-w-\[1200px\]/);
  assert.match(editor, /precision-ring vibe-glow vibe-aura vibe-aura-animate/);
  assert.match(editor, /w-\[340px\]/);
  assert.match(editor, /bg-neutral-900/);
  const header = mainEditorHeader(editor);
  const workflow = workflowAdoptionRegion(editor);
  const shelf = versionShelfUtilities(editor);
  const row = versionRowUtilities(editor);
  assert.equal((header.match(/type-button-compact/g) ?? []).length, 6);
  assert.doesNotMatch(header, /type-button(?!-compact)|type-page-heading|type-hero/);
  assert.doesNotMatch(
    editor
      .replace('import { vibodeTypographyVariables } from "@/lib/typography/fonts";\n', "")
      .replace("${vibodeTypographyVariables}", "")
      .replace(header, "")
      .replace(workflow, "")
      .replace(shelf, ""),
    /vibodeTypographyVariables|type-button|type-page-heading|type-card-title|type-hero|type-section-heading|type-dialog-heading|typography="vibode"|VibodeIconButton|<VibodeButton/,
  );
  assert.equal(
    (header.match(/vibodeButtonClassName\(\{ variant: "outline", size: "compact" \}\)/g) ?? []).length,
    5,
  );
  assert.match(header, /selected: isFurnitureLayerEnabled/);
  assert.doesNotMatch(header, /bg-action|aria-pressed=\{false\}|variant: "primary"/);
  const outsideHeader = editor
    .replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n', "")
    .replace(header, "");
  const outsideAdoption = outsideHeader.replace(workflow, "").replace(shelf, "").replace(row, "");
  assert.doesNotMatch(outsideAdoption, /vibodeButtonClassName|VibodeButton|VibodeIconButton|bg-action|outline-focus/);
  assert.equal((shelf.match(/vibodeButtonClassName\(/g) ?? []).length, 3);
  assert.match(shelf, /selected: isFavouritesFilterOn/);
  assert.doesNotMatch(shelf, /variant: "primary"|variant: "destructive"/);
  assert.equal((row.match(/vibodeButtonClassName\(/g) ?? []).length, 2);
  assert.match(row, /selected: isFavourite/);
  assert.match(row, /variant: "destructive"/);
  assert.match(row, /w-\[68px\]/);
  assert.doesNotMatch(row.slice(0, row.indexOf("{canFavourite")), /vibodeButtonClassName/);
  assert.equal((workflow.match(/type-button-compact/g) ?? []).length, 4);
  assert.equal((workflow.match(/type-button(?!-compact)/g) ?? []).length, 3);
  assert.equal((workflow.match(/type-section-heading/g) ?? []).length, 1);
  assert.equal((workflow.match(/type-dialog-heading/g) ?? []).length, 2);
  assert.match(workflow, /selected: isActive,\n\s+\}\)\} type-button-compact/);
  assert.match(workflow, /selected: stage1RoomPreparationMode === mode\.id,\n\s+\}\)\} type-button-compact/);
  assert.match(workflow, /type-dialog-heading text-ink">\s*Modify Room/);
  assert.doesNotMatch(workflow, /<VibodeButton|VibodeIconButton|bg-action|outline-focus|type-page-heading|type-card-title|typography="vibode"/);
  assert.equal((shelf.match(/type-button-compact/g) ?? []).length, 3);
  assert.doesNotMatch(shelf, /type-button(?!-compact)/);
  assert.match(shelf, /type-section-heading">Versions/);
  assert.match(row, /w-\[68px\] rounded-md border px-1\.5 py-1 text-\[10px\]/);
  assert.doesNotMatch(row.slice(0, row.indexOf("{canFavourite")), /type-button|type-section-heading/);
  assert.equal((workflow.match(/vibodeButtonClassName\(/g) ?? []).length, 7);
  assert.equal((workflow.match(/variant: "primary"/g) ?? []).length, 3);
  assert.equal((editor.match(/variant: "primary"/g) ?? []).length, 3);
  const outsideWorkflow = editor.replace(workflow, "");
  assert.match(outsideWorkflow, /px-2\.5 py-1 text-xs/);
  assert.match(outsideWorkflow, /px-3 py-1\.5 text-sm/);
  assert.doesNotMatch(workflow, /px-3 py-1\.5 text-sm|rounded-t-md border px-2\.5 py-1 text-\[11px\]/);

  assert.match(wordmark, /viewBox="0 0 2058 764"/);
  assert.match(wordmark, /fill="currentColor"/);
  assert.match(mode, /vibodeButtonClassName\(\{ variant: "outline", size: "compact", selected: mode === "2d" \}\)/);
  assert.match(mode, /vibodeButtonClassName\(\{ variant: "outline", size: "compact", selected: mode === "3d" \}\)/);
  assert.match(mode, /aria-pressed=\{mode === "2d"\}/);
  assert.match(mode, /aria-pressed=\{mode === "3d"\}/);
  assert.match(mode, /aria-busy=\{busy\}/);
  assert.match(mode, /disabled=\{threeDDisabled\}/);
  assert.equal((mode.match(/type-button-compact/g) ?? []).length, 2);
  assert.doesNotMatch(mode.replaceAll("type-button-compact", ""), /bg-neutral-200|bg-emerald-800|bg-action|type-button|typography="vibode"/);
  const stageHeader = source("components/stage/StageEditorHeader.tsx");
  assert.match(stageHeader, /vibodeButtonClassName\(\{ variant: "outline", size: "compact", selected: catalogActive \}\)/);
  assert.match(stageHeader, /vibodeButtonClassName\(\{ variant: "outline", size: "compact", selected: furnitureActive \}\)/);
  assert.match(stageHeader, /vibodeButtonClassName\(\{ variant: "outline", size: "compact" \}\)/);
  assert.match(stageHeader, /vibodeButtonClassName\(\{ variant: "outline", size: "compact", selected: stage\.summaryOpen \}\)/);
  assert.equal((stageHeader.match(/vibodeButtonClassName\(/g) ?? []).length, 4);
  assert.equal((stageHeader.match(/type-button-compact/g) ?? []).length, 4);
  assert.doesNotMatch(stageHeader, /<VibodeButton|VibodeIconButton|bg-action|type-button(?!-compact)|type-section-heading|typography="vibode"/);
  assert.match(stageHeader, /aria-label="Catalog"[\s\S]{0,240}type-button-compact/);
  assert.match(stageHeader, /aria-label="My Furniture"[\s\S]{0,240}type-button-compact/);
  assert.match(stageHeader, /aria-label="Undo"[\s\S]{0,400}type-button-compact/);
  assert.match(stageHeader, /aria-label="Summary"[\s\S]{0,240}type-button-compact/);
  assert.doesNotMatch(source("components/stage/StageFurnitureToolbar.tsx"), /vibodeButtonClassName|VibodeButton|VibodeIconButton/);
  assert.match(editor, /canvasMatte="retail"/);
  assert.match(editor, /viewportMatte="retail"/);
  assert.match(canvas, /canvasMatte = "legacy"/);
  assert.match(canvas, /import \{ EDITOR_RETAIL_CANVAS_MATTE \} from "@\/lib\/editor\/retail-canvas-matte"/);
  assert.match(source("lib/editor/retail-canvas-matte.ts"), /export const EDITOR_RETAIL_CANVAS_MATTE = "#FCF9F4"/);
  assert.match(canvas, /fill=\{canvasMatte === "retail" \? EDITOR_RETAIL_CANVAS_MATTE : "#0a0a0a"\}/);
  assert.match(canvas, /listening=\{false\}/);
  assert.match(
    canvas,
    /canvasMatte === "retail"\n\s+\? "absolute inset-0 overflow-hidden bg-canvas-warm"\n\s+: "absolute inset-0 overflow-hidden bg-neutral-950"/,
  );
  assert.match(toolbar, /bg-neutral-950\/90/);
  assert.match(toolbar, /text-\[10px\]/);
});
