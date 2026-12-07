import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path: string): string {
  return readFileSync(path, "utf8");
}

test("landing and login adopt the retail palette without changing other auth surfaces", () => {
  const landing = source("app/page.tsx");
  const login = source("app/login/LoginInner.tsx");
  const panel = source("components/AuthPanel.tsx");
  const banner = source("components/LatestFurnitureCollectionImportBanner.tsx");
  const account = source("app/app/page.tsx");
  const profile = source("app/app/profile/page.tsx");
  const editor = source("app/editor/page.tsx");

  assert.match(landing, /scheme-light min-h-screen bg-canvas text-ink/);
  assert.match(landing, /See it in your room before you buy\./);
  assert.match(landing, /variant="primary"\s+size="large"/);
  assert.match(landing, /Log in \/ Create account/);
  assert.match(landing, /appearance="retail"/);
  assert.match(landing, /typography="vibode"/);
  assert.match(landing, /See it in your room before you buy\./);
  assert.doesNotMatch(landing, /Vibode • Closed Beta/);
  assert.match(landing, /scrollIntoView/);
  assert.doesNotMatch(landing, /emerald-|slate-950|#[0-9A-Fa-f]{3,8}\b/);

  assert.match(login, /scheme-light min-h-screen bg-canvas text-ink/);
  assert.match(login, /sanitizeNextPath/);
  assert.match(login, /<AuthPanel appearance="retail" typography="vibode" \/>/);
  assert.match(login, /vibodeTypographyVariables/);
  assert.match(login, /<VibodeWordmark className="mb-4 max-md:h-14 md:h-16 w-auto text-ink-secondary" \/>/);
  assert.match(login, /type-page-heading/);
  assert.match(login, /Log in to Vibode/);
  assert.doesNotMatch(login, /text-lg|text-\[11px\]/);
  assert.match(login, /Redirect after login:/);
  assert.doesNotMatch(login, /emerald-|slate-950|router\.replace\([^n]/);

  assert.match(panel, /appearance = "default"/);
  assert.match(panel, /bg-slate-900 border border-slate-800/);
  assert.match(panel, /bg-emerald-500 hover:bg-emerald-400/);
  assert.match(panel, /signInWithPassword/);
  assert.match(panel, /supabase\.auth\.signUp/);
  assert.match(panel, /type="password"/);
  assert.match(panel, /const emailId = useId\(\)/);
  assert.match(panel, /const passwordId = useId\(\)/);
  assert.match(panel, /const betaCodeId = useId\(\)/);
  assert.match(panel, /htmlFor=\{emailId\}/);
  assert.match(panel, /id=\{emailId\}/);
  assert.match(panel, /htmlFor=\{passwordId\}/);
  assert.match(panel, /id=\{passwordId\}/);
  assert.match(panel, /htmlFor=\{betaCodeId\}/);
  assert.match(panel, /id=\{betaCodeId\}/);
  assert.doesNotMatch(panel, /id="email"|id="password"|id="beta/);
  assert.match(panel, /variant="primary" size="compact"/);
  assert.match(panel, /typography\?: "vibode"/);
  assert.match(panel, /type-input-label/);
  assert.match(panel, /type-button-compact/);
  assert.match(panel, /block \$\{vibodeType \? "type-input-label" : "text-\[11px\]"\}/);
  assert.match(panel, /text-danger/);
  assert.doesNotMatch(panel, /#[0-9A-Fa-f]{3,8}\b/);

  assert.match(banner, /appearance = "default"/);
  assert.match(banner, /border-emerald-500\/40 bg-emerald-500\/10/);
  assert.match(banner, /href="#auth-panel"/);
  assert.match(banner, /appearance === "retail"/);
  assert.match(banner, /typography\?: "vibode"/);
  assert.match(banner, /text-xs font-medium uppercase tracking-wide text-ink-secondary/);

  assert.match(account, /<AuthPanel \/>/);
  assert.doesNotMatch(account, /appearance="retail"|VibodeButton/);
  assert.match(profile, /<AuthPanel \/>/);
  assert.doesNotMatch(profile, /appearance="retail"|VibodeButton/);
  assert.match(editor, /<LatestFurnitureCollectionImportBanner appearance="retail" \/>/);
  assert.equal((editor.match(/<LatestFurnitureCollectionImportBanner\b/g) ?? []).length, 1);
  assert.equal((editor.match(/appearance="retail"/g) ?? []).length, 1);
  assert.match(editor, /<VibodeWordmark className="h-8 w-auto shrink-0 text-ink-secondary" \/>/);
  assert.doesNotMatch(editor, /typography="vibode"|<VibodeButton|<VibodeIconButton/);
  assert.match(editor, /import \{ vibodeButtonClassName \} from "@\/components\/ui\/VibodeButton";/);
  assert.doesNotMatch(
    editor.replace('import { vibodeButtonClassName } from "@/components/ui/VibodeButton";', ""),
    /VibodeButton|VibodeIconButton/,
  );
});
