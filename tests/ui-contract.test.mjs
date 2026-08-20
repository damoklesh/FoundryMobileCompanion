import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const template = await readFile("templates/mobile-companion.hbs", "utf8");
const main = await readFile("scripts/main.mjs", "utf8");
const overlay = await readFile("scripts/roll-result-overlay.mjs", "utf8");
const css = await readFile("styles/mobile-companion.css", "utf8");

test("la plantilla expone las tres salvaciones como acciones PF1", () => {
  assert.match(template, /data-action="rollSave"/);
  assert.match(template, /data-save-id="\{\{id\}\}"/);
});

test("la navegación conserva las cinco pestañas del POC", () => {
  assert.match(template, /class="mc-tabs"/);
  assert.match(template, /\{\{#each tabs\}\}/);
});

test("la sincronización observa Actor y cambios de asignación de usuario", () => {
  assert.match(main, /Hooks\.on\("updateActor"/);
  assert.match(main, /Hooks\.on\("updateUser"/);
});

test("el resultado se muestra en una capa fija sin ocupar espacio del layout", () => {
  assert.match(overlay, /className = "roll-result-overlay"/);
  assert.match(css, /\.roll-result-overlay\s*\{[\s\S]*?position:\s*fixed/);
  assert.match(css, /z-index:\s*100100/);
  assert.match(css, /mc-roll-result-in/);
  assert.match(css, /mc-roll-result-out/);
});
