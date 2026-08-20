import assert from "node:assert/strict";
import test from "node:test";

globalThis.foundry = {
  applications: {
    api: {
      ApplicationV2: class {
        constructor() {}
        async render() {}
        async _prepareContext() {
          return {};
        }
        _onClose() {}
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
  assert.equal(context.tabs.length, 6);
  assert.equal(context.tabs.every(({ active }) => typeof active === "boolean"), true);
  assert.equal(context.view.main, true);
});

test("muestra en el overlay el RollResult devuelto por el adaptador", async () => {
  const shown = [];
  const result = { label: "Fortitude", naturalRoll: 14, modifier: 11, total: 25 };
  const adapter = adapterFixture();
  adapter.rollSave = async (saveId) => {
    assert.equal(saveId, "fort");
    return result;
  };
  const rollResultOverlay = {
    show: (value) => shown.push(value),
    destroy: () => {}
  };
  const app = new MobileCompanionApp({ adapter, rollResultOverlay });
  const target = { dataset: { saveId: "fort" }, disabled: false };

  await MobileCompanionApp.DEFAULT_OPTIONS.actions.rollSave.call(app, {}, target);

  assert.deepEqual(shown, [result]);
  assert.equal(target.disabled, false);
});

test("mantiene el botón desactivado hasta que termina la tirada", async () => {
  let finishRoll;
  const adapter = adapterFixture();
  adapter.rollSave = () => new Promise((resolve) => {
    finishRoll = resolve;
  });
  const rollResultOverlay = { show: () => {}, destroy: () => {} };
  const app = new MobileCompanionApp({ adapter, rollResultOverlay });
  const target = { dataset: { saveId: "will" }, disabled: false };

  const pendingAction = MobileCompanionApp.DEFAULT_OPTIONS.actions.rollSave.call(app, {}, target);
  assert.equal(target.disabled, true);

  finishRoll({ label: "Will", naturalRoll: 12, modifier: 10, total: 22 });
  await pendingAction;
  assert.equal(target.disabled, false);
});

test("no muestra un overlay cuando PF1 cancela la tirada", async () => {
  let showCalls = 0;
  const adapter = adapterFixture();
  adapter.rollSave = async () => null;
  const rollResultOverlay = {
    show: () => { showCalls += 1; },
    destroy: () => {}
  };
  const app = new MobileCompanionApp({ adapter, rollResultOverlay });
  const target = { dataset: { saveId: "ref" }, disabled: false };

  await MobileCompanionApp.DEFAULT_OPTIONS.actions.rollSave.call(app, {}, target);

  assert.equal(showCalls, 0);
  assert.equal(target.disabled, false);
});

test("destruye cualquier overlay activo al cerrar la aplicación", () => {
  let destroyed = false;
  const rollResultOverlay = {
    show: () => {},
    destroy: () => { destroyed = true; }
  };
  const app = new MobileCompanionApp({ adapter: adapterFixture(), rollResultOverlay });

  app._onClose({});

  assert.equal(destroyed, true);
});

test("cambia a Habilidades y prepara su vista mediante PF1SkillAdapter", async () => {
  const summary = adapterFixture();
  const calls = [];
  const skillResult = { label: "Perception", naturalRoll: 17, modifier: 12, total: 29 };
  const app = new MobileCompanionApp({
    adapters: {
      summary,
      skills: {
        listSkills: ({ favorites }) => {
          calls.push(favorites);
          return [{ id: "per", name: "Perception", total: 12, totalLabel: "+12", ranks: 8, favorite: true }];
        },
        rollSkill: async () => skillResult
      }
    },
    favoriteStore: { list: () => ["per"], toggle: async () => true },
    rollResultOverlay: { show: () => {}, destroy: () => {} },
    actionFeedbackOverlay: { show: () => {}, destroy: () => {} }
  });

  await MobileCompanionApp.DEFAULT_OPTIONS.actions.changeTab.call(app, {}, { dataset: { tabId: "skills" } });
  const context = await app._prepareContext({});

  assert.equal(app.activeTab, "skills");
  assert.equal(context.view.skills, true);
  assert.equal(context.skills.favorites[0].id, "per");
  assert.deepEqual(calls, [["per"]]);
});
