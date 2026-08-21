import assert from "node:assert/strict";
import test from "node:test";
import { FoundryResolutionWarningSuppressor } from "../scripts/foundry-resolution-warning-suppressor.mjs";

test("resolution suppressor solo elimina el aviso exacto", () => {
  const removed = [];
  const nodes = [
    { textContent: "Foundry Virtual Tabletop requires a usable window dimensions of 1024px by 768px or greater", remove() { removed.push("resolution"); } },
    { textContent: "Otro error de Foundry", remove() { removed.push("other"); } }
  ];
  const document = { querySelectorAll: () => nodes };
  const service = new FoundryResolutionWarningSuppressor({ document });
  assert.equal(service.scan(), 1);
  assert.deepEqual(removed, ["resolution"]);
});
