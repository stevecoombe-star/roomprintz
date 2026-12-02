import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { GET as getTypographyFont } from "./fonts/[file]/route";
import { INITIAL_FACES, ON_DEMAND_FACES, TypographyLab } from "./typography-lab";
import { GET as getWordmark } from "./wordmark/route";

const SPECIMENS = [
  "See it in your room before you buy.",
  "My Rooms",
  "Contemporary Lounge Chair",
  "Start New Room",
  "Move · Rotate · Size",
  "0.825 m · 0.780 m · 0.910 m",
  "$1,249.00 · 100% · 1.25",
];

function assignEnv(value: string | undefined) {
  const env = process.env as Record<string, string | undefined>;
  if (value === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = value;
}

test("the typography lab stays inside the development studio and keeps product type", () => {
  const layout = readFileSync("app/layout.tsx", "utf8");
  assert.match(layout, /Geist, Geist_Mono/);
  assert.doesNotMatch(layout, /Quicksand|DM Sans|DMSans|InterVariable|Lato/);

  const css = readFileSync("app/globals.css", "utf8");
  assert.match(css, /font-family: Arial, Helvetica, sans-serif;/);
  assert.match(css, /--font-sans: var\(--font-geist-sans\);/);
  assert.match(css, /--font-mono: var\(--font-geist-mono\);/);

  const config = readFileSync("next.config.js", "utf8");
  assert.match(config, /outputFileTracingExcludes/);
  assert.match(config, /\.\/brand\/fonts\/\*\*\/\*/);
  assert.match(config, /\.\/brand\/logos\/\*\*\/\*/);

  const route = readFileSync("app/dev/design-studio/fonts/[file]/route.ts", "utf8");
  const gateAt = route.indexOf("assertDesignStudioDevelopmentOnly()");
  assert.ok(gateAt >= 0);
  for (const readAt of route.matchAll(/readFile\(/g)) {
    assert.ok((readAt.index ?? -1) > gateAt);
  }
  assert.doesNotMatch(route, /next\/font/);
  assert.doesNotMatch(route, /path\.join\(\s*process\.cwd\(\)\s*,\s*[^"'\s]/);
  const staticFontPaths = [
    "brand/fonts/quicksand/Quicksand-Medium.woff2",
    "brand/fonts/quicksand/Quicksand-SemiBold.woff2",
    "brand/fonts/dm-sans/DMSans[opsz,wght].woff2",
    "brand/fonts/inter/InterVariable.woff2",
    "brand/fonts/lato/Lato-Regular.ttf",
    "brand/fonts/lato/Lato-Medium.ttf",
    "brand/fonts/lato/Lato-SemiBold.ttf",
  ];
  assert.equal(route.match(/readFile\(/g)?.length, staticFontPaths.length);
  for (const fontPath of staticFontPaths) {
    assert.ok(route.includes(`"${fontPath}"`));
  }
  assert.equal(INITIAL_FACES.some((face) => /inter|lato/.test(face.url)), false);
  assert.match(ON_DEMAND_FACES.inter[0]?.url ?? "", /inter-variable\.woff2/);
  assert.equal(ON_DEMAND_FACES.lato.length, 3);

  for (const product of ["app/page.tsx", "app/login/LoginInner.tsx", "components/my-rooms/MyRoomsHeader.tsx", "app/editor/page.tsx"]) {
    const source = readFileSync(product, "utf8");
    assert.doesNotMatch(source, /Vibode Quicksand|Vibode DM Sans|Vibode Inter|Vibode Lato|brand\/fonts|VibodeLogo/);
  }

  const editor = readFileSync("app/editor/page.tsx", "utf8");
  assert.match(editor, /system-ui, sans-serif/);
  const overlay = readFileSync("lib/renderVibodeRemoveOverlay.ts", "utf8");
  assert.match(overlay, /font-family="sans-serif"/);

  const publicFonts = readdirSync("public", { recursive: true }).map(String);
  assert.equal(publicFonts.some((file) => file.endsWith(".woff2") || file.endsWith(".ttf")), false);

  const wordmark = "brand/logos/VibodeLogo.svg";
  assert.equal(existsSync("VibodeLogo.svg"), false);
  assert.equal(existsSync("public/VibodeLogo.svg"), false);
  const wordmarkBytes = readFileSync(wordmark);
  assert.equal(wordmarkBytes.byteLength, 3373);
  assert.equal(createHash("sha256").update(wordmarkBytes).digest("hex"), "baa87f2bd03f718ff36166f512e9580a0a8119f6dfd0cb0f082d0ac225510da9");
  const wordmarkRoute = readFileSync("app/dev/design-studio/wordmark/route.ts", "utf8");
  assert.ok(wordmarkRoute.indexOf("assertDesignStudioDevelopmentOnly()") < wordmarkRoute.indexOf("readFile("));
  assert.match(wordmarkRoute, /image\/svg\+xml/);
  assert.doesNotMatch(wordmarkRoute, /path\.join\(process\.cwd\(\), file\)/);
  const labSource = readFileSync("app/dev/design-studio/typography-lab.tsx", "utf8");
  assert.doesNotMatch(labSource, /<path\b|viewBox="0 0 2058 764"/);

  const html = renderToStaticMarkup(createElement(TypographyLab));
  assert.match(html, /data-wordmark-status="pending"/);
  assert.match(html, /data-wordmark-treatment="black-on-white"/);
  assert.match(html, /data-wordmark-treatment="charcoal-on-warm-white"/);
  assert.match(html, /data-wordmark-treatment="teal-on-white"/);
  assert.match(html, /data-wordmark-treatment="white-on-teal"/);
  assert.match(html, /baa87f2bd03f718ff36166f512e9580a0a8119f6dfd0cb0f082d0ac225510da9/);
  assert.match(html, /data-comparison="dm-sans"/);
  assert.match(html, /name="typography-comparison"/);
  assert.match(html, /Quicksand \+ DM Sans — preferred and default/);
  assert.match(html, /data-font-group="quicksand-500"/);
  assert.match(html, /data-font-status="pending"/);
  assert.match(html, /data-font-group="arial"[^>]*data-font-status="system"/);
  assert.match(html, /data-role="marketing-hero"/);
  assert.match(html, /data-role="technical-11"/);
  assert.match(html, /data-typography-system="v1"/);
  assert.match(html, /Typography System V1\.0 is active on the Landing and Login pages\. Adoption across remaining product screens is progressive\./);
  assert.doesNotMatch(html, /Product screens do not use these classes yet/);
  assert.match(html, /type-page-heading/);
  assert.match(html, /type-figures-tabular/);
  assert.match(html, /MAKE ROOM FOR IDEAS/);
  assert.match(html, /data-quicksand-numerals="proportional-only"/);
  for (const specimen of SPECIMENS) {
    assert.ok(html.includes(specimen));
  }
});

test("the official wordmark is served only by the development route", async () => {
  const previous = process.env.NODE_ENV;
  try {
    assignEnv("production");
    await assert.rejects(() => getWordmark(), (error: unknown) => {
      assert.match(String((error as { digest?: string }).digest), /;404$/);
      return true;
    });
    assignEnv("development");
    const response = await getWordmark();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/svg+xml");
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const bytes = new Uint8Array(await response.arrayBuffer());
    const disk = readFileSync("brand/logos/VibodeLogo.svg");
    assert.equal(bytes.byteLength, disk.byteLength);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), createHash("sha256").update(disk).digest("hex"));
  } finally {
    assignEnv(previous);
  }
});

test("typography font files are served only by the development route", async () => {
  const previous = process.env.NODE_ENV;
  try {
    assignEnv("production");
    await assert.rejects(
      () =>
        getTypographyFont(new Request("http://127.0.0.1/font"), {
          params: Promise.resolve({ file: "quicksand-medium.woff2" }),
        }),
      (error: unknown) => {
        assert.match(String((error as { digest?: string }).digest), /;404$/);
        return true;
      },
    );

    assignEnv("development");
    const response = await getTypographyFont(new Request("http://127.0.0.1/font"), {
      params: Promise.resolve({ file: "quicksand-medium.woff2" }),
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "font/woff2");
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const bytes = new Uint8Array(await response.arrayBuffer());
    const disk = readFileSync(path.join("brand/fonts/quicksand/Quicksand-Medium.woff2"));
    assert.equal(bytes.byteLength, disk.byteLength);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), createHash("sha256").update(disk).digest("hex"));

    const inter = await getTypographyFont(new Request("http://127.0.0.1/font"), {
      params: Promise.resolve({ file: "inter-variable.woff2" }),
    });
    assert.equal(inter.status, 200);
    assert.equal(inter.headers.get("content-type"), "font/woff2");
    const interBytes = new Uint8Array(await inter.arrayBuffer());
    const interDisk = readFileSync("brand/fonts/inter/InterVariable.woff2");
    assert.equal(createHash("sha256").update(interBytes).digest("hex"), createHash("sha256").update(interDisk).digest("hex"));

    const lato = await getTypographyFont(new Request("http://127.0.0.1/font"), {
      params: Promise.resolve({ file: "lato-regular.ttf" }),
    });
    assert.equal(lato.status, 200);
    assert.equal(lato.headers.get("content-type"), "font/ttf");
    const latoBytes = new Uint8Array(await lato.arrayBuffer());
    const latoDisk = readFileSync("brand/fonts/lato/Lato-Regular.ttf");
    assert.equal(createHash("sha256").update(latoBytes).digest("hex"), createHash("sha256").update(latoDisk).digest("hex"));

    for (const file of ["../package.json", "inter-italic.woff2", "lato-bold.ttf"]) {
      await assert.rejects(
        () =>
          getTypographyFont(new Request("http://127.0.0.1/font"), {
            params: Promise.resolve({ file }),
          }),
        (error: unknown) => {
          assert.match(String((error as { digest?: string }).digest), /;404$/);
          return true;
        },
      );
    }

    assignEnv("production");
    await assert.rejects(
      () =>
        getTypographyFont(new Request("http://127.0.0.1/font"), {
          params: Promise.resolve({ file: "inter-variable.woff2" }),
        }),
      (error: unknown) => {
        assert.match(String((error as { digest?: string }).digest), /;404$/);
        return true;
      },
    );
  } finally {
    assignEnv(previous);
  }
});
