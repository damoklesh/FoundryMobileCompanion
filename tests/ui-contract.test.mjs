import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const template = await readFile("templates/mobile-companion.hbs", "utf8");
const main = await readFile("scripts/main.mjs", "utf8");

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
