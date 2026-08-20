import assert from "node:assert/strict";
import test from "node:test";

import { PF1Adapter } from "../scripts/pf1-adapter.mjs";

function actorFixture(overrides = {}) {
  return {
    id: "actor-1",
    name: "Valeros",
    img: "valeros.webp",
    isOwner: true,
    statuses: new Set(),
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
    rollSavingThrow: async () => ({
      rolls: [{ d20: { total: 14 }, bonus: 11, total: 25 }]
    }),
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
    statuses: [],
    saves: { fort: 8, ref: 5, will: 10 }
  });
});

test("adapta Actor.statuses usando los nombres e iconos configurados por Foundry/PF1", () => {
  const previousConfig = globalThis.CONFIG;
  const previousGame = globalThis.game;
  globalThis.CONFIG = {
    statusEffects: [
      { id: "invisible", name: "PF1.Invisible", img: "icons/invisible.svg" },
      { id: "prone", name: "PF1.Prone", img: "icons/prone.svg" }
    ]
  };
  globalThis.game = { i18n: { localize: (key) => ({ "PF1.Invisible": "Invisible", "PF1.Prone": "Tumbado/a" })[key] ?? key } };
  try {
    const summary = new PF1Adapter(actorFixture({ statuses: new Set(["prone", "invisible"]) })).getSummary();
    assert.deepEqual(summary.statuses, [
      { id: "invisible", label: "Invisible", img: "icons/invisible.svg" },
      { id: "prone", label: "Tumbado/a", img: "icons/prone.svg" }
    ]);
  } finally {
    globalThis.CONFIG = previousConfig;
    globalThis.game = previousGame;
  }
});

test("actualiza la vida mediante Actor.update y conserva valores negativos de PF1", async () => {
  const updates = [];
  const actor = actorFixture({ update: async (changes) => updates.push(changes) });
  const adapter = new PF1Adapter(actor);
  assert.equal(await adapter.updateHealth(-3), -3);
  assert.deepEqual(updates, [{ "system.attributes.hp.value": -3 }]);
  await assert.rejects(() => adapter.updateHealth(3.5), /entero/);
  await assert.rejects(() => new PF1Adapter(actorFixture({ isOwner: false })).updateHealth(10), /permiso/);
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
  let receivedSaveId;
  let receivedOptions;
  const actor = actorFixture({
    rollSavingThrow: async (saveId, options) => {
      receivedSaveId = saveId;
      receivedOptions = options;
      return { rolls: [{ d20: { total: 14 }, bonus: 11, total: 25 }] };
    }
  });
  const result = await new PF1Adapter(actor).rollSave("fort");

  assert.deepEqual(result, {
    label: "Fortitude",
    naturalRoll: 14,
    modifier: 11,
    total: 25
  });
  assert.equal(receivedSaveId, "fort");
  assert.deepEqual(receivedOptions, { skipDialog: true });
});

test("delega el descanso completo en ActorPF.performRest", async () => {
  const calls = [];
  const actor = actorFixture({
    performRest: async (options) => {
      calls.push(options);
      return { options, updateData: {}, itemUpdates: [] };
    }
  });

  const feedback = await new PF1Adapter(actor).rest();

  assert.deepEqual(calls, [{ verbose: true }]);
  assert.equal(feedback.label, "Descansar");
  assert.match(feedback.detail, /descanso/i);
});

test("no publica feedback si un hook de PF1 cancela el descanso", async () => {
  const adapter = new PF1Adapter(actorFixture({ performRest: async () => undefined }));
  assert.equal(await adapter.rest(), null);
});

test("delega iniciativa en ActorPF y permite que PF1 cree el combatiente y el chat", async () => {
  const calls = [];
  const actor = actorFixture({
    rollInitiative: async (options) => { calls.push(options); return { id: "combat-1" }; }
  });
  const feedback = await new PF1Adapter(actor).rollInitiative();

  assert.deepEqual(calls, [{ createCombatants: true, skipDialog: true }]);
  assert.equal(feedback.label, "Initiative");
  assert.match(feedback.detail, /initiative/i);
});

test("no inventa feedback cuando PF1 no puede tirar iniciativa", async () => {
  const adapter = new PF1Adapter(actorFixture({ rollInitiative: async () => null }));
  assert.equal(await adapter.rollInitiative(), null);
});

test("extrae el resultado evaluado para Reflejos y Voluntad", () => {
  const adapter = new PF1Adapter(actorFixture());
  const message = { rolls: [{ d20: { total: 17 }, bonus: -2, total: 15 }] };

  assert.deepEqual(adapter.extractRollResult(message, "ref"), {
    label: "Reflex",
    naturalRoll: 17,
    modifier: -2,
    total: 15
  });
  assert.deepEqual(adapter.extractRollResult(message, "will"), {
    label: "Will",
    naturalRoll: 17,
    modifier: -2,
    total: 15
  });
});

test("no crea feedback si PF1 cancela la tirada mediante un hook", async () => {
  const adapter = new PF1Adapter(actorFixture({
    rollSavingThrow: async () => undefined
  }));

  assert.equal(await adapter.rollSave("fort"), null);
});

test("rechaza resultados que no contienen el D20RollPF de PF1", () => {
  const adapter = new PF1Adapter(actorFixture());

  assert.throws(
    () => adapter.extractRollResult({ rolls: [] }, "fort"),
    /D20RollPF/
  );
});

test("rechaza cada campo numérico ausente o no evaluado", () => {
  const adapter = new PF1Adapter(actorFixture());
  const invalidRolls = [
    { d20: {}, bonus: 11, total: 25 },
    { d20: { total: 14 }, total: 25 },
    { d20: { total: 14 }, bonus: 11 }
  ];

  for (const roll of invalidRolls) {
    assert.throws(() => adapter.extractRollResult({ rolls: [roll] }, "fort"), /D20RollPF/);
  }
});

test("localiza la etiqueta en el adaptador sin trasladar PF1 al overlay", () => {
  const previousGame = globalThis.game;
  globalThis.game = { i18n: { localize: (key) => `localized:${key}` } };

  try {
    const result = new PF1Adapter(actorFixture()).extractRollResult(
      { rolls: [{ d20: { total: 14 }, bonus: 11, total: 25 }] },
      "fort"
    );
    assert.equal(result.label, "localized:MOBILE_COMPANION.Saves.Fortitude");
  } finally {
    globalThis.game = previousGame;
  }
});

test("rechaza ids de salvación y actores sin ownership", async () => {
  const adapter = new PF1Adapter(actorFixture());
  await assert.rejects(() => adapter.rollSave("perception"), RangeError);

  const withoutOwnership = new PF1Adapter(actorFixture({ isOwner: false }));
  await assert.rejects(() => withoutOwnership.rollSave("will"), /permiso/);
});
