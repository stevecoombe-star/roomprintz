import { readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();

const DOM_RENDER_FILES = [
  "lib/vibode-stage/partner-add-product.test.ts",
  "lib/vibode-stage/partner-catalog-workspace.test.ts",
  "lib/vibode-stage/partner-inline-glb-upload.test.ts",
  "lib/vibode-stage/partner-model-library.test.ts",
  "lib/vibode-stage/partner-product-editor.test.ts",
  "lib/vibode-stage/partner-ux11-catalog-order.test.ts",
  "lib/vibode-stage/partner-ux12-variant-order.test.ts",
  "lib/vibode-stage/partner-ux7-certification.test.ts",
  "lib/vibode-stage/partner-ux8-model-thumbnails.test.ts",
  "lib/vibode-stage/partner-variant-model-thumbnails.test.ts",
];

function listed(dir, prefix) {
  return readdirSync(path.join(root, dir))
    .filter((name) => name.endsWith(".test.ts") && (prefix == null || name.startsWith(prefix)))
    .map((name) => `${dir}/${name}`)
    .sort();
}

const original = [
  ...listed("lib/afc-v2-runtime", "pi5b-"),
  ...listed("lib/vibode-stage", null),
];
const domImporters = original.filter((file) => (
  readFileSync(path.join(root, file), "utf8").includes('from "react-dom/server"')
));
const expectedDom = [...DOM_RENDER_FILES].sort();
if (domImporters.join("\n") !== expectedDom.join("\n")) {
  console.error("PI5B_DOM_PARTITION_MISMATCH");
  console.error(`importers ${domImporters.length}`);
  for (const file of domImporters) console.error(`IMPORTER ${file}`);
  process.exit(1);
}

const dom = new Set(expectedDom);
const serverFiles = original.filter((file) => !dom.has(file));
const covered = new Set([...serverFiles, ...expectedDom]);
if (covered.size !== original.length || original.some((file) => !covered.has(file))) {
  console.error("PI5B_DISCOVERY_GAP");
  process.exit(1);
}

console.log(`PI5B_ORIGINAL_FILES ${original.length}`);
console.log(`PI5B_SERVER_FILES ${serverFiles.length}`);
console.log(`PI5B_DOM_FILES ${expectedDom.length}`);
for (const file of original) {
  console.log(`PI5B_FILE ${dom.has(file) ? "dom" : "server"} ${file}`);
}

function run(condition, files) {
  const args = ["--import", "tsx", "--test", "--test-concurrency=1", ...files];
  if (condition) args.unshift("--conditions=react-server");
  return spawnSync(process.execPath, args, { cwd: root, stdio: "inherit" });
}

console.log("PI5B_SERVER_BEGIN");
const server = run(true, serverFiles);
console.log(`PI5B_SERVER_EXIT ${server.status ?? 1}`);
console.log("PI5B_DOM_BEGIN");
const rendered = run(false, expectedDom);
console.log(`PI5B_DOM_EXIT ${rendered.status ?? 1}`);
process.exit((server.status ?? 1) !== 0 || (rendered.status ?? 1) !== 0 ? 1 : 0);
