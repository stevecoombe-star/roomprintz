/**
 * Static markup checks for the Vibode button primitives.
 *
 * The repository test runner has no DOM, so this file cannot press a button,
 * move keyboard focus, or apply a hover, pressed, or reduced-motion state.
 * Those interactions are certified here only as native attributes and classes.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  VIBODE_BUTTON_SIZES,
  VIBODE_BUTTON_VARIANTS,
  VibodeButton,
  type VibodeButtonSize,
  type VibodeButtonVariant,
} from "./VibodeButton";
import { VibodeIconButton } from "./VibodeIconButton";

const BUTTON_FILES = [
  "components/ui/VibodeButton.tsx",
  "components/ui/VibodeIconButton.tsx",
];

const VARIANT_CLASSES: Record<VibodeButtonVariant, string[]> = {
  primary: [
    "bg-action",
    "text-action-ink",
    "border-action-border",
    "hover:bg-action-hover",
    "active:bg-action-pressed",
  ],
  secondary: [
    "bg-action-secondary",
    "text-action-secondary-ink",
    "hover:bg-action-secondary-hover",
    "active:bg-action-secondary-pressed",
  ],
  outline: [
    "bg-canvas",
    "text-ink-secondary",
    "border-ink-secondary",
    "hover:bg-quiet-hover",
    "active:bg-quiet-pressed",
  ],
  tertiary: [
    "bg-transparent",
    "text-ink-secondary",
    "hover:bg-quiet-hover",
    "active:bg-quiet-pressed",
  ],
  destructive: [
    "bg-danger",
    "text-danger-ink",
    "border-2",
    "border-danger-border",
    "hover:bg-danger-hover",
    "active:bg-danger-pressed",
  ],
  tool: [
    "bg-tool",
    "text-tool-ink",
    "hover:bg-tool-hover",
    "active:bg-tool-pressed",
  ],
};

const SIZE_CLASSES: Record<VibodeButtonSize, string[]> = {
  compact: ["h-8", "px-2.5", "text-xs"],
  standard: ["h-10", "px-3.5", "text-sm"],
  large: ["h-11", "px-4", "text-sm"],
};

const ICON_SIZE_CLASSES: Record<VibodeButtonSize, string[]> = {
  compact: ["size-8", "px-0"],
  standard: ["size-10", "px-0"],
  large: ["size-11", "px-0"],
};

const PRODUCT_REFERENCE = [
  "VibodeButton",
  "VibodeIconButton",
  "vibodeButtonClassName",
  "bg-action",
  "text-action-ink",
  "border-action-border",
  "bg-action-secondary",
  "bg-tool",
  "bg-quiet",
  "bg-danger",
  "text-danger-ink",
  "outline-focus",
];

function render(node: ReactElement): string {
  return renderToStaticMarkup(node);
}

function buttonClasses(markup: string): Set<string> {
  const match = markup.match(/<button\b[^>]*\sclass="([^"]*)"/);
  assert.ok(match, markup);
  return new Set(match[1].split(/\s+/));
}

function isAuthorizedMyRoomsAdoption(relative: string): boolean {
  const normalized = path.normalize(relative);
  return (
    normalized === path.normalize("components/my-rooms") ||
    normalized.startsWith(`${path.normalize("components/my-rooms")}${path.sep}`) ||
    normalized === path.normalize("app/my-rooms") ||
    normalized.startsWith(`${path.normalize("app/my-rooms")}${path.sep}`)
  );
}

function isAuthorizedLandingLoginAdoption(relative: string): boolean {
  const normalized = path.normalize(relative);
  return (
    normalized === path.normalize("app/page.tsx") ||
    normalized === path.normalize("app/login/LoginInner.tsx") ||
    normalized === path.normalize("app/login/page.tsx") ||
    normalized === path.normalize("components/AuthPanel.tsx") ||
    normalized === path.normalize("components/LatestFurnitureCollectionImportBanner.tsx")
  );
}

function editorMainHeader(text: string): string {
  const start = text.indexOf(
    '<header className="flex h-12 shrink-0 items-center justify-between border-b border-line bg-canvas px-4 text-ink">',
  );
  const end = text.indexOf("</header>", start);
  return start >= 0 && end > start ? text.slice(start, end) : "";
}

function activeWorkflowAdoptionRegion(text: string): string {
  const start = text.indexOf('data-editor-right-panel-surface="workflow"');
  const end = text.indexOf('<div className="type-section-heading">Versions</div>', start);
  return start >= 0 && end > start ? text.slice(start, end) : "";
}

function versionShelfUtilities(text: string): string {
  const start = text.indexOf('<div className="type-section-heading">Versions</div>');
  const end = text.indexOf('id="versions-panel-body"', start);
  return start >= 0 && end > start ? text.slice(start, end) : "";
}

function versionRowUtilities(text: string): string {
  const start = text.indexOf("w-[68px]");
  const end = text.indexOf("const renderCollapsedVersionShelf");
  return start >= 0 && end > start ? text.slice(start, end) : "";
}

function boundedUtilityRegions(relative: string, text: string): string[] | null {
  const withoutImport = text.replace(
    'import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n',
    "",
  );
  if (relative === "components/stage/StageCatalogDrawer.tsx") {
    const headerStart = withoutImport.indexOf("aria-label={stage.catalogPinned");
    const headerEnd = withoutImport.indexOf('placeholder="Search furniture..."');
    const pasteStart = withoutImport.indexOf('type="submit"');
    const pasteEnd = withoutImport.indexOf("stage.pasteError");
    if (headerStart < 0 || headerEnd <= headerStart || pasteStart < 0 || pasteEnd <= pasteStart) return [];
    return [withoutImport.slice(headerStart, headerEnd), withoutImport.slice(pasteStart, pasteEnd)];
  }
  if (relative === "components/stage/StageProductCard.tsx") {
    const start = withoutImport.indexOf("aria-label={favorited");
    const end = withoutImport.indexOf("{addError ?");
    return start >= 0 && end > start ? [withoutImport.slice(start, end)] : [];
  }
  if (relative === "components/stage/StageSummaryDrawer.tsx") {
    const closeStart = withoutImport.indexOf('aria-label="Close summary"');
    const closeEnd = withoutImport.indexOf("summaryItemCountLabel(summary");
    const shopStart = withoutImport.indexOf("disabled={!summary.shoppable}");
    const shopEnd = withoutImport.indexOf("Shop This Room");
    if (closeStart < 0 || closeEnd <= closeStart || shopStart < 0 || shopEnd <= shopStart) return [];
    return [withoutImport.slice(closeStart, closeEnd), withoutImport.slice(shopStart, shopEnd)];
  }
  if (relative === "components/stage/StageProductDetail.tsx") {
    return [withoutImport];
  }
  if (
    [
      "components/stage/StageMyFurniturePanel.tsx",
      "components/stage/FurnitureGeneratorPanel.tsx",
      "components/stage/FurnitureGlbPreviewModal.tsx",
      "components/stage/LibraryDimensionEditor.tsx",
      "components/stage/CandidateCalibrationForm.tsx",
      "components/my-furniture/MyFurnitureHeader.tsx",
      "components/my-furniture/MyFurniturePageClient.tsx",
      "components/my-furniture/MyFurnitureAddItemDialog.tsx",
      "components/my-furniture/MyFurnitureDrawer.tsx",
      "components/my-furniture/MyFurnitureEmptyState.tsx",
      "components/my-furniture/MyFurnitureFolderCrudDialog.tsx",
      "components/my-furniture/MyFurnitureMoveToFolderDialog.tsx",
      "components/my-furniture/MyFurnitureCard.tsx",
      "components/my-furniture/MyFurnitureRow.tsx",
      "components/my-furniture/MyFurnitureFoldersBar.tsx",
    ].includes(relative)
  ) {
    return [withoutImport];
  }
  return null;
}

function stageHeaderTriggerRegion(relative: string, text: string): { allowed: string; protectedRegion: string } | null {
  const withoutImport = text.replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n', "");
  if (relative === "components/stage/StageEditorHeader.tsx") {
    return { allowed: withoutImport, protectedRegion: "" };
  }
  const marker = {
    "components/stage/RoomScaleControl.tsx": "Decrease room scale",
    "components/stage/RemoveAlignmentSession.tsx": "function RemoveInspectionPanel",
    "components/stage/BringForwardSession.tsx": 'data-bring-forward="panel"',
    "components/stage/HarmonizeExperience.tsx": "harmonize-disclosure-title",
  }[relative];
  if (!marker) return null;
  const splitAt = withoutImport.indexOf(marker);
  if (splitAt < 0) return { allowed: "", protectedRegion: withoutImport };
  return { allowed: withoutImport.slice(0, splitAt), protectedRegion: withoutImport.slice(splitAt) };
}

function chapter8ChromeHits(relative: string, text: string): string[] | null {
  const hits = (value: string) => PRODUCT_REFERENCE.filter((token) => value.includes(token));
  const chromeTokens = new Set(["vibodeButtonClassName", "outline-focus"]);
  const withoutImport = text.replace(
    'import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n',
    "",
  );
  if (relative === "components/stage/RoomScaleControl.tsx") {
    const at = withoutImport.indexOf("Decrease room scale");
    return [
      ...hits(withoutImport.slice(0, at)).filter((token) => token !== "vibodeButtonClassName"),
      ...hits(withoutImport.slice(at)).filter((token) => token !== "outline-focus"),
    ];
  }
  if (relative === "components/stage/RemoveAlignmentSession.tsx") {
    const panel = withoutImport.indexOf("function RemoveInspectionPanel");
    const overlay = withoutImport.indexOf("export function RemoveAlignmentOverlay");
    return [
      ...hits(withoutImport.slice(0, panel)).filter((token) => token !== "vibodeButtonClassName"),
      ...hits(withoutImport.slice(panel, overlay)).filter((token) => !chromeTokens.has(token)),
      ...hits(withoutImport.slice(overlay)),
    ];
  }
  if (relative === "components/stage/BringForwardSession.tsx") {
    const panel = withoutImport.indexOf('data-bring-forward="panel"');
    const surface = withoutImport.indexOf("export function BringForwardSelectionSurface");
    return [
      ...hits(withoutImport.slice(0, panel)).filter((token) => token !== "vibodeButtonClassName"),
      ...hits(withoutImport.slice(panel, surface)).filter((token) => !chromeTokens.has(token)),
      ...hits(withoutImport.slice(surface)),
    ];
  }
  if (relative === "components/stage/HarmonizeExperience.tsx") {
    const title = withoutImport.indexOf("harmonize-disclosure-title");
    return [
      ...hits(withoutImport.slice(0, title)).filter((token) => token !== "vibodeButtonClassName"),
      ...hits(withoutImport.slice(title)).filter((token) => token !== "vibodeButtonClassName"),
    ];
  }
  if (
    relative === "components/stage/CandidatePreviewEntry.tsx" ||
    relative === "components/stage/RemoveCleanupGeneration.tsx" ||
    relative === "components/stage/RemoveCleanupReviewViewer.tsx" ||
    relative === "components/afc-qa/AfcQaTesterReport.tsx"
  ) {
    return hits(withoutImport).filter((token) => !chromeTokens.has(token));
  }
  return null;
}

function unauthorizedProductReferences(relative: string, text: string): string[] {
  const hits = (value: string) => PRODUCT_REFERENCE.filter((token) => value.includes(token));
  const chapter8 = chapter8ChromeHits(relative, text);
  if (chapter8) return chapter8;
  const stageRegion = stageHeaderTriggerRegion(relative, text);
  if (stageRegion) {
    return [
      ...hits(stageRegion.protectedRegion),
      ...hits(stageRegion.allowed).filter((token) => token !== "vibodeButtonClassName"),
    ];
  }
  if (relative === "components/afc-3d/EditorViewportModeControl.tsx") {
    return hits(text.replace('from "@/components/ui/VibodeButton"', "")).filter(
      (token) => token !== "vibodeButtonClassName",
    );
  }
  if (relative === "app/editor/page.tsx") {
    const header = editorMainHeader(text);
    const workflow = activeWorkflowAdoptionRegion(text);
    const shelf = versionShelfUtilities(text);
    const row = versionRowUtilities(text);
    const outside = text
      .replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";', "")
      .replace(header, "")
      .replace(workflow, "")
      .replace(shelf, "")
      .replace(row, "");
    return [
      ...hits(outside),
      ...hits(header).filter((token) => token !== "vibodeButtonClassName"),
      ...hits(workflow).filter((token) => token !== "vibodeButtonClassName"),
      ...hits(shelf).filter((token) => token !== "vibodeButtonClassName"),
      ...hits(row).filter((token) => token !== "vibodeButtonClassName"),
    ];
  }
  const utilityRegions = boundedUtilityRegions(relative, text);
  if (utilityRegions) {
    const withoutImport = text.replace(
      'import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n',
      "",
    );
    const outside = utilityRegions.reduce((rest, region) => rest.replace(region, ""), withoutImport);
    const allowed = new Set(["vibodeButtonClassName"]);
    if (
      relative === "components/stage/StageProductDetail.tsx" ||
      relative === "components/stage/StageMyFurniturePanel.tsx" ||
      relative === "components/stage/FurnitureGeneratorPanel.tsx" ||
      relative === "components/stage/LibraryDimensionEditor.tsx" ||
      relative === "components/stage/CandidateCalibrationForm.tsx"
    ) {
      allowed.add("outline-focus");
    }
    if (relative.startsWith("components/my-furniture/")) {
      allowed.add("bg-quiet");
      allowed.add("bg-danger");
    }
    return [
      ...hits(outside),
      ...utilityRegions.flatMap((region) => hits(region).filter((token) => !allowed.has(token))),
    ];
  }
  return hits(text);
}

function sourceFiles(directory: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      found.push(...sourceFiles(fullPath));
      continue;
    }
    if (!entry.isFile()) continue;
    if (entry.name.includes(".test.") || entry.name.endsWith(".d.ts")) continue;
    if (!/\.(?:ts|tsx|js|jsx|mjs|css)$/.test(entry.name)) continue;
    found.push(fullPath);
  }
  return found;
}

test("variants and sizes map to semantic classes", () => {
  for (const variant of VIBODE_BUTTON_VARIANTS) {
    const markup = render(createElement(VibodeButton, { variant }, "Save"));
    const classes = buttonClasses(markup);
    for (const token of VARIANT_CLASSES[variant]) {
      assert.equal(classes.has(token), true, `${variant} ${token}`);
    }
    assert.match(markup, new RegExp(`data-variant="${variant}"`));
    if (variant === "tool") {
      assert.equal(classes.has("bg-action"), false);
    }
    if (variant === "primary") {
      assert.equal(classes.has("bg-tool"), false);
      assert.equal(classes.has("border"), true);
    }
    if (variant !== "destructive") {
      assert.equal(classes.has("border-2"), false, variant);
    }
  }

  for (const size of VIBODE_BUTTON_SIZES) {
    const classes = buttonClasses(render(createElement(VibodeButton, { size }, "Save")));
    for (const token of SIZE_CLASSES[size]) {
      assert.equal(classes.has(token), true, `${size} ${token}`);
    }
    assert.equal(classes.has("rounded-[8px]"), true);
    assert.equal(classes.has("font-semibold"), true);
    assert.equal(classes.has("gap-2"), true);
    assert.equal(classes.has("duration-150"), true);
  }
});

test("buttons keep native type, disabled, and focus behaviour", () => {
  const idle = render(createElement(VibodeButton, null, "Save"));
  assert.match(idle, /<button\b/);
  assert.match(idle, /type="button"/);
  assert.doesNotMatch(idle, /\sdisabled(?:=|>|\s)/);
  assert.equal(buttonClasses(idle).has("focus-visible:outline-2"), true);
  assert.equal(buttonClasses(idle).has("focus-visible:outline-offset-2"), true);
  assert.equal(buttonClasses(idle).has("focus-visible:outline-focus"), true);
  assert.equal(buttonClasses(idle).has("motion-reduce:transition-none"), true);
  assert.equal([...buttonClasses(idle)].some((name) => name.startsWith("shadow")), false);

  assert.match(
    render(createElement(VibodeButton, { type: "submit", name: "intent", value: "save" }, "Save")),
    /type="submit"[^>]*name="intent"[^>]*value="save"|type="submit"/,
  );
  const submit = render(createElement(VibodeButton, { type: "submit", name: "intent", value: "save" }, "Save"));
  assert.match(submit, /type="submit"/);
  assert.match(submit, /name="intent"/);
  assert.match(submit, /value="save"/);
  assert.match(render(createElement(VibodeButton, { type: "reset" }, "Reset")), /type="reset"/);

  const disabled = render(createElement(VibodeButton, { disabled: true }, "Save"));
  assert.match(disabled, /\sdisabled=""/);
  assert.equal(buttonClasses(disabled).has("disabled:cursor-not-allowed"), true);
  assert.equal(buttonClasses(disabled).has("disabled:opacity-50"), true);
});

test("selected state is opt-in and is not communicated by colour alone", () => {
  const action = render(createElement(VibodeButton, null, "Save"));
  assert.doesNotMatch(action, /aria-pressed/);
  assert.equal([...buttonClasses(action)].some((name) => name.startsWith("shadow")), false);

  const on = render(createElement(VibodeButton, { selected: true }, "Saved"));
  assert.match(on, /aria-pressed="true"/);
  const onClasses = buttonClasses(on);
  for (const token of ["underline", "decoration-2", "underline-offset-[3px]"]) {
    assert.equal(onClasses.has(token), true, token);
  }
  assert.equal(onClasses.has("shadow-[inset_0_-2px_0_0_currentColor]"), false);
  assert.equal([...onClasses].some((name) => name.startsWith("after:")), false);

  const off = render(createElement(VibodeButton, { selected: false }, "Save"));
  assert.match(off, /aria-pressed="false"/);
  assert.equal(buttonClasses(off).has("underline"), false);

  const tool = buttonClasses(render(createElement(VibodeButton, { variant: "tool", selected: true }, "Move")));
  assert.equal(tool.has("bg-tool"), true);
  assert.equal(tool.has("bg-action"), false);
  assert.equal(tool.has("underline"), true);
  assert.equal(tool.has("shadow-[inset_0_-2px_0_0_currentColor]"), false);

  const icon = buttonClasses(
    render(
      <VibodeIconButton label="Move" selected>
        <svg />
      </VibodeIconButton>,
    ),
  );
  assert.equal(icon.has("underline"), false);
  assert.equal(icon.has("after:bg-current"), true);
  assert.equal(icon.has("after:top-[calc(50%+0.5em+2px)]"), true);
  assert.equal(icon.has("size-10"), true);
  assert.equal(icon.has("shadow-[inset_0_-2px_0_0_currentColor]"), false);
});

test("icon buttons require an accessible name and hide the icon", () => {
  const markup = render(
    <VibodeIconButton label=" Close panel ">
      <svg aria-label="ignored" />
    </VibodeIconButton>,
  );
  assert.match(markup, /aria-label="Close panel"/);
  assert.match(markup, /<span[^>]*aria-hidden="true"[^>]*>/);
  assert.match(markup, /<svg/);
  assert.doesNotMatch(markup, /aria-pressed/);
  const classes = buttonClasses(markup);
  for (const token of ICON_SIZE_CLASSES.standard) {
    assert.equal(classes.has(token), true, token);
  }
  assert.equal(classes.has("px-3.5"), false);

  for (const size of VIBODE_BUTTON_SIZES) {
    const iconClasses = buttonClasses(
      render(
        <VibodeIconButton label="Close" size={size}>
          <svg />
        </VibodeIconButton>,
      ),
    );
    for (const token of ICON_SIZE_CLASSES[size]) {
      assert.equal(iconClasses.has(token), true, `${size} ${token}`);
    }
  }

  assert.throws(
    () => render(<VibodeIconButton label="   ">x</VibodeIconButton>),
    /non-empty accessible name/,
  );
});

test("button source uses semantic tokens and leaves product screens untouched", () => {
  const source = BUTTON_FILES.map((file) => readFileSync(file, "utf8")).join("\n");
  assert.doesNotMatch(source, /#[0-9A-Fa-f]{3,8}\b/);
  assert.doesNotMatch(source, /#(?:38BDF8|FF00FF|f5c518|3d7eff)/i);
  assert.match(source, /border-action-border/);
  assert.match(source, /Owner-approved visual specification, Vibode Button Design System V1.0/);
  assert.match(source, /Primary border is 1px Deep Teal/);
  assert.match(source, /Accessibility certification of these primitives is not complete/);
  assert.doesNotMatch(source, /primary Deep Teal border is provisional/i);

  const owned = new Set(BUTTON_FILES.map((file) => path.normalize(file)));
  const violations: string[] = [];
  for (const root of ["app", "components"]) {
    for (const file of sourceFiles(root)) {
      const relative = path.relative(process.cwd(), file);
      if (owned.has(path.normalize(relative))) continue;
      if (relative === path.normalize("app/dev") || relative.startsWith(`${path.normalize("app/dev")}${path.sep}`)) {
        continue;
      }
      if (isAuthorizedMyRoomsAdoption(relative) || isAuthorizedLandingLoginAdoption(relative)) continue;
      const text = readFileSync(file, "utf8");
      const hits = unauthorizedProductReferences(relative, text);
      if (hits.length > 0) violations.push(`${relative}: ${hits.join(", ")}`);
    }
  }
  assert.deepEqual(violations, []);
  assert.equal(isAuthorizedMyRoomsAdoption("components/my-rooms/MyRoomsHeader.tsx"), true);
  assert.equal(isAuthorizedMyRoomsAdoption("components/my-furniture/MyFurnitureHeader.tsx"), false);
  assert.equal(isAuthorizedMyRoomsAdoption("app/editor/page.tsx"), false);
  assert.equal(isAuthorizedLandingLoginAdoption("app/page.tsx"), true);
  assert.equal(isAuthorizedLandingLoginAdoption("app/login/LoginInner.tsx"), true);
  assert.equal(isAuthorizedLandingLoginAdoption("components/AuthPanel.tsx"), true);
  assert.equal(isAuthorizedLandingLoginAdoption("app/editor/page.tsx"), false);
  assert.equal(isAuthorizedLandingLoginAdoption("app/app/page.tsx"), false);
  assert.equal(isAuthorizedLandingLoginAdoption("app/app/profile/page.tsx"), false);
  assert.doesNotMatch(
    readFileSync("components/my-furniture/MyFurnitureHeader.tsx", "utf8").replace(
      'import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n',
      "",
    ),
    /<VibodeButton|<VibodeIconButton|VibodeButton/,
  );
  const editor = readFileSync("app/editor/page.tsx", "utf8");
  assert.match(editor, /import \{ vibodeButtonClassName \} from "@\/components\/ui\/VibodeButton";/);
  assert.doesNotMatch(editor, /<VibodeButton|<VibodeIconButton/);
  assert.doesNotMatch(
    editor.replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";', ""),
    /VibodeButton|VibodeIconButton/,
  );
  const modeControl = readFileSync("components/afc-3d/EditorViewportModeControl.tsx", "utf8");
  assert.match(modeControl, /variant: "outline", size: "compact", selected: mode === "2d"/);
  assert.match(modeControl, /variant: "outline", size: "compact", selected: mode === "3d"/);
  assert.equal((modeControl.match(/type-button-compact/g) ?? []).length, 2);
  assert.doesNotMatch(
    modeControl.replaceAll("type-button-compact", ""),
    /<VibodeButton|<VibodeIconButton|bg-action|type-button/,
  );
  const stageHeader = readFileSync("components/stage/StageEditorHeader.tsx", "utf8");
  assert.equal((stageHeader.match(/vibodeButtonClassName\(/g) ?? []).length, 4);
  assert.equal((stageHeader.match(/type-button-compact/g) ?? []).length, 4);
  assert.doesNotMatch(stageHeader, /<VibodeButton|VibodeIconButton|bg-action|type-button(?!-compact)/);
  const workflow = activeWorkflowAdoptionRegion(editor);
  assert.equal((workflow.match(/vibodeButtonClassName\(/g) ?? []).length, 7);
  assert.equal((workflow.match(/variant: "primary"/g) ?? []).length, 3);
  assert.equal((editor.match(/variant: "primary"/g) ?? []).length, 3);
  assert.match(workflow, /selected: isActive/);
  assert.match(workflow, /selected: stage1RoomPreparationMode === mode\.id/);
  assert.match(workflow, /className: "w-full"/);
  assert.doesNotMatch(workflow, /variant: "primary", size: "standard", selected:/);
  assert.doesNotMatch(editorMainHeader(editor), /variant: "primary"|bg-action/);
  const removeStart = editor.indexOf("const renderRemoveToolEntryPoint");
  const removeTool = editor.slice(removeStart, editor.indexOf("return (", removeStart));
  assert.match(removeTool, /Engage Remove Mode/);
  assert.doesNotMatch(removeTool, /vibodeButtonClassName|variant: "primary"/);
  const versionsStart = editor.indexOf('<div className="type-section-heading">Versions</div>');
  const versionShelf = versionShelfUtilities(editor);
  const versionsBody = editor.slice(editor.indexOf('id="versions-panel-body"', versionsStart));
  assert.equal((versionShelf.match(/vibodeButtonClassName\(/g) ?? []).length, 3);
  assert.doesNotMatch(versionShelf, /variant: "primary"|variant: "destructive"/);
  assert.doesNotMatch(versionsBody, /vibodeButtonClassName|variant: "primary"/);
  const versionRow = versionRowUtilities(editor);
  assert.equal((versionRow.match(/vibodeButtonClassName\(/g) ?? []).length, 2);
  assert.equal((versionRow.match(/variant: "destructive"/g) ?? []).length, 1);
  assert.doesNotMatch(versionRow, /variant: "primary"/);
  const catalog = readFileSync("components/stage/StageCatalogDrawer.tsx", "utf8");
  const catalogRegions = boundedUtilityRegions("components/stage/StageCatalogDrawer.tsx", catalog) ?? [];
  const catalogUtilities = catalogRegions.join("\n");
  assert.equal((catalogUtilities.match(/vibodeButtonClassName\(/g) ?? []).length, 5);
  assert.doesNotMatch(catalogUtilities, /variant: "primary"|variant: "destructive"/);
  const catalogRemainder = catalogRegions
    .reduce((rest, region) => rest.replace(region, ""), catalog)
    .replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";\n', "");
  assert.doesNotMatch(catalogRemainder, /vibodeButtonClassName\(/);
  const card = readFileSync("components/stage/StageProductCard.tsx", "utf8");
  const cardUtilities = boundedUtilityRegions("components/stage/StageProductCard.tsx", card)?.join("\n") ?? "";
  assert.equal((cardUtilities.match(/vibodeButtonClassName\(/g) ?? []).length, 2);
  assert.match(cardUtilities, /iconOnly: true/);
  assert.doesNotMatch(card.slice(0, card.indexOf("aria-label={favorited")), /vibodeButtonClassName\(/);
  const summary = readFileSync("components/stage/StageSummaryDrawer.tsx", "utf8");
  assert.equal((summary.match(/vibodeButtonClassName\(/g) ?? []).length, 2);
  assert.match(summary, /size: "standard"/);
  assert.doesNotMatch(summary, /variant: "primary"/);
  const detail = readFileSync("components/stage/StageProductDetail.tsx", "utf8");
  assert.equal((detail.match(/vibodeButtonClassName\(/g) ?? []).length, 3);
  assert.match(detail, /variant: "secondary"/);
  assert.match(detail, /size: "standard"/);
  assert.match(detail, /focus-visible:outline-focus/);
  assert.doesNotMatch(detail, /variant: "primary"|<VibodeButton|<VibodeIconButton|bg-action/);
  const detailAdd = detail.slice(detail.indexOf('variant: "secondary"'), detail.indexOf("Adding…"));
  assert.doesNotMatch(detailAdd, /selected:/);
  const library = readFileSync("components/stage/StageMyFurniturePanel.tsx", "utf8");
  assert.match(library, /variant: "secondary", size: "compact"/);
  assert.match(library, /addPersonalAssetToRoom\(item\.assetId\)/);
  assert.match(library, /Archive/);
  assert.doesNotMatch(library, /variant: "primary"/);
  const generator = readFileSync("components/stage/FurnitureGeneratorPanel.tsx", "utf8");
  const ready = generator.slice(generator.indexOf("void generate()"), generator.indexOf('data-generate="unavailable"'));
  const unavailable = generator.slice(generator.indexOf('data-generate="unavailable"'), generator.indexOf('id="furniture-generator-unavailable"'));
  assert.match(ready, /data-generate="ready"/);
  assert.match(ready, /variant: "primary", size: "standard", className: "mt-3 w-full"/);
  assert.match(generator, /disabled\n\s+data-generate="unavailable"/);
  assert.match(unavailable, /variant: "primary", size: "standard", className: "mt-3 w-full"/);
  assert.doesNotMatch(unavailable, /generate\(\)/);
  assert.equal((generator.match(/variant: "primary"/g) ?? []).length, 2);
  const cleanup = readFileSync("components/stage/RemoveCleanupGeneration.tsx", "utf8");
  const cleanupConfirm = cleanup.slice(
    cleanup.indexOf('data-remove-cleanup-generation="confirm"'),
    cleanup.indexOf('data-remove-cleanup-generation="start"'),
  );
  assert.match(cleanupConfirm, /data-remove-cleanup-generation="generate"/);
  assert.match(cleanupConfirm, /cleanupGenerateClass\(\)/);
  assert.match(cleanup, /function cleanupGenerateClass\(\)[\s\S]*variant: "primary", size: "compact"/);
  assert.match(cleanupConfirm, /onClick=\{\(\) => void confirm\(\)\}/);
  assert.doesNotMatch(cleanupConfirm, /disabled=/);
  assert.equal((cleanup.match(/variant: "primary"/g) ?? []).length, 1);
  assert.doesNotMatch(
    cleanup.replace('variant: "primary", size: "compact"', ""),
    /variant: "primary"/,
  );
  assert.match(cleanup, /disabled=\{!available\}/);
  assert.match(cleanup, /data-remove-cleanup-generation="discard"/);
  assert.doesNotMatch(cleanup, /variant: "destructive"/);
  const review = readFileSync("components/stage/RemoveCleanupReviewViewer.tsx", "utf8");
  assert.match(review, /bg-neutral-900/);
  assert.match(review, /import\("@\/lib\/typography\/fonts"\)/);
  assert.match(review, /\.catch\(/);
  assert.match(review, /cancelled = true/);
  assert.match(review, /vibodeTypographyVariables/);
  assert.match(review, /variant: "secondary", size: "compact"/);
  assert.match(review, /data-remove-cleanup-generation="accept"/);
  assert.doesNotMatch(review, /variant: "primary"/);
  assert.equal((review.match(/createPortal\(/g) ?? []).length, 1);
  const previewEntry = readFileSync("components/stage/CandidatePreviewEntry.tsx", "utf8");
  assert.match(previewEntry, /variant: "outline", size: "compact"/);
  assert.match(previewEntry, /bg-canvas/);
  assert.match(previewEntry, /outline-focus/);
  assert.doesNotMatch(previewEntry, /variant: "primary"|bg-neutral-900/);
  const harmonize = readFileSync("components/stage/HarmonizeExperience.tsx", "utf8");
  assert.equal((harmonize.match(/variant: "primary"/g) ?? []).length, 0);
  assert.doesNotMatch(readFileSync("components/afc-qa/AfcQaTesterReport.tsx", "utf8"), /variant: "primary"/);
  assert.match(generator, /BETA_PRESET_LOCKED = true/);
  const preview = readFileSync("components/stage/PersonalFurniturePreview.tsx", "utf8");
  assert.match(preview, /relative h-24 overflow-hidden rounded-md bg-neutral-900/);
  const modal = readFileSync("components/stage/FurnitureGlbPreviewModal.tsx", "utf8");
  assert.match(modal, /bg-neutral-900/);
  assert.match(modal, /import\("@\/lib\/typography\/fonts"\)/);
  assert.match(modal, /vibodeTypographyVariables/);
  assert.doesNotMatch(modal, /variant: "primary"/);
  assert.equal((editor.match(/variant: "primary"/g) ?? []).length, 3);
  assert.doesNotMatch(readFileSync("components/editor/ImageHistoryTimeline.tsx", "utf8"), /vibodeButtonClassName/);
  assert.doesNotMatch(readFileSync("components/stage/StageFurnitureToolbar.tsx", "utf8"), /vibodeButtonClassName|VibodeButton|VibodeIconButton/);

  const css = readFileSync("app/globals.css", "utf8");
  assert.match(css, /--vibode-viewport-frame:\s*#38BDF8;/);
  assert.match(css, /--background:\s*#0a0a0a;/);
  assert.match(css, /--foreground:\s*#ededed;/);
  const script = JSON.parse(readFileSync("package.json", "utf8")).scripts["test:ui"];
  assert.equal(
    script,
    "node --import tsx --test --test-concurrency=1 lib/brand-tokens.test.ts components/ui/vibode-button.test.tsx app/dev/design-studio/design-studio-route.test.ts app/dev/design-studio/typography-lab.test.ts lib/typography/typography.test.ts components/my-rooms/my-rooms-brand.test.tsx components/landing-login-brand.test.ts app/editor/editor-shell-brand.test.ts app/editor/stage-surface-retail.test.ts app/editor/workflow-versions-retail.test.ts app/editor/canvas-matte-retail.test.ts",
  );
});
