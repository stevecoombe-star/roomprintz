import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  compositeFurnitureOverRoom,
  furnitureMatteRgba,
} from "@/lib/vibode-stage/harmonize-export";

function source(path: string): string {
  return readFileSync(path, "utf8");
}

test("retail Editor matte is opt-in and legacy consumers stay dark", () => {
  const editor = source("app/editor/page.tsx");
  const canvas = source("components/editor/EditorCanvas.tsx");
  const integrated = source("components/afc-3d/AfcIntegratedEditorViewport.tsx");
  const viewer = source("components/afc-3d/AfcProductionRoomViewer.tsx");
  const diagnostic = source("components/afc-3d/AfcProductionRuntimePage.tsx");
  const diagnosticPage = source("app/editor/afc-3d/page.tsx");
  const css = source("app/globals.css");
  const thumbnail = source("app/internal/vibode-thumbnail-render/ThumbnailRenderFrame.tsx");
  const harmonize = source("lib/vibode-stage/harmonize-export.ts");
  const harmonizeScene = source("lib/vibode-stage/harmonize-export-scene.ts");
  const downloadStart = editor.indexOf("const handleDownloadPreview");
  const downloadEnd = editor.indexOf("const removeLabelOptions");
  const download = editor.slice(downloadStart, downloadEnd);

  assert.match(css, /--brand-warm-white:\s*#FCF9F4;/);
  assert.match(canvas, /import \{ EDITOR_RETAIL_CANVAS_MATTE \} from "@\/lib\/editor\/retail-canvas-matte"/);
  assert.match(source("lib/editor/retail-canvas-matte.ts"), /export const EDITOR_RETAIL_CANVAS_MATTE = "#FCF9F4"/);
  assert.doesNotMatch(canvas, /#FCF9F4/);
  assert.equal(editor.match(/canvasMatte="retail"/g)?.length, 1);
  assert.equal(editor.match(/viewportMatte="retail"/g)?.length, 1);
  assert.match(editor, /<EditorCanvas\n\s+canvasMatte="retail"/);
  assert.match(editor, /viewportMatte="retail"/);
  assert.match(editor, /border border-neutral-800 bg-neutral-900/);
  assert.match(canvas, /canvasMatte = "legacy"/);
  assert.match(canvas, /data-editor-canvas-matte=\{canvasMatte\}/);
  assert.match(canvas, /fill=\{canvasMatte === "retail" \? EDITOR_RETAIL_CANVAS_MATTE : "#0a0a0a"\}/);
  assert.match(canvas, /width=\{stageSize\.w\}/);
  assert.match(canvas, /height=\{stageSize\.h\}/);
  assert.match(canvas, /listening=\{false\}/);
  assert.match(canvas, /opacity=\{canvasImageUrl && displayImageUrl !== canvasImageUrl \? 0\.96 : 1\}/);
  assert.match(canvas, /absolute inset-0 bg-neutral-950\/35/);
  assert.match(canvas, /"absolute inset-0 overflow-hidden bg-neutral-950"/);
  assert.match(canvas, /"absolute inset-0 overflow-hidden bg-canvas-warm"/);
  assert.match(canvas, /"absolute inset-0 bg-neutral-900"/);
  assert.match(canvas, /"absolute inset-0 bg-canvas-warm"/);

  assert.match(integrated, /viewportMatte = "legacy"/);
  assert.match(integrated, /data-editor-viewport-matte=\{viewportMatte\}/);
  assert.match(
    integrated,
    /viewportMatte === "retail"\n\s+\? "absolute inset-0 \[&_\[data-furniture-rendering\]\]:bg-canvas-warm \[&_\[data-afc-runtime-viewport\]\]:bg-canvas-warm"\n\s+: "absolute inset-0"/,
  );
  assert.doesNotMatch(integrated, /\[data-furniture-manipulation\]/);
  assert.doesNotMatch(integrated, /alpha: true|setClearColor|setClearAlpha|scene\.background/);
  assert.doesNotMatch(diagnostic, /viewportMatte|bg-canvas-warm|#FCF9F4/);
  assert.doesNotMatch(diagnosticPage, /viewportMatte|canvasMatte|bg-canvas-warm/);

  assert.match(viewer, /new THREE\.WebGLRenderer\(\{ alpha: true, antialias: true \}\)/);
  assert.match(viewer, /renderer\.setClearColor\(0x000000, 0\)/);
  assert.match(viewer, /renderer\.setClearAlpha\(0\)/);
  assert.match(viewer, /scene\.background = null/);
  assert.match(viewer, /renderer\.domElement\.className = "size-full bg-transparent"/);
  assert.match(viewer, /className="relative h-full min-h-0 w-full bg-neutral-950"/);
  assert.match(viewer, /className="absolute inset-0 overflow-hidden bg-black"/);
  assert.match(viewer, /data-afc-runtime-viewport="true"/);
  assert.doesNotMatch(viewer, /bg-canvas-warm|#FCF9F4|viewportMatte/);

  assert.match(download, /fetch\(previewImageUrl\)/);
  assert.match(download, /response\.blob\(\)/);
  assert.doesNotMatch(download, /#FCF9F4|canvasMatte|toDataURL|EditorCanvas/);
  assert.doesNotMatch(harmonize, /#FCF9F4|bg-canvas-warm/);
  assert.match(harmonizeScene, /setClearColor\(0x000000, 0\)/);
  assert.match(harmonizeScene, /gl\.readPixels/);
  assert.match(thumbnail, /renderer\.setClearAlpha\(0\)/);
  assert.match(thumbnail, /scene\.background = null/);
  assert.doesNotMatch(thumbnail, /bg-canvas-warm|#FCF9F4/);
  assert.match(source("components/stage/RemoveBrushCanvas.tsx"), /data-remove-brush-backdrop="true"/);
  assert.match(source("components/stage/StageFurnitureToolbar.tsx"), /bg-neutral-950\/90/);
  assert.match(source("lib/vibode-furniture/generator/photo-limits.ts"), /FURNITURE_JPEG_MATTE_CSS = "#ffffff"/);
});

test("retail matte selectors paint the viewer root and viewport without the toolbar layer", () => {
  const integrated = source("components/afc-3d/AfcIntegratedEditorViewport.tsx");
  const viewer = source("components/afc-3d/AfcProductionRoomViewer.tsx");
  const toolbar = source("components/stage/StageFurnitureToolbar.tsx");

  assert.match(viewer, /data-furniture-rendering=\{furnitureRenderingVisible \? "shown" : "hidden"\}/);
  assert.match(viewer, /data-furniture-manipulation=\{furnitureManipulationEnabled \? "open" : "blocked"\}/);
  assert.match(toolbar, /data-stage-toolbar="true"/);
  assert.match(toolbar, /data-furniture-manipulation=\{manipulationEnabled \? "open" : "blocked"\}/);
  assert.match(toolbar, /pointer-events-none absolute inset-0 z-30/);
  assert.match(toolbar, /bg-neutral-950\/90/);
  assert.doesNotMatch(toolbar, /data-furniture-rendering|data-afc-runtime-viewport|bg-canvas-warm/);
  assert.match(integrated, /\[&_\[data-furniture-rendering\]\]:bg-canvas-warm/);
  assert.match(integrated, /\[&_\[data-afc-runtime-viewport\]\]:bg-canvas-warm/);
  assert.doesNotMatch(integrated, /\[data-furniture-manipulation\]|\[data-stage-toolbar\]/);
  assert.doesNotMatch(viewer, /bg-canvas-warm|#FCF9F4|viewportMatte/);
});

test("Harmonize compositing ignores the presentation matte and keeps source alpha", () => {
  const room = Uint8Array.from([
    180, 40, 20, 255,
    10, 20, 30, 0,
    200, 210, 220, 255,
    1, 2, 3, 128,
  ]);
  const furniture = Uint8Array.from([
    0, 0, 0, 0,
    20, 180, 40, 255,
    0, 128, 255, 128,
    0, 0, 0, 0,
  ]);
  const composite = compositeFurnitureOverRoom(room, furniture);
  const matte = furnitureMatteRgba(furniture);

  assert.deepEqual(Array.from(composite), [
    180, 40, 20, 255,
    20, 180, 40, 255,
    100, 169, 238, 255,
    1, 2, 3, 128,
  ]);
  assert.deepEqual(Array.from(matte), [
    0, 0, 0, 255,
    255, 255, 255, 255,
    255, 255, 255, 255,
    0, 0, 0, 255,
  ]);
  assert.deepEqual(Array.from(composite.slice(12, 16)), [1, 2, 3, 128]);
  assert.equal(Array.from(composite).includes(0xfc), false);
  assert.equal(Array.from(composite).includes(0xf9), false);
  assert.equal(Array.from(composite).includes(0xf4), false);
});
