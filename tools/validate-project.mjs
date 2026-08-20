import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile("module.json", "utf8"));

assert.equal(manifest.id, "mobile-companion");
assert.equal(manifest.compatibility.minimum, "13");
assert.ok(manifest.relationships.systems.some(({ id }) => id === "pf1"));
assert.equal("system" in manifest, false, "Usa relationships.systems en lugar de system");

const declaredFiles = [
  ...manifest.esmodules,
  ...manifest.styles,
  ...manifest.languages.map(({ path }) => path),
  "templates/mobile-companion.hbs"
];

await Promise.all(declaredFiles.map((path) => access(path)));
console.log(`Manifest y ${declaredFiles.length} recursos validados.`);
