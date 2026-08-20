import assert from "node:assert/strict";
import test from "node:test";

globalThis.foundry = {
  applications: {
    api: {
      ApplicationV2: class {
        constructor() {}
        async _prepareContext() {
          return {};
        }
      },
      HandlebarsApplicationMixin: (Base) => class extends Base {}
    }
  }
};

globalThis.game = {
  i18n: {
    format: (key, data) => `${key}:${data.level}`,
    localize: (key) => key
  }
};

const { MobileCompanionApp } = await import("../scripts/mobile-companion-app.mjs");
const { PF1Adapter } = await import("../scripts/pf1-adapter.mjs");

function adapterFixture() {
  const actor = {
    id: "actor-1",
    name: "Thorgar Ironwolf",
    img: "thorgar.webp",
    isOwner: true,
    race: { name: "Humano" },
    itemTypes: {
      class: [{ name: "Guerrero", subType: "base", system: { level: 8 } }],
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
    rollSavingThrow: async () => undefined
  };
  return new PF1Adapter(actor);
}

test("prepara el contexto completo mostrado por la pantalla Principal", async () => {
  const app = new MobileCompanionApp({ adapter: adapterFixture() });
  const context = await app._prepareContext({});

  assert.equal(context.actor.name, "Thorgar Ironwolf");
  assert.equal(context.actor.identityLabel, "Humano · Guerrero 8");
  assert.equal(context.actor.hp.percent, 81);
  assert.deepEqual(context.actor.saves.map(({ value }) => value), ["+8", "+5", "+10"]);
  assert.equal(context.tabs.length, 5);
  assert.equal(context.tabs.filter(({ implemented }) => implemented).length, 1);
});
