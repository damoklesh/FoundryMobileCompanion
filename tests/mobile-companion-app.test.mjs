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
  assert.equal(context.tabs.length, 7);
  assert.equal(context.tabs.every(({ active }) => typeof active === "boolean"), true);
  assert.equal(context.view.main, true);
});

test("prepara CombatState sin acceder a result antes de inicializarlo", async () => {
  const app = new MobileCompanionApp({
    adapter: adapterFixture(),
    combatService: { getState: () => ({ appMode: "combat", phase: "waiting", round: 1, canEndTurn: false, cueKey: null }) }
  });
  const context = await app._prepareContext({});
  assert.equal(context.combat.phase, "waiting");
  assert.equal(context.combat.round, 1);
});

test("no crea Combat Dock cuando CombatState es normal", async () => {
  const app = new MobileCompanionApp({ adapter: adapterFixture(), combatService: { getState: () => ({ appMode: "normal", phase: "normal" }) } });
  assert.equal((await app._prepareContext({})).combat, undefined);
});

test("abre el editor de vida y delega el nuevo valor entero al adaptador", async () => {
  const updates = [];
  const adapter = adapterFixture();
  adapter.updateHealth = async (value) => updates.push(value);
  const app = new MobileCompanionApp({ adapter });

  await MobileCompanionApp.DEFAULT_OPTIONS.actions.openHealthEditor.call(app);
  assert.equal((await app._prepareContext({})).healthEditor.value, 34);

  app.element = { querySelector: (selector) => selector === "[data-mc-health-value]" ? { value: "-2" } : null };
  await MobileCompanionApp.DEFAULT_OPTIONS.actions.saveHealth.call(app, {}, { disabled: false });
  assert.deepEqual(updates, [-2]);
  assert.equal((await app._prepareContext({})).healthEditor, undefined);
});

test("activa Shake to Roll desde el gesto UI y muestra el resultado del mismo d20", async () => {
  const settingChanges = [];
  const previousSettings = game.settings;
  game.settings = { set: async (...args) => settingChanges.push(args) };
  const shown = [];
  const service = {
    enabled: false,
    state: "disabled",
    setTrigger(trigger) { this.trigger = trigger; },
    setStateChange(callback) { this.stateChange = callback; },
    async enable() {
      this.enabled = true;
      this.state = "ready";
      await this.stateChange?.(this.state);
      return true;
    },
    disable() {
      this.enabled = false;
      this.state = "disabled";
      this.stateChange?.(this.state);
    }
  };
  const result = { label: "D20", naturalRoll: 17, modifier: 0, total: 17 };
  try {
    const app = new MobileCompanionApp({
      adapters: { summary: adapterFixture(), shakeRoll: { execute: async () => result } },
      shakeToRollService: service,
      rollResultOverlay: { show: (value) => shown.push(value), destroy: () => {} }
    });
    assert.equal((await app._prepareContext({})).shake.state, "disabled");

    await MobileCompanionApp.DEFAULT_OPTIONS.actions.toggleShake.call(app);
    assert.equal(service.enabled, true);
    assert.deepEqual(settingChanges[0], ["mobile-companion", "enableShakeToRoll", true]);
    assert.equal((await app._prepareContext({})).shake.state, "ready");

    await service.trigger();
    assert.deepEqual(shown, [result]);

    await MobileCompanionApp.DEFAULT_OPTIONS.actions.toggleShake.call(app);
    assert.equal(service.enabled, false);
    assert.deepEqual(settingChanges[1], ["mobile-companion", "enableShakeToRoll", false]);
  } finally {
    game.settings = previousSettings;
  }
});

test("prepara la pestaña Mapa y confirma un movimiento mediante el adaptador táctico", async () => {
  const moves = [];
  const mapAdapter = {
    getMap: ({ movementMode, selectedOffset }) => ({
      available: true,
      movement: {
        active: movementMode,
        selectedLabel: selectedOffset ? "F9" : "",
        canConfirm: Boolean(selectedOffset)
      }
    }),
    moveOwnToken: async (destination) => {
      moves.push(destination);
      return { label: "Movimiento completado", detail: "Posición actual: F9" };
    }
  };
  const feedback = [];
  const app = new MobileCompanionApp({
    adapters: { summary: adapterFixture(), map: mapAdapter },
    actionFeedbackOverlay: { show: (value) => feedback.push(value), destroy: () => {} }
  });

  await MobileCompanionApp.DEFAULT_OPTIONS.actions.changeTab.call(app, {}, { dataset: { tabId: "map" } });
  await MobileCompanionApp.DEFAULT_OPTIONS.actions.beginMapMove.call(app);
  await MobileCompanionApp.DEFAULT_OPTIONS.actions.selectMapCell.call(app, {}, { dataset: { mapRow: "8", mapColumn: "5" } });
  let context = await app._prepareContext({});
  assert.equal(context.view.map, true);
  assert.equal(context.map.movement.selectedLabel, "F9");

  const target = { disabled: false, dataset: {} };
  await MobileCompanionApp.DEFAULT_OPTIONS.actions.confirmMapMove.call(app, {}, target);
  context = await app._prepareContext({});
  assert.deepEqual(moves, [{ i: 8, j: 5 }]);
  assert.equal(feedback[0].label, "Movimiento completado");
  assert.equal(context.map.movement.active, false);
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

test("solo incrementa el badge del chat al crear mensajes", async () => {
  const app = new MobileCompanionApp({ adapter: adapterFixture() });

  await app.onChatChanged({ isNew: false });
  let context = await app._prepareContext({});
  assert.equal(context.tabs.find(({ id }) => id === "chat").badge, null);

  await app.onChatChanged({ isNew: true });
  context = await app._prepareContext({});
  assert.equal(context.tabs.find(({ id }) => id === "chat").badge, 1);
});

test("muestra RollResultOverlay al recibir la card de un ataque del usuario móvil", async () => {
  const shown = [];
  const attackResult = { label: "Shortbow Attack", naturalRoll: 19, modifier: 10, total: 29 };
  const previousUser = game.user;
  game.user = { id: "user-1" };
  try {
    const app = new MobileCompanionApp({
      adapters: {
        summary: adapterFixture(),
        chat: { attackRollResult: () => attackResult, listMessages: () => [] }
      },
      rollResultOverlay: { show: (value) => shown.push(value), destroy: () => {} }
    });

    await app.onChatChanged({
      isNew: true,
      message: { user: { id: "user-1" }, speaker: { actor: "actor-1" } }
    });
    await app.onChatChanged({
      isNew: true,
      message: { user: { id: "user-1" }, speaker: { actor: "another-actor" } }
    });

    assert.deepEqual(shown, [attackResult]);
  } finally {
    game.user = previousUser;
  }
});

test("descansar usa el adaptador PF1 y expone estado busy", async () => {
  let finishRest;
  const adapter = adapterFixture();
  adapter.rest = () => new Promise((resolve) => { finishRest = resolve; });
  const feedback = [];
  const attributes = new Map();
  const classes = new Set();
  const target = {
    disabled: false,
    dataset: {},
    classList: { toggle: (name, active) => active ? classes.add(name) : classes.delete(name) },
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: (name) => attributes.delete(name)
  };
  const app = new MobileCompanionApp({
    adapter,
    rollResultOverlay: { show: () => {}, destroy: () => {} },
    actionFeedbackOverlay: { show: (value) => feedback.push(value), destroy: () => {} }
  });

  const pending = MobileCompanionApp.DEFAULT_OPTIONS.actions.restActor.call(app, {}, target);
  await Promise.resolve();
  assert.equal(target.disabled, true);
  assert.equal(attributes.get("aria-busy"), "true");
  assert.equal(classes.has("is-busy"), true);

  finishRest({ label: "Descansar", detail: "Descanso completo" });
  await pending;
  assert.equal(target.disabled, false);
  assert.equal(attributes.has("aria-busy"), false);
  assert.equal(classes.has("is-busy"), false);
  assert.equal(feedback.length, 1);
});

test("iniciativa usa la acción nativa PF1 con protección busy", async () => {
  const adapter = adapterFixture();
  const shown = [];
  adapter.rollInitiative = async () => ({ label: "Iniciativa", detail: "Tracker actualizado" });
  const app = new MobileCompanionApp({
    adapter,
    actionFeedbackOverlay: { show: (value) => shown.push(value), destroy: () => {} },
    genericRollOverlay: { show: () => {}, destroy: () => {} }
  });
  const target = { disabled: false, dataset: {} };

  await MobileCompanionApp.DEFAULT_OPTIONS.actions.rollInitiative.call(app, {}, target);

  assert.equal(target.disabled, false);
  assert.equal(shown[0].label, "Iniciativa");
});

test("el constructor de dados se reinicia al abrir y entrega solo estado efímero al adaptador", async () => {
  const adapter = adapterFixture();
  const selections = [];
  const shown = [];
  const rolls = {
    formula: ({ dice, modifier }) => `${dice[20]}d20 + ${dice[4]}d4 + ${modifier}`,
    roll: async (selection) => {
      selections.push(structuredClone(selection));
      return { label: "Tirada personalizada", formula: "1d20 + 2d4", breakdown: "14 + 3 + 2", total: 19 };
    }
  };
  const app = new MobileCompanionApp({
    adapters: { summary: adapter, rolls },
    genericRollOverlay: { show: (value) => shown.push(value), destroy: () => {} },
    rollResultOverlay: { show: () => {}, destroy: () => {} },
    actionFeedbackOverlay: { show: () => {}, destroy: () => {} }
  });

  await MobileCompanionApp.DEFAULT_OPTIONS.actions.openDiceBuilder.call(app);
  let context = await app._prepareContext({});
  assert.equal(context.diceBuilder.dice.find(({ sides }) => sides === 20).count, 1);

  const plusD4 = { dataset: { dieSides: "4", delta: "1" } };
  await MobileCompanionApp.DEFAULT_OPTIONS.actions.adjustDie.call(app, {}, plusD4);
  await MobileCompanionApp.DEFAULT_OPTIONS.actions.adjustDie.call(app, {}, plusD4);
  const target = { disabled: false, dataset: {} };
  await MobileCompanionApp.DEFAULT_OPTIONS.actions.rollCustomDice.call(app, {}, target);

  assert.equal(selections[0].dice[4], 2);
  assert.equal(shown[0].formula, "1d20 + 2d4");
  context = await app._prepareContext({});
  assert.equal(context.diceBuilder, undefined);

  await MobileCompanionApp.DEFAULT_OPTIONS.actions.openDiceBuilder.call(app);
  context = await app._prepareContext({});
  assert.equal(context.diceBuilder.dice.find(({ sides }) => sides === 4).count, 0);
});

test("un tap de ataque entrega itemId/actionId y no convierte el resultado PF1 en feedback", async () => {
  const calls = [];
  const feedback = [];
  const app = new MobileCompanionApp({
    adapters: {
      summary: adapterFixture(),
      attacks: {
        useAttack: async (attack) => {
          calls.push(attack);
          return { opaquePF1Result: true };
        }
      }
    },
    actionFeedbackOverlay: { show: (value) => feedback.push(value), destroy: () => {} }
  });
  const target = {
    disabled: false,
    dataset: { itemId: "5arn1Lkc7xcGN1rT", actionId: "v3teurqmkaib0rai" }
  };

  await MobileCompanionApp.DEFAULT_OPTIONS.actions.useAttack.call(app, {}, target);

  assert.deepEqual(calls, [{
    itemId: "5arn1Lkc7xcGN1rT",
    actionId: "v3teurqmkaib0rai"
  }]);
  assert.equal(feedback.length, 0, "la acción principal no muestra una card descriptiva");
  assert.equal(target.disabled, false);
});
