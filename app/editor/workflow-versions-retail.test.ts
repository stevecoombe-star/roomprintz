import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path: string): string {
  return readFileSync(path, "utf8");
}

function workflowAdoptionRegion(editor: string): string {
  const start = editor.indexOf('data-editor-right-panel-surface="workflow"');
  const end = editor.indexOf('<div className="type-section-heading">Versions</div>', start);
  assert.ok(start >= 0 && end > start);
  return editor.slice(start, end);
}

test("2D workflow and versions use retail surfaces without changing protected behavior", () => {
  const editor = source("app/editor/page.tsx");
  const canvas = source("components/editor/EditorCanvas.tsx");
  const toolbar = source("components/stage/StageFurnitureToolbar.tsx");
  const furniture = source("components/stage/StageMyFurniturePanel.tsx");
  const notice = source("components/tokens/TokenStatusNotice.tsx");

  assert.equal(editor.match(/showObsoleteV0RightPanels = false/g)?.length, 1);
  assert.match(editor, /showWorkflowRightPanel \? \(/);
  assert.match(editor, /data-editor-right-panel-surface="workflow"/);
  assert.match(
    editor,
    /flex h-full min-h-0 w-\[340px\] flex-col overflow-hidden border-l border-line bg-canvas/,
  );
  assert.match(editor, /min-h-0 flex-1 overflow-y-auto/);
  assert.doesNotMatch(editor, /const WORKFLOW_SELECTED/);
  assert.match(
    editor,
    /const WORKFLOW_IDLE =\n  "border-line bg-canvas text-ink-secondary hover:bg-canvas-warm hover:text-ink"/,
  );
  const workflow = workflowAdoptionRegion(editor);
  assert.match(workflow, /variant: "outline",\n\s+size: "compact",\n\s+selected: isActive/);
  assert.match(workflow, /const workflowTabConnected = isActive && panels\.workflow/);
  assert.match(workflow, /relative z-10 -mb-px flex items-end gap-1 px-2/);
  assert.match(workflow, /borderBottomColor: "var\(--color-canvas\)"/);
  assert.match(workflow, /borderBottomLeftRadius: 0/);
  assert.match(workflow, /borderBottomRightRadius: 0/);
  assert.match(workflow, /workflowTabConnected\s*\?/);
  assert.doesNotMatch(workflow, /#(?:395E63|F6DDA1|1F1F1F|FCF9F4)/i);
  assert.match(workflow, /aria-pressed=\{isActive\}/);
  assert.match(workflow, /onClick=\{\(\) => handleWorkflowTabClick\(mode\.id\)\}/);
  assert.match(workflow, /onDoubleClick=\{handleWorkflowTabDoubleClick\}/);
  assert.match(workflow, /aria-label=\{panels\.workflow \? "Collapse Workflow panel" : "Expand Workflow panel"\}/);
  assert.match(workflow, /aria-expanded=\{panels\.workflow\}/);
  const disclosure = workflow.slice(
    workflow.lastIndexOf("<button", workflow.indexOf('aria-label={panels.workflow ? "Collapse Workflow panel"')),
    workflow.indexOf('id="workflow-panel-body"'),
  );
  assert.match(disclosure, /variant: "outline", size: "compact"/);
  assert.doesNotMatch(disclosure, /selected:/);
  assert.match(workflow, /id="workflow-panel-body"/);
  assert.match(workflow, /onClick=\{cancelStageRunGeneration\}/);
  const preparation = workflow.slice(workflow.indexOf('id: "keep"'), workflow.indexOf("Run SETUP"));
  assert.match(preparation, /selected: stage1RoomPreparationMode === mode\.id/);
  assert.match(preparation, /onClick=\{\(\) => setStage1RoomPreparationMode\(mode\.id\)\}/);
  assert.doesNotMatch(preparation, /aria-pressed/);
  assert.equal((workflow.match(/variant: "primary", size: "standard"/g) ?? []).length, 2);
  assert.match(workflow, /className: "w-full"/);
  assert.match(workflow, /runStageWithCancellation\(1,/);
  assert.match(workflow, /runStageWithCancellation\(2\)/);
  assert.match(workflow, /onClick=\{runSelectedStyleActions\}/);
  assert.match(workflow, /Run SETUP/);
  assert.match(workflow, /Run STYLE/);
  assert.match(workflow, /Running…/);
  assert.match(workflow, /Running STYLE…/);
  assert.equal((workflow.match(/variant: "primary"/g) ?? []).length, 3);
  assert.equal((editor.match(/variant: "primary"/g) ?? []).length, 3);
  assert.doesNotMatch(workflow, /bg-sky-950|border-sky-500\/60|px-3 py-1\.5 text-sm/);
  assert.match(editor, /border-sky-500\/70 bg-sky-950\/40 text-sky-100 hover:bg-sky-900\/50/);
  assert.match(workflow, /className="h-4 w-4 accent-sky-400"/);
  assert.match(workflow, /<select/);
  assert.match(workflow, /Open billing/);
  assert.equal((workflow.match(/vibodeButtonClassName\(/g) ?? []).length, 7);
  const versionsStart = editor.indexOf('<div className="type-section-heading">Versions</div>');
  const versionsBodyAt = editor.indexOf('id="versions-panel-body"', versionsStart);
  const versionShelf = editor.slice(versionsStart, versionsBodyAt);
  const versionsBody = editor.slice(versionsBodyAt);
  assert.equal((versionShelf.match(/vibodeButtonClassName\(/g) ?? []).length, 3);
  assert.match(versionShelf, /onClick=\{collapseAllVersionShelves\}/);
  assert.match(versionShelf, /onClick=\{expandAllVersionShelves\}/);
  assert.match(versionShelf, /selected: isFavouritesFilterOn/);
  assert.doesNotMatch(versionShelf, /variant: "primary"/);
  assert.doesNotMatch(versionsBody, /vibodeButtonClassName|variant: "primary"/);
  const versionRowStart = editor.indexOf("w-[68px]");
  const versionRow = editor.slice(versionRowStart, editor.indexOf("const renderCollapsedVersionShelf"));
  assert.equal((versionRow.match(/vibodeButtonClassName\(/g) ?? []).length, 2);
  assert.match(versionRow, /variant: "destructive"/);
  assert.doesNotMatch(versionRow.slice(0, versionRow.indexOf("{canFavourite")), /vibodeButtonClassName/);
  assert.match(editor, /aria-expanded=\{isExpanded\}/);
  assert.match(editor, /flex w-full items-center justify-between rounded-md border border-line bg-canvas px-2\.5 py-1\.5 text-left/);
  assert.match(editor, /id="versions-panel-body"/);
  assert.match(editor, /− Collapse All/);
  assert.match(editor, /\+ Expand All/);
  assert.match(editor, /onClick=\{collapseAllVersionShelves\}/);
  assert.match(editor, /onClick=\{expandAllVersionShelves\}/);
  assert.match(editor, /aria-pressed=\{isFavouritesFilterOn\}/);
  assert.match(editor, /Favourites Off/);
  assert.match(editor, /Active Canvas Image/);
  assert.match(editor, /h-11 w-14 flex-none rounded bg-neutral-800 object-cover/);
  assert.match(editor, /h-9 w-12 flex-none rounded bg-neutral-800 object-cover/);
  assert.match(editor, /border-ink-secondary bg-canvas-warm ring-1 ring-ink-secondary\/40/);
  assert.match(editor, /aria-label="Delete version"/);
  assert.match(editor, /aria-label=\{isFavourite \? "Remove from favourites" : "Add to favourites"\}/);
  assert.match(editor, /onClick=\{\(\) => handleSelectVersion\(asset\)\}/);
  assert.match(editor, /h-\[70vh\] w-\[70vw\] max-w-\[1200px\]/);
  assert.match(editor, /className="w-\[70vw\] max-w-\[1200px\]"/);
  assert.match(editor, /canvasMatte="retail"/);
  assert.match(canvas, /EDITOR_RETAIL_CANVAS_MATTE/);
  assert.match(source("lib/editor/retail-canvas-matte.ts"), /export const EDITOR_RETAIL_CANVAS_MATTE = "#FCF9F4"/);
  assert.match(canvas, /fill=\{canvasMatte === "retail" \? EDITOR_RETAIL_CANVAS_MATTE : "#0a0a0a"\}/);
  assert.match(canvas, /"absolute inset-0 overflow-hidden bg-neutral-950"/);
  assert.match(toolbar, /bg-neutral-950\/90/);
  assert.match(source("components/stage/PersonalFurniturePreview.tsx"), /relative h-24 overflow-hidden rounded-md bg-neutral-900/);
  assert.doesNotMatch(furniture, /bg-neutral-900/);
  assert.match(notice, /text-rose-100/);
  assert.match(editor, /emptyClassName="rounded-lg border border-rose-700\/40 bg-rose-50 px-3 py-2 text-xs text-rose-800"/);
  assert.doesNotMatch(editor.replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n', ""), /border-l border-neutral-800 bg-neutral-950/);
  assert.doesNotMatch(
    editor
      .replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n', "")
      .replace('import { vibodeTypographyVariables } from "@/lib/typography/fonts";\n', "")
      .replace("${vibodeTypographyVariables}", ""),
    /VibodeButton|VibodeIconButton|vibodeTypographyVariables|type-page-heading|bg-action|bg-quiet|outline-focus/,
  );
});
