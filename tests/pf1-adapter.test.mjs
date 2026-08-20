import assert from "node:assert/strict";
import test from "node:test";

import { PF1Adapter } from "../scripts/pf1-adapter.mjs";

function actorFixture(overrides = {}) {
  return {
    id: "actor-1",
    name: "Valeros",
    img: "valeros.webp",
    isOwner: true,
    race: { name: "Humano" },
    itemTypes: {
      class: [
        { name: "Guerrero", subType: "base", system: { level: 8 } }
      ],
      race: []
    },
    system: {
      details: { level: { value: 8 } },
      attributes: {
        ac: { normal: { total: 21 } },
        hp: { value: 34, max: 42 }
      }
    },
    getRollData: () => ({
      attributes: {
        savingThrows: {
          fort: { total: 8 },
          ref: { total: 5 },
          will: { total: 10 }
        }
      }
    }),
    rollSavingThrow: async (saveId, options) => ({ saveId, options }),
    ...overrides
  };
}

test("adapta el resumen PF1 al modelo de la UI", () => {
  const summary = new PF1Adapter(actorFixture()).getSummary();

  assert.deepEqual(summary, {
    id: "actor-1",
    name: "Valeros",
    image: "valeros.webp",
    identity: {
      race: "Humano",
      classes: [{ name: "Guerrero", level: 8 }],
      level: 8
    },
    ac: 21,
    hp: { value: 34, max: 42 },
    saves: { fort: 8, ref: 5, will: 10 }
  });
});

test("ignora clases raciales y míticas en la identidad visual", () => {
  const actor = actorFixture({
    itemTypes: {
      class: [
        { name: "Humanoide", subType: "racial", system: { level: 2 } },
        { name: "Guerrero", subType: "base", system: { level: 6 } },
        { name: "Campeón", subType: "mythic", system: { level: 1 } }
      ],
      race: []
    }
  });

  assert.deepEqual(new PF1Adapter(actor).getSummary().identity.classes, [
    { name: "Guerrero", level: 6 }
  ]);
});

test("delega las salvaciones en ActorPF con skipDialog", async () => {
  const result = await new PF1Adapter(actorFixture()).rollSave("fort");

  assert.deepEqual(result, {
    saveId: "fort",
    options: { skipDialog: true }
  });
});

test("rechaza ids de salvación y actores sin ownership", async () => {
  const adapter = new PF1Adapter(actorFixture());
  await assert.rejects(() => adapter.rollSave("perception"), RangeError);

  const withoutOwnership = new PF1Adapter(actorFixture({ isOwner: false }));
  await assert.rejects(() => withoutOwnership.rollSave("will"), /permiso/);
});
