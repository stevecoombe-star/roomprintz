import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";
import type { AtRule, Root, Rule } from "postcss";

const css = readFileSync("app/globals.css", "utf8");
const fonts = readFileSync("lib/typography/fonts.ts", "utf8");
const layout = readFileSync("app/layout.tsx", "utf8");
const config = readFileSync("next.config.js", "utf8");

const QUICKSAND = "var(--font-vibode-quicksand), Arial, Helvetica, sans-serif";
const DM_SANS = "var(--font-vibode-dm-sans), Arial, Helvetica, sans-serif";

const ROLES = [
  ["type-hero", QUICKSAND, "3rem", "500", "1.1", "none", "48px / 500 / 1.10"],
  ["type-hero-mobile", QUICKSAND, "1.875rem", "500", "1.15", "none", "30px / 500 / 1.15"],
  ["type-page-heading", QUICKSAND, "1.75rem", "600", "1.2", "none", "28px / 600 / 1.20"],
  ["type-section-heading", QUICKSAND, "1.25rem", "600", "1.25", "none", "20px / 600 / 1.25"],
  ["type-dialog-heading", QUICKSAND, "1.125rem", "600", "1.3", "none", "18px / 600 / 1.30"],
  ["type-card-title", DM_SANS, "1rem", "500", "1.35", "auto", "16px / 500 / 1.35"],
  ["type-body-large", DM_SANS, "1rem", "400", "1.5", "auto", "16px / 400 / 1.50"],
  ["type-body", DM_SANS, "0.875rem", "400", "1.45", "auto", "14px / 400 / 1.45"],
  ["type-navigation", DM_SANS, "0.875rem", "500", "1.3", "auto", "14px / 500 / 1.30"],
  ["type-button", DM_SANS, "0.875rem", "600", "1", "auto", "14px / 600 / 1.00"],
  ["type-button-compact", DM_SANS, "0.75rem", "600", "1", "auto", "12px / 600 / 1.00"],
  ["type-input", DM_SANS, "0.875rem", "400", "1.4", "auto", "14px / 400 / 1.40"],
  ["type-input-label", DM_SANS, "0.75rem", "500", "1.3", "auto", "12px / 500 / 1.30"],
  ["type-supporting", DM_SANS, "0.75rem", "400", "1.4", "auto", "12px / 400 / 1.40"],
  ["type-technical-label", DM_SANS, "0.6875rem", "500", "1.3", "auto", "11px / 500 / 1.30"],
  ["type-technical-control", DM_SANS, "0.75rem", "600", "1.3", "auto", "12px / 600 / 1.30"],
  ["type-numeric", DM_SANS, "0.875rem", "500", "1.3", "auto", "14px / 500 / 1.30"],
  ["type-numeric-compact", DM_SANS, "0.75rem", "500", "1.3", "auto", "12px / 500 / 1.30"],
] as const;

function utility(name: string): string {
  const marker = `@utility ${name} {`;
  const start = css.indexOf(marker);
  assert.notEqual(start, -1, name);
  const open = css.indexOf("{", start);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === "{") depth += 1;
    if (css[index] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, index);
    }
  }
  throw new Error(`${name} is unterminated`);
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
    if (!entry.isFile() || entry.name.includes(".test.") || entry.name.endsWith(".d.ts")) continue;
    if (!/\.(?:ts|tsx|js|jsx|mjs|css)$/.test(entry.name)) continue;
    found.push(fullPath);
  }
  return found;
}

test("typography roles keep the approved size, weight, line height, and family", () => {
  assert.equal(css.split("font-family: Arial, Helvetica, sans-serif;").length - 1, 1);
  assert.match(css, /--font-sans:\s*var\(--font-geist-sans\);/);
  assert.match(css, /--font-mono:\s*var\(--font-geist-mono\);/);
  assert.deepEqual(
    [...css.matchAll(/--font-([a-z0-9-]+)\s*:/g)].map((match) => match[1]),
    ["sans", "mono"],
  );
  assert.doesNotMatch(css, /(^|\n)\s*h[1-6]\s*\{/);

  for (const [name, family, size, weight, lineHeight, optical, label] of ROLES) {
    const block = utility(name);
    assert.match(block, new RegExp(label.replaceAll("/", "\\/")));
    assert.match(block, new RegExp(`font-family:\\s*${family.replace(/[()]/g, "\\$&")};`));
    assert.match(block, new RegExp(`font-size:\\s*${size};`));
    assert.match(block, new RegExp(`font-weight:\\s*${weight};`));
    assert.match(block, new RegExp(`line-height:\\s*${lineHeight};`));
    assert.match(block, /font-variant-numeric:\s*proportional-nums;/);
    assert.match(block, new RegExp(`font-optical-sizing:\\s*${optical};`));
  }

  assert.match(utility("type-figures-tabular"), /font-variant-numeric:\s*tabular-nums;/);
  assert.match(utility("type-figures-proportional"), /font-variant-numeric:\s*proportional-nums;/);
  assert.match(
    css,
    /@layer utilities \{\s*\.type-figures-tabular\.type-figures-proportional \{\s*font-variant-numeric:\s*proportional-nums;\s*\}\s*\}/,
  );
  assert.doesNotMatch(css, /type-figures-[\w-]+[^{]*\{[^}]*!important/);
});

type FigureRule = {
  classes: string[];
  value: string;
  layer: string | null;
  important: boolean;
  order: number;
};

function layerName(rule: Rule): string | null {
  const candidates = [rule.parent, rule.parent?.parent, rule.parent?.parent?.parent];
  for (const candidate of candidates) {
    if (candidate?.type === "atrule" && candidate.name === "layer" && candidate.params.trim()) {
      return candidate.params.trim();
    }
  }
  return null;
}

function selectorClasses(selector: string): string[] | null {
  const trimmed = selector.trim();
  if (!/^\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/.test(trimmed)) return null;
  return trimmed.slice(1).split(".");
}

function splitSelectors(selector: string): string[] {
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  for (const character of selector) {
    if (character === "(" || character === "[") depth += 1;
    else if ((character === ")" || character === "]") && depth > 0) depth -= 1;
    if (character === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += character;
    }
  }
  parts.push(current);
  return parts;
}

function figureRules(root: Root): { rules: FigureRule[]; layers: string[] } {
  const layers: string[] = [];
  root.walkAtRules("layer", (atRule: AtRule) => {
    for (const name of atRule.params.split(",").map((item) => item.trim()).filter(Boolean)) {
      if (!layers.includes(name)) layers.push(name);
    }
  });

  const rules: FigureRule[] = [];
  let order = 0;
  root.walkRules((rule) => {
    const declaration = [...rule.nodes].reverse().find(
      (node) => node.type === "decl" && node.prop === "font-variant-numeric",
    );
    if (!declaration || declaration.type !== "decl") return;
    for (const selector of splitSelectors(rule.selector)) {
      const classes = selectorClasses(selector);
      if (!classes) continue;
      rules.push({
        classes,
        value: declaration.value,
        layer: layerName(rule),
        important: declaration.important === true,
        order,
      });
      order += 1;
    }
  });
  return { rules, layers };
}

function resolvedFigures(rules: FigureRule[], layers: string[], classNames: string): string | null {
  const present = new Set(classNames.split(/\s+/).filter(Boolean));
  const matches = rules.filter((rule) => rule.classes.every((name) => present.has(name)));
  if (matches.length === 0) return null;
  const winner = matches.reduce((best, candidate) => {
    const bestLayer = best.layer === null ? layers.length : layers.indexOf(best.layer);
    const candidateLayer = candidate.layer === null ? layers.length : layers.indexOf(candidate.layer);
    if (candidateLayer !== bestLayer) return candidateLayer > bestLayer ? candidate : best;
    if (candidate.important !== best.important) return candidate.important ? candidate : best;
    if (candidate.classes.length !== best.classes.length) {
      return candidate.classes.length > best.classes.length ? candidate : best;
    }
    return candidate.order > best.order ? candidate : best;
  });
  return winner.value;
}

test("generated figure utilities restore proportional numerals when both classes are present", async () => {
  const generated = await postcss([tailwindcss()]).process(css, { from: "app/globals.css" });
  const { rules, layers } = figureRules(generated.root);
  assert.ok(layers.includes("utilities"));

  const cases = [
    ["type-numeric", "proportional-nums"],
    ["type-numeric type-figures-tabular", "tabular-nums"],
    ["type-numeric type-figures-proportional", "proportional-nums"],
    ["type-numeric type-figures-tabular type-figures-proportional", "proportional-nums"],
    ["type-numeric type-figures-proportional type-figures-tabular", "proportional-nums"],
    ["type-figures-tabular type-figures-proportional", "proportional-nums"],
    ["type-figures-tabular", "tabular-nums"],
    ["type-figures-proportional", "proportional-nums"],
  ] as const;
  for (const [classNames, expected] of cases) {
    assert.equal(resolvedFigures(rules, layers, classNames), expected, classNames);
  }

  const compound = rules.filter(
    (rule) => rule.classes.includes("type-figures-tabular") && rule.classes.includes("type-figures-proportional"),
  );
  assert.equal(compound.length, 1);
  assert.equal(compound[0]?.layer, "utilities");
  assert.equal(compound[0]?.important, false);
  assert.equal(compound[0]?.value, "proportional-nums");
  assert.ok(compound[0] && compound[0].classes.length > 1);

  const tabular = rules.find((rule) => rule.classes.length === 1 && rule.classes[0] === "tabular-nums");
  const proportional = rules.find((rule) => rule.classes.length === 1 && rule.classes[0] === "proportional-nums");
  assert.equal(tabular?.value.includes("var(--tw-numeric-spacing"), true);
  assert.equal(proportional?.value.includes("var(--tw-numeric-spacing"), true);

  for (const [name, , size, weight, lineHeight, optical] of ROLES) {
    const role = rules.find((rule) => rule.classes.length === 1 && rule.classes[0] === name);
    assert.ok(role, name);
    assert.equal(role?.value, "proportional-nums", name);
    const matched = findRoleRule(generated.root, name);
    assert.match(matched, new RegExp(`font-size:\\s*${size.replaceAll(".", "\\.")}\\s*;`));
    assert.match(matched, new RegExp(`font-weight:\\s*${weight}\\s*;`));
    assert.match(matched, new RegExp(`line-height:\\s*${lineHeight.replaceAll(".", "\\.")}\\s*;`));
    assert.match(matched, new RegExp(`font-optical-sizing:\\s*${optical}\\s*;`));
  }
});

function findRoleRule(root: Root, name: string): string {
  let found = "";
  root.walkRules((rule) => {
    const matched = splitSelectors(rule.selector).some((selector) => selector.trim() === `.${name}`);
    if (matched) found += rule.toString();
  });
  assert.notEqual(found, "", name);
  return found;
}

test("the operational font module is local and activated on landing, login, and my rooms", () => {
  assert.match(fonts, /next\/font\/local/);
  assert.doesNotMatch(fonts, /next\/font\/google|InterVariable|Lato-|inter-variable|lato-regular/);
  assert.match(fonts, /Quicksand-Medium\.woff2/);
  assert.match(fonts, /Quicksand-SemiBold\.woff2/);
  assert.match(fonts, /DMSans\[opsz,wght\]\.woff2/);
  assert.match(fonts, /weight:\s*"500"/);
  assert.match(fonts, /weight:\s*"600"/);
  assert.match(fonts, /weight:\s*"100 1000"/);
  assert.match(fonts, /preload:\s*false/g);
  assert.equal(fonts.match(/preload:\s*false/g)?.length, 2);
  assert.match(fonts, /--font-vibode-quicksand/);
  assert.match(fonts, /--font-vibode-dm-sans/);
  assert.match(fonts, /fallback:\s*\["Arial", "Helvetica", "sans-serif"\]/g);
  assert.doesNotMatch(layout, /next\/font\/local|vibodeQuicksand|vibodeDmSans|Quicksand|DMSans/);
  assert.match(layout, /Geist, Geist_Mono/);

  const activated: string[] = [];
  for (const root of ["app", "components"]) {
    for (const file of sourceFiles(root)) {
      const source = readFileSync(file, "utf8");
      if (source.includes("lib/typography/fonts") || source.includes("vibodeTypographyVariables")) {
        activated.push(path.relative(process.cwd(), file));
      }
    }
  }
  assert.deepEqual(
    [...activated].sort(),
    [
      "app/editor/page.tsx",
      "app/login/LoginInner.tsx",
      "app/page.tsx",
      "components/my-furniture/MyFurniturePageClient.tsx",
      "components/my-rooms/MyRoomsPage.tsx",
      "components/stage/FurnitureGlbPreviewModal.tsx",
      "components/stage/RemoveCleanupReviewViewer.tsx",
    ],
  );
  const reviewPortal = readFileSync("components/stage/RemoveCleanupReviewViewer.tsx", "utf8");
  assert.match(reviewPortal, /import\("@\/lib\/typography\/fonts"\)/);
  assert.match(reviewPortal, /\.catch\(/);
  assert.match(reviewPortal, /if \(!cancelled\) setPortalFonts\(""\)/);
  assert.match(reviewPortal, /createPortal\(/);
  assert.doesNotMatch(reviewPortal, /from "@\/lib\/typography\/fonts"/);
  const previewPortal = readFileSync("components/stage/FurnitureGlbPreviewModal.tsx", "utf8");
  assert.match(previewPortal, /import\("@\/lib\/typography\/fonts"\)/);
  assert.match(previewPortal, /if \(!cancelled\) setPortalFonts\(fonts\.vibodeTypographyVariables\)/);
  assert.match(previewPortal, /\.catch\(\(\) => \{\s*if \(!cancelled\) setPortalFonts\(""\);\s*\}\)/);
  assert.match(previewPortal, /cancelled = true/);
  assert.match(previewPortal, /createPortal\(/);
  assert.doesNotMatch(previewPortal, /from "@\/lib\/typography\/fonts"/);
  const landing = readFileSync("app/page.tsx", "utf8");
  assert.match(landing, /vibodeTypographyVariables/);
  assert.match(landing, /max-md:h-14 md:h-16 w-auto text-ink-secondary/);
  assert.match(landing, /max-md:type-hero-mobile md:type-hero text-balance/);
  assert.doesNotMatch(landing, /whitespace-nowrap/);
  assert.doesNotMatch(landing, /<br[\s/>]/);
  assert.match(landing, /max-md:type-body md:type-body-large/);
  assert.match(landing, /type-section-heading/);
  assert.match(landing, /type-card-title/);
  assert.match(landing, /type-button-compact/);
  assert.match(landing, /className="type-button"/);
  assert.match(landing, /type-supporting/);
  assert.match(landing, /type-technical-label/);
  assert.match(landing, /<VibodeWordmark/);
  assert.doesNotMatch(landing, /text-3xl|text-5xl|tracking-tight|font-semibold/);
  const login = readFileSync("app/login/LoginInner.tsx", "utf8");
  assert.match(login, /vibodeTypographyVariables/);
  assert.match(login, /type-page-heading/);
  assert.match(login, /max-md:h-14 md:h-16/);
  assert.match(login, /sanitizeNextPath/);
  assert.match(login, /router\.replace\(next\)/);
  assert.doesNotMatch(login, /type-hero|text-lg|text-\[11px\]/);
  for (const untouched of [
    "app/login/page.tsx",
    "app/my-rooms/page.tsx",
    "app/layout.tsx",
    "app/my-furniture/page.tsx",
    "app/partner/page.tsx",
    "app/admin/page.tsx",
  ]) {
    const source = readFileSync(untouched, "utf8");
    assert.doesNotMatch(source, /lib\/typography\/fonts|vibodeTypographyVariables|VibodeWordmark|type-hero|type-button/);
  }
  const editorShell = readFileSync("app/editor/page.tsx", "utf8");
  assert.match(editorShell, /<VibodeWordmark className="h-8 w-auto shrink-0 text-ink-secondary" \/>/);
  assert.match(editorShell, /import \{ vibodeTypographyVariables \} from "@\/lib\/typography\/fonts";/);
  assert.equal((editorShell.match(/\$\{vibodeTypographyVariables\}/g) ?? []).length, 1);
  const editorHeaderStart = editorShell.indexOf(
    '<header className="flex h-12 shrink-0 items-center justify-between border-b border-line bg-canvas px-4 text-ink">',
  );
  const editorHeader = editorShell.slice(editorHeaderStart, editorShell.indexOf("</header>", editorHeaderStart));
  assert.equal((editorHeader.match(/type-button-compact/g) ?? []).length, 6);
  assert.doesNotMatch(editorHeader, /type-button(?!-compact)|type-hero|type-page-heading/);
  const workflowStart = editorShell.indexOf('data-editor-right-panel-surface="workflow"');
  const versionsHeading = '<div className="type-section-heading">Versions</div>';
  const workflowRegion = editorShell.slice(workflowStart, editorShell.indexOf(versionsHeading, workflowStart));
  const versionsShelf = editorShell.slice(
    editorShell.indexOf(versionsHeading),
    editorShell.indexOf('id="versions-panel-body"', editorShell.indexOf(versionsHeading)),
  );
  assert.equal((workflowRegion.match(/type-button(?!-compact)/g) ?? []).length, 3);
  assert.equal((workflowRegion.match(/type-section-heading/g) ?? []).length, 1);
  assert.equal((versionsShelf.match(/type-button-compact/g) ?? []).length, 3);
  assert.doesNotMatch(versionsShelf, /type-button(?!-compact)/);
  assert.doesNotMatch(
    editorShell
      .replace('import { vibodeTypographyVariables } from "@/lib/typography/fonts";\n', "")
      .replace("${vibodeTypographyVariables}", "")
      .replace(editorHeader, "")
      .replace(workflowRegion, "")
      .replace(versionsShelf, ""),
    /lib\/typography\/fonts|vibodeTypographyVariables|type-hero|type-button|type-page-heading|type-card-title|type-section-heading|type-dialog-heading|VibodeIconButton|<VibodeButton/,
  );
  assert.match(editorShell, /import \{ vibodeButtonClassName \} from "@\/components\/ui\/VibodeButton";/);
  assert.doesNotMatch(
    editorShell.replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";', ""),
    /VibodeButton/,
  );
  const header = readFileSync("components/my-rooms/MyRoomsHeader.tsx", "utf8");
  assert.doesNotMatch(header, /lib\/typography\/fonts|vibodeTypographyVariables|type-hero|tracking-tight|text-2xl/);
  assert.match(header, /type-page-heading/);
  assert.match(header, /className="type-button"/);
  const furnitureHeader = readFileSync("components/my-furniture/MyFurnitureHeader.tsx", "utf8");
  assert.doesNotMatch(furnitureHeader, /lib\/typography\/fonts|vibodeTypographyVariables|tracking-tight|text-2xl/);
  for (const source of [header, furnitureHeader]) {
    assert.match(source, /<VibodeWordmark className="mb-2 h-8 w-auto text-ink-secondary" \/>/);
  }
  assert.match(furnitureHeader, /type-page-heading/);
  assert.match(furnitureHeader, /className=\{`\$\{vibodeButtonClassName\(\{ variant: "outline", size: "standard" \}\)\} type-button`\}/);

  const approved = [
    ["brand/fonts/quicksand/Quicksand-Medium.woff2", "678e86bb1936ba2fc522204f574b9f7e694efabcc044183369ca62cad03f8591"],
    ["brand/fonts/quicksand/Quicksand-SemiBold.woff2", "135abf8e55e50066377f57c536d2288ab7cf5989c30fea2977c5c5331b90d622"],
    ["brand/fonts/dm-sans/DMSans[opsz,wght].woff2", "0add1329f56a835a5df780b431ece97fff8b2a2deaa930aee93f1d4b9f3b2f5e"],
  ] as const;
  for (const [file, hash] of approved) {
    const bytes = readFileSync(file);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), hash);
  }
  const distributedLicenses = [
    ["brand/fonts/quicksand/OFL.txt", "public/font-licenses/quicksand/OFL.txt"],
    ["brand/fonts/dm-sans/OFL.txt", "public/font-licenses/dm-sans/OFL.txt"],
  ] as const;
  for (const [source, distributed] of distributedLicenses) {
    const original = readFileSync(source);
    const copy = readFileSync(distributed);
    assert.equal(copy.equals(original), true);
    assert.match(original.toString("utf8"), /SIL OPEN FONT LICENSE Version 1\.1/);
    assert.match(original.toString("utf8"), /^Copyright /);
  }
  assert.equal(existsSync("public/font-licenses/inter"), false);
  assert.equal(existsSync("public/font-licenses/lato"), false);
  assert.doesNotMatch(landing, /font-licenses/);
  assert.doesNotMatch(login, /font-licenses/);
  const svg = readFileSync("brand/logos/VibodeLogo.svg");
  assert.equal(svg.byteLength, 3373);
  assert.equal(createHash("sha256").update(svg).digest("hex"), "baa87f2bd03f718ff36166f512e9580a0a8119f6dfd0cb0f082d0ac225510da9");
  assert.match(config, /\.\/brand\/fonts\/\*\*\/\*/);
  assert.match(config, /\.\/brand\/logos\/\*\*\/\*/);

  const wordmark = readFileSync("components/brand/VibodeWordmark.tsx", "utf8");
  assert.equal(svg.toString("utf8").match(/viewBox="([^"]+)"/)?.[1], wordmark.match(/viewBox="([^"]+)"/)?.[1]);
  const masterPaths = [...svg.toString("utf8").matchAll(/<path d="([^"]+)"/g)].map((match) => match[1]);
  const componentPaths = [...wordmark.matchAll(/<path fill="currentColor" d="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(masterPaths.length, 6);
  assert.deepEqual(componentPaths, masterPaths);
  assert.match(masterPaths[4] ?? "", /^M1868\.28,399\.33/);
  const masterCircle = svg.toString("utf8").match(/<circle ([^/]+)\/>/)?.[1];
  assert.equal(masterCircle, 'cx="486.03" cy="227.39" r="27.65" transform="translate(89.95 589.4) rotate(-67.5)"');
  assert.match(wordmark, new RegExp(masterCircle?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") ?? "$^"));
  assert.doesNotMatch(wordmark, /next\/font|design-studio\/wordmark|#[0-9A-Fa-f]{3,8}/);
  assert.match(wordmark, /aria-label=\{title\}/);
  assert.match(wordmark, /preserveAspectRatio="xMidYMid meet"/);

  const lab = readFileSync("app/dev/design-studio/typography-lab.tsx", "utf8");
  assert.match(lab, /data-typography-system="v1"/);
  assert.match(lab, /type-hero/);
  assert.match(lab, /type-figures-tabular/);
  assert.doesNotMatch(lab, /next\/font\/local|lib\/typography\/fonts/);
});

type StyleRule = {
  classes: string[];
  property: string;
  value: string;
  layer: string | null;
  important: boolean;
  order: number;
};

function styleRules(root: Root, properties: ReadonlySet<string>): { rules: StyleRule[]; layers: string[] } {
  const layers: string[] = [];
  root.walkAtRules("layer", (atRule: AtRule) => {
    for (const name of atRule.params.split(",").map((item) => item.trim()).filter(Boolean)) {
      if (!layers.includes(name)) layers.push(name);
    }
  });

  const rules: StyleRule[] = [];
  let order = 0;
  root.walkRules((rule) => {
    const declarations = rule.nodes.filter(
      (node) => node.type === "decl" && properties.has(node.prop),
    );
    if (declarations.length === 0) return;
    for (const selector of splitSelectors(rule.selector)) {
      const classes = selectorClasses(selector);
      if (!classes) continue;
      for (const declaration of declarations) {
        if (declaration.type !== "decl") continue;
        rules.push({
          classes,
          property: declaration.prop,
          value: declaration.value,
          layer: layerName(rule),
          important: declaration.important === true,
          order,
        });
        order += 1;
      }
    }
  });
  return { rules, layers };
}

function resolvedStyle(rules: StyleRule[], layers: string[], classNames: string, property: string): string | null {
  const present = new Set(classNames.split(/\s+/).filter(Boolean));
  const matches = rules.filter(
    (rule) => rule.property === property && rule.classes.every((name) => present.has(name)),
  );
  if (matches.length === 0) return null;
  const winner = matches.reduce((best, candidate) => {
    const bestLayer = best.layer === null ? layers.length : layers.indexOf(best.layer);
    const candidateLayer = candidate.layer === null ? layers.length : layers.indexOf(candidate.layer);
    if (candidateLayer !== bestLayer) return candidateLayer > bestLayer ? candidate : best;
    if (candidate.important !== best.important) return candidate.important ? candidate : best;
    if (candidate.classes.length !== best.classes.length) {
      return candidate.classes.length > best.classes.length ? candidate : best;
    }
    return candidate.order > best.order ? candidate : best;
  });
  return winner.value;
}

test("My Rooms adopts approved typography roles without leaving its route", async () => {
  const page = readFileSync("components/my-rooms/MyRoomsPage.tsx", "utf8");
  const header = readFileSync("components/my-rooms/MyRoomsHeader.tsx", "utf8");
  const sidebar = readFileSync("components/my-rooms/MyRoomsSidebar.tsx", "utf8");
  const contextBar = readFileSync("components/my-rooms/MyRoomsContextBar.tsx", "utf8");
  const grid = readFileSync("components/my-rooms/MyRoomsGrid.tsx", "utf8");
  const card = readFileSync("components/my-rooms/RoomCard.tsx", "utf8");
  const moveMenu = readFileSync("components/my-rooms/MoveToFolderMenu.tsx", "utf8");
  const createDialog = readFileSync("components/my-rooms/CreateFolderDialog.tsx", "utf8");
  const surface = readFileSync("components/my-rooms/surface.ts", "utf8");
  const layoutFile = readFileSync("components/my-rooms/MyRoomsLayout.tsx", "utf8");

  assert.equal(page.match(/<MyRoomsTypographyBoundary>/g)?.length, 3);
  assert.equal(page.match(/<\/MyRoomsTypographyBoundary>/g)?.length, 3);
  assert.equal(page.match(/className=\{vibodeTypographyVariables\}/g)?.length, 1);
  const signedIn = page.slice(page.lastIndexOf("<MyRoomsTypographyBoundary>"));
  assert.match(signedIn, /<CreateFolderDialog/);
  assert.match(signedIn, /rename-room-title/);
  assert.match(signedIn, /rename-folder-title/);
  assert.match(signedIn, /delete-room-title/);
  assert.match(signedIn, /delete-folder-title/);
  assert.match(signedIn, /type-supporting flex-1/);
  assert.match(signedIn, /<\/MyRoomsTypographyBoundary>/);
  assert.match(page, /type-body text-ink-secondary">Checking your session/);
  assert.match(page, /type-page-heading text-ink">My Rooms/);
  assert.match(page, /type-body mt-2/);
  assert.match(page, /type-dialog-heading/);
  assert.match(page, /type-input-label/);
  assert.match(page, /type-input mt-1/);
  assert.match(page, /type-button-compact/);
  assert.match(page, /\$\{myRoomsFieldClass\} type-input/);
  assert.doesNotMatch(page, /tracking-tight|text-2xl|text-sm |text-xs |leading-relaxed|VibodeWordmark/);

  assert.match(header, /type-page-heading/);
  assert.match(header, /type-supporting/);
  assert.match(header, /type-input/);
  assert.match(header, /size="large"/);
  assert.match(header, /size="standard"/);
  assert.match(header, /htmlFor="my-rooms-search"/);
  assert.match(header, /htmlFor="my-rooms-sort"/);
  assert.doesNotMatch(header, /tracking-tight|text-2xl|text-sm|text-xs/);

  assert.match(sidebar, /type-navigation/);
  assert.match(sidebar, /type-technical-label uppercase tracking-\[0\.18em\]/);
  assert.match(sidebar, /type-supporting/);
  assert.match(contextBar, /type-supporting/);
  assert.match(contextBar, /type-technical-label/);
  assert.match(grid, /type-card-title/);
  assert.match(grid, /type-supporting/);
  assert.match(grid, /size="large" className="type-button mt-5"/);
  assert.match(grid, /grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4/);
  assert.match(grid, /aspect-\[4\/3\]/);
  assert.match(card, /type-card-title/);
  assert.match(card, /type-supporting/);
  assert.match(card, /type-technical-label uppercase tracking-\[0\.16em\]/);
  assert.match(card, /type-technical-control/);
  assert.match(card, /aspect-\[4\/3\]/);
  assert.match(card, /inline-flex h-7 w-7/);
  assert.match(card, /w-44/);
  assert.doesNotMatch(card, /type-button|text-\[10px\]|text-sm|text-xs/);
  assert.match(moveMenu, /type-supporting/);
  assert.doesNotMatch(moveMenu, /text-xs|text-\[11px\]/);
  assert.match(createDialog, /type-dialog-heading/);
  assert.match(createDialog, /type-input-label/);
  assert.match(createDialog, /type-input/);
  assert.match(createDialog, /className="type-button"/);
  assert.match(surface, /max-w-md/);
  assert.match(surface, /type-supporting w-full rounded-md/);
  assert.match(surface, /value: "type-numeric-compact text-ink"/);
  assert.match(surface, /label: "type-supporting text-ink-secondary"/);
  assert.doesNotMatch(surface, /font-medium|text-xs|text-\[11px\]|type-figures-tabular/);
  assert.doesNotMatch(layoutFile, /vibodeTypographyVariables|type-page-heading/);
  assert.match(layoutFile, /hidden w-64 shrink-0 lg:block/);

  const legacy = /text-2xl|text-xl|text-base|text-sm|text-xs|text-\[1[01]px\]|text-\[10px\]|tracking-tight|leading-relaxed|font-semibold|font-medium/;
  for (const file of sourceFiles("components/my-rooms")) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, legacy, file);
    if (!file.endsWith("/MyRoomsHeader.tsx")) assert.doesNotMatch(source, /VibodeWordmark/, file);
  }
  for (const file of sourceFiles("app/my-rooms")) {
    assert.doesNotMatch(readFileSync(file, "utf8"), /VibodeWordmark|vibodeTypographyVariables/);
  }
  const myRoomsSource = sourceFiles("components/my-rooms").map((file) => readFileSync(file, "utf8")).join("\n");
  assert.doesNotMatch(myRoomsSource, /type-hero|type-figures-tabular|type-section-heading/);

  for (const shared of [
    "components/ui/VibodeButton.tsx",
    "components/ui/VibodeIconButton.tsx",
    "components/auth/SignOutButton.tsx",
    "components/tokens/TokenBalanceBadge.tsx",
    "components/tokens/TokenStatusNotice.tsx",
    "app/layout.tsx",
  ]) {
    const source = readFileSync(shared, "utf8");
    assert.doesNotMatch(source, /vibodeTypographyVariables|lib\/typography\/fonts|type-page-heading|type-card-title/);
  }
  const notice = readFileSync("components/tokens/TokenStatusNotice.tsx", "utf8");
  assert.match(notice, /<span className="font-medium">You/);
  const badge = readFileSync("components/tokens/TokenBalanceBadge.tsx", "utf8");
  assert.match(badge, /text-xs \$\{shellClassName\}/);
  assert.match(badge, /<span className=\{labelClassName\}>Tokens<\/span>/);
  assert.match(badge, /<span className=\{valueClassName\}>/);

  const generated = await postcss([tailwindcss()]).process(css, { from: "app/globals.css" });
  assert.match(generated.css, /--text-sm:\s*0\.875rem;/);
  assert.match(generated.css, /--text-xs:\s*0\.75rem;/);
  assert.match(generated.css, /--font-weight-semibold:\s*600;/);
  assert.match(generated.css, /--font-weight-medium:\s*500;/);
  const properties = new Set(["font-size", "font-weight", "line-height", "letter-spacing", "font-family"]);
  const { rules, layers } = styleRules(generated.root, properties);
  const button = "type-button text-sm font-semibold leading-none";
  assert.equal(resolvedStyle(rules, layers, button, "font-family"), DM_SANS);
  assert.equal(resolvedStyle(rules, layers, button, "font-size"), "var(--text-sm)");
  assert.equal(resolvedStyle(rules, layers, button, "font-weight"), "var(--font-weight-semibold)");
  assert.equal(resolvedStyle(rules, layers, button, "line-height"), "1");
  assert.equal(resolvedStyle(rules, layers, button, "letter-spacing"), null);
  const compact = "type-button-compact text-xs font-semibold leading-none";
  assert.equal(resolvedStyle(rules, layers, compact, "font-family"), DM_SANS);
  assert.equal(resolvedStyle(rules, layers, compact, "font-size"), "var(--text-xs)");
  assert.equal(resolvedStyle(rules, layers, compact, "font-weight"), "var(--font-weight-semibold)");
  assert.equal(resolvedStyle(rules, layers, compact, "line-height"), "1");
  assert.equal(resolvedStyle(rules, layers, "type-page-heading", "font-size"), "1.75rem");
  assert.equal(resolvedStyle(rules, layers, "type-page-heading", "font-weight"), "600");
  assert.equal(resolvedStyle(rules, layers, "type-page-heading", "letter-spacing"), null);
  assert.equal(resolvedStyle(rules, layers, "type-card-title", "font-size"), "1rem");
  assert.equal(resolvedStyle(rules, layers, "type-card-title", "font-weight"), "500");
  assert.equal(resolvedStyle(rules, layers, "type-dialog-heading", "font-size"), "1.125rem");
  assert.equal(resolvedStyle(rules, layers, "type-dialog-heading", "font-weight"), "600");
  assert.equal(resolvedStyle(rules, layers, "type-input", "font-size"), "0.875rem");
  assert.equal(resolvedStyle(rules, layers, "type-input-label", "font-size"), "0.75rem");
  assert.equal(resolvedStyle(rules, layers, "type-input-label", "font-weight"), "500");
  assert.equal(resolvedStyle(rules, layers, "type-technical-label", "font-size"), "0.6875rem");
  assert.equal(resolvedStyle(rules, layers, "type-supporting", "line-height"), "1.4");
  assert.equal(resolvedStyle(rules, layers, "type-numeric-compact", "font-family"), DM_SANS);
  assert.equal(resolvedStyle(rules, layers, "type-numeric-compact", "font-size"), "0.75rem");
  assert.equal(resolvedStyle(rules, layers, "type-numeric-compact", "font-weight"), "500");
  assert.equal(
    resolvedStyle(rules, layers, "type-numeric-compact font-medium", "font-weight"),
    "var(--font-weight-medium)",
  );
});
