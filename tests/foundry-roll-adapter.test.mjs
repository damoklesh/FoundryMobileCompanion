import assert from "node:assert/strict";
import test from "node:test";

import {
  buildCustomRollFormula,
  FoundryRollAdapter,
  normalizeCustomRoll
} from "../scripts/adapters/foundry-roll-adapter.mjs";

test("construye una fórmula determinista sin aceptar texto libre", () => {
  assert.equal(buildCustomRollFormula({ dice: { 20: 1, 4: 2 }, modifier: 0 }), "1d20 + 2d4");
  assert.equal(buildCustomRollFormula({ dice: { 6: 3 }, modifier: 5 }), "3d6 + 5");
  assert.equal(buildCustomRollFormula({ dice: { 8: 1 }, modifier: -2 }), "1d8 - 2");
});

test("rechaza selecciones vacías, dados desconocidos y límites inválidos", () => {
  assert.throws(() => normalizeCustomRoll({ dice: {} }), /al menos un dado/);
  assert.throws(() => normalizeCustomRoll({ dice: { 20: 1, 3: 1 } }), /no permitido/);
  assert.throws(() => normalizeCustomRoll({ dice: { 20: 21 } }), /d20/);
  assert.throws(() => normalizeCustomRoll({ dice: { 6: 1.5 } }), /d6/);
  assert.throws(() => normalizeCustomRoll({ dice: { 20: 1 }, modifier: 1000 }), /modificador/);
});

test("evalúa con Roll de Foundry y publica el ChatMessage normal", async () => {
  const calls = [];
  class FakeRoll {
    constructor(formula, data) { this.formula = formula; this.data = data; }
    async evaluate() { calls.push(["evaluate"]); this.result = "14 + 3 + 2"; this.total = 19; return this; }
    async toMessage(data) { calls.push(["toMessage", data]); return { id: "message-1" }; }
  }
  const actor = { id: "a1", name: "Valeros", isOwner: true, getRollData: () => ({ bonus: 2 }) };
  const ChatMessageClass = { implementation: { getSpeaker: ({ actor: value }) => ({ actor: value.id }) } };
  const result = await new FoundryRollAdapter(actor, { RollClass: FakeRoll, ChatMessageClass }).roll({
    dice: { 20: 1, 4: 1 }, modifier: 2
  });

  assert.deepEqual(result, {
    label: "Custom roll",
    formula: "1d20 + 1d4 + 2",
    breakdown: "14 + 3 + 2",
    total: 19
  });
  assert.deepEqual(calls[0], ["evaluate"]);
  assert.equal(calls[1][0], "toMessage");
  assert.deepEqual(calls[1][1].speaker, { actor: "a1" });
});

test("rechaza actores sin ownership", async () => {
  const adapter = new FoundryRollAdapter({ isOwner: false }, { RollClass: class {} });
  await assert.rejects(() => adapter.roll({ dice: { 20: 1 } }), /permiso/);
});
