import assert from "node:assert/strict";
import test from "node:test";

import { ShakeRoll } from "../scripts/rolls/shake-roll.mjs";

function fixture({ enable3dDice = true } = {}) {
  const events = [];
  class FakeRoll {
    constructor(formula) {
      this.formula = formula;
      this.total = null;
      events.push(["created", this]);
    }

    async evaluate() {
      this.total = 17;
      events.push(["evaluated", this]);
      return this;
    }

    async toMessage(data) {
      events.push(["message", this, data]);
    }
  }
  const dice3dService = {
    async publishRoll(sourceRoll, data, options) {
      events.push(["dice3d", sourceRoll, options]);
      return sourceRoll.toMessage(data);
    }
  };
  const actor = { id: "actor-1", name: "Thorgar", isOwner: true };
  const roll = new ShakeRoll(actor, {
    RollClass: FakeRoll,
    ChatMessageClass: { implementation: { getSpeaker: ({ actor: source }) => ({ actor: source.id }) } },
    dice3dService,
    enable3dDice: () => enable3dDice,
    logger: { warn: (...args) => events.push(["warning", ...args]) }
  });
  return { roll, events };
}

test("evalúa una sola Roll y publica esa misma instancia para la animación del mensaje", async () => {
  const { roll, events } = fixture();
  const result = await roll.execute();
  const instance = events.find(([event]) => event === "created")[1];

  assert.equal(events.filter(([event]) => event === "created").length, 1);
  assert.equal(events.find(([event]) => event === "dice3d")[1], instance);
  assert.equal(events.find(([event]) => event === "message")[1], instance);
  assert.deepEqual(events.map(([event]) => event), ["created", "evaluated", "dice3d", "message"]);
  assert.deepEqual(events.find(([event]) => event === "dice3d")[2], { animate: true });
  assert.deepEqual(result, { label: "D20", naturalRoll: 17, modifier: 0, total: 17 });
});

test("el setting 3D desactiva solo la animación", async () => {
  const { roll, events } = fixture({ enable3dDice: false });
  await roll.execute();
  assert.deepEqual(events.find(([event]) => event === "dice3d")[2], { animate: false });
  assert.equal(events.some(([event]) => event === "message"), true);
});
