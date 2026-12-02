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

test("the operational font module is local and activated on landing and login", () => {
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
  assert.deepEqual([...activated].sort(), ["app/login/LoginInner.tsx", "app/page.tsx"]);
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
    "components/my-rooms/MyRoomsHeader.tsx",
    "app/editor/page.tsx",
    "app/layout.tsx",
  ]) {
    const source = readFileSync(untouched, "utf8");
    assert.doesNotMatch(source, /lib\/typography\/fonts|vibodeTypographyVariables|VibodeWordmark|type-hero|type-button/);
  }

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
