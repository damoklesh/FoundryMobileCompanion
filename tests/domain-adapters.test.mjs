import assert from "node:assert/strict";
import test from "node:test";

import {
  extractPF1AttackSummary,
  FoundryChatAdapter
} from "../scripts/adapters/foundry-chat-adapter.mjs";
import { PF1AttackAdapter } from "../scripts/adapters/pf1-attack-adapter.mjs";
import { PF1InventoryAdapter } from "../scripts/adapters/pf1-inventory-adapter.mjs";
import { PF1SkillAdapter } from "../scripts/adapters/pf1-skill-adapter.mjs";
import { PF1SpellAdapter } from "../scripts/adapters/pf1-spell-adapter.mjs";
import { FavoriteStore } from "../scripts/favorite-store.mjs";

globalThis.game ??= {};
globalThis.game.i18n = { localize: (key) => key };

test("PF1SkillAdapter descubre subhabilidades y delega rollSkill sin reconstruir la tirada", async () => {
  const calls = [];
  const info = {
    per: { name: "Perception", mod: 12, ability: "wis", rank: 8, rt: false, acp: false },
    "crf.crf1": { name: "Alchemy", fullName: "Craft (Alchemy)", mod: 10, ability: "int", rank: 6, rt: true, acp: false }
  };
  const actor = {
    isOwner: true,
    allSkills: ["per", "crf.crf1"],
    getSkillInfo: (id) => info[id],
    rollSkill: async (...args) => {
      calls.push(args);
      return { rolls: [{ d20: { total: 17 }, bonus: 10, total: 27 }] };
    }
  };
  const adapter = new PF1SkillAdapter(actor);
  const rows = adapter.listSkills({ favorites: ["crf.crf1"] });

  assert.deepEqual(rows.map(({ id }) => id), ["crf.crf1", "per"]);
  assert.equal(rows[0].parentSkill, "crf");
  assert.equal(rows[0].favorite, true);
  assert.equal(rows[0].totalLabel, "+10");
  assert.deepEqual(await adapter.rollSkill("crf.crf1"), {
    label: "Craft (Alchemy)", naturalRoll: 17, modifier: 10, total: 27
  });
  assert.deepEqual(calls, [["crf.crf1", { skipDialog: true }]]);
});

test("PF1SpellAdapter conserva spellbook, recursos y uso nativo de ItemSpellPF", async () => {
  const useCalls = [];
  const magicMissile = {
    id: "spell-1", type: "spell", name: "Magic Missile", img: "spell.webp", canUse: true,
    spellbook: { spontaneous: false },
    system: { spellbook: "primary", level: 1, school: "evo", preparation: { value: 3, max: 3 }, atWill: false },
    getSpellUses: (max) => max ? 3 : 3,
    use: async (options) => { useCalls.push(options); return { resolved: true }; }
  };
  const usedSpell = {
    id: "spell-2", type: "spell", name: "Invisibility", canUse: false,
    spellbook: { spontaneous: false },
    system: { spellbook: "primary", level: 2, school: "ill", preparation: { value: 0, max: 1 }, atWill: false },
    getSpellUses: (max) => max ? 1 : 0,
    use: async () => ({})
  };
  const actor = {
    isOwner: true,
    itemTypes: { class: [{ name: "Wizard", system: { tag: "wizard" } }], spell: [magicMissile, usedSpell] },
    items: [magicMissile, usedSpell],
    system: { attributes: { spells: { spellbooks: {
      primary: { inUse: true, class: "wizard", spells: { spell1: { value: 3, max: 4 } } }
    } } } }
  };
  const adapter = new PF1SpellAdapter(actor);

  assert.deepEqual(adapter.listSpellbooks(), [{ id: "primary", name: "Wizard" }]);
  const rows = adapter.listSpells({ spellbookId: "primary", favorites: ["spell-1"] });
  assert.equal(rows[0].name, "Magic Missile");
  assert.equal(rows[0].favorite, true);
  assert.equal(rows[0].state, "ready");
  assert.equal(rows[1].state, "used");
  assert.deepEqual(adapter.getSlotSummary("primary"), [{ level: 1, value: 3, max: 4, label: "3/4" }]);
  await adapter.useSpell("spell-1");
  assert.deepEqual(useCalls, [{ chatMessage: true, skipDialog: true }]);
});

test("PF1AttackAdapter descubre mwak/rwak en system.actions y conserva sus IDs reales", () => {
  const item = (id, name, selectedActionId, actionType) => ({
    id, type: "weapon", name, img: `${id}.webp`,
    system: { actions: [{
      id: selectedActionId, name: "Attack", actionType, canUse: true,
      range: { value: actionType === "rwak" ? "60" : "", units: actionType === "rwak" ? "ft" : "melee" },
      damage: { parts: [{ formula: "1d6" }] }
    }, { id: `${selectedActionId}-utility`, name: "Draw", actionType: "utility" }] },
    use: async () => undefined
  });
  const weapons = [
    item("PzbIFhUmID4pdW7k", "Rapier +1 agil", "0d81rmzzhwlf6sfo", "mwak"),
    item("5arn1Lkc7xcGN1rT", "Shortbow", "v3teurqmkaib0rai", "rwak"),
    item("8aXT58BZDijScxTO", "Dagger", "3d5k15aepyp5sclw", "mwak")
  ];
  const actor = { isOwner: true, items: new Map(weapons.map((weapon) => [weapon.id, weapon])) };
  const adapter = new PF1AttackAdapter(actor);
  const rows = adapter.listAttacks({ favorites: ["5arn1Lkc7xcGN1rT:v3teurqmkaib0rai"] });

  assert.equal(rows.length, 3, "las acciones que no son ataques no se muestran");
  assert.deepEqual(rows.map(({ itemId, actionId, name, type }) => ({ itemId, actionId, name, type })), [
    { itemId: "8aXT58BZDijScxTO", actionId: "3d5k15aepyp5sclw", name: "Dagger", type: "mwak" },
    { itemId: "PzbIFhUmID4pdW7k", actionId: "0d81rmzzhwlf6sfo", name: "Rapier +1 agil", type: "mwak" },
    { itemId: "5arn1Lkc7xcGN1rT", actionId: "v3teurqmkaib0rai", name: "Shortbow", type: "rwak" }
  ]);
  assert.equal(rows.find(({ name }) => name === "Shortbow").favorite, true);
});

test("PF1AttackAdapter delega el ataque a ItemPF.use, abre el diálogo y devuelve PF1 opaco", async () => {
  const calls = [];
  const pf1Result = { internal: { opaque: true } };
  const weapon = {
    id: "5arn1Lkc7xcGN1rT", name: "Shortbow",
    system: { actions: [{ id: "v3teurqmkaib0rai", actionType: "rwak" }] },
    use: async (options) => { calls.push(options); return pf1Result; }
  };
  const actor = { isOwner: true, items: new Map([[weapon.id, weapon]]) };
  const adapter = new PF1AttackAdapter(actor);

  const result = await adapter.useAttack({ itemId: weapon.id, actionId: "v3teurqmkaib0rai" });

  assert.deepEqual(calls, [{ actionId: "v3teurqmkaib0rai", chatMessage: true, skipDialog: false }]);
  assert.equal(result, pf1Result, "el adaptador no interpreta ni sustituye el resultado PF1");
});

test("PF1AttackAdapter falla claramente si itemId o actionId ya no existen", async () => {
  let useCalls = 0;
  const weapon = {
    id: "weapon-1", name: "Shortbow",
    system: { actions: [{ id: "attack-1", actionType: "rwak" }] },
    use: async () => { useCalls += 1; }
  };
  const adapter = new PF1AttackAdapter({ isOwner: true, items: new Map([[weapon.id, weapon]]) });

  await assert.rejects(adapter.useAttack({ itemId: "missing", actionId: "attack-1" }), /Attack item not found: missing/);
  await assert.rejects(adapter.useAttack({ itemId: "weapon-1", actionId: "missing-action" }), /acción PF1 no encontrada/);
  assert.equal(useCalls, 0, "no existe fallback a cards ni fórmulas manuales");
});

test("PF1InventoryAdapter usa carga derivada e incluye contenido anidado sin mutarlo", async () => {
  const calls = [];
  const container = {
    id: "bag", type: "container", name: "Handy Haversack", isPhysical: true, isActive: true,
    system: { equipped: true, quantity: 1 }, actions: []
  };
  const potion = {
    id: "potion", type: "consumable", name: "Potion", isPhysical: true, isActive: false,
    inContainer: true, parentItem: container, canUse: true, charges: 2, maxCharges: 3,
    system: { equipped: true, quantity: 2, uses: { value: 2, max: 3 } }, actions: [{ id: "use" }],
    use: async (options) => { calls.push(options); return { resolved: true }; }
  };
  const actor = {
    isOwner: true, allItems: [container, potion],
    system: { attributes: { encumbrance: { carriedWeight: 38.5, levels: { heavy: 100 } } }, currency: { gp: 125, sp: 0, cp: 0, pp: 8 } }
  };
  const adapter = new PF1InventoryAdapter(actor);

  assert.deepEqual(adapter.getSummary(), {
    weight: 38.5, capacity: 100,
    currency: [{ id: "pp", value: 8 }, { id: "gp", value: 125 }]
  });
  const rows = adapter.listItems();
  assert.equal(rows.find(({ id }) => id === "potion").nested, true);
  assert.equal(rows.find(({ id }) => id === "potion").container, "Handy Haversack");
  assert.equal(rows.find(({ id }) => id === "potion").charges, "2/3");
  assert.equal(potion.system.equipped, true, "la lectura no cambia el estado PF1");
  await adapter.useItem("potion");
  assert.deepEqual(calls, [{ chatMessage: true, skipDialog: true }]);
});

test("FoundryChatAdapter respeta visible e isContentVisible y elimina HTML", () => {
  const adapter = new FoundryChatAdapter({ messages: [
    { id: "invisible", visible: false, content: "SECRET-A" },
    { id: "hidden", visible: true, isContentVisible: false, whisper: ["u1"], content: "SECRET-B", rolls: [{ total: 99 }] },
    { id: "roll", visible: true, isContentVisible: true, alias: "Valeros", content: "<b>Attack</b>\n\n13\n+8\n22", rolls: [{ formula: "1d20 + 8", total: 22, d20: { total: 14 }, bonus: 8 }] },
    { id: "text", visible: true, isContentVisible: true, alias: "Merisiel", content: "<p>Primera línea</p>\n\n<p>Segunda línea</p>" }
  ] });
  const rows = adapter.listMessages();

  assert.deepEqual(rows.map(({ id }) => id), ["hidden", "roll", "text"]);
  assert.equal(rows[0].content, "");
  assert.equal(rows[0].roll, null);
  assert.equal(rows[1].content, "", "la tarjeta HTML duplicada se omite en tiradas");
  assert.equal(rows[1].roll.total, 22);
  assert.equal(rows[1].roll.breakdown, "14 +8 →");
  assert.equal(rows[2].content, "Primera línea\nSegunda línea");
  assert.equal(JSON.stringify(rows).includes("SECRET"), false);
});

test("FoundryChatAdapter compacta la card PF1 y extrae ataque, daño y D20 inline", () => {
  const encodedRoll = (roll) => JSON.stringify(roll).replaceAll('"', "&quot;");
  const attackRoll = encodedRoll({
    formula: "1d20 + 10",
    total: 29,
    terms: [{ faces: 20, results: [{ result: 19, active: true }] }, { number: 10 }]
  });
  const damageRoll = encodedRoll({
    formula: "1d8 + 4",
    total: 12,
    terms: [{ faces: 8, results: [{ result: 8, active: true }] }, { number: 4 }]
  });
  const message = {
    id: "attack-card",
    visible: true,
    isContentVisible: true,
    speaker: { actor: "actor-1", alias: "Arquero Zen" },
    user: { id: "user-1" },
    content: `<div class="pf1 item-card">
      <header class="card-header"><h3>Ataque Arco Normal (Attack)</h3></header>
      <div class="chat-attack"><h4>Attack #1</h4>
        <a class="inline-roll inline-result" data-roll="${attackRoll}">29</a>
        <h4>Damage</h4><a class="inline-roll inline-result" data-roll="${damageRoll}">12</a>
        <p>Footnotes +1 bonus at ranges of up to 30 feet.</p>
      </div>
    </div>`
  };

  const summary = extractPF1AttackSummary(message);
  assert.equal(summary.label, "Ataque Arco Normal (Attack)");
  assert.deepEqual(summary.entries, [{
    index: 1,
    attackLabel: "Attack #1",
    attackTotal: 29,
    damageLabel: "Damage",
    damageTotal: 12,
    hasDamage: true,
    rollResult: {
      label: "Ataque Arco Normal (Attack)",
      naturalRoll: 19,
      modifier: 10,
      total: 29
    }
  }]);

  const adapter = new FoundryChatAdapter({ messages: [message] });
  const row = adapter.listMessages()[0];
  assert.equal(row.kind, "roll");
  assert.equal(row.content, "", "las notas extensas de la card no invaden el chat móvil");
  assert.equal(row.attack.entries[0].attackTotal, 29);
  assert.equal(row.attack.entries[0].damageTotal, 12);
  assert.deepEqual(adapter.attackRollResult(message), summary.rollResult);
});

test("FoundryChatAdapter prioriza system.rolls.attacks y resume Full Attack", () => {
  const d20 = (naturalRoll, modifier) => ({
    total: naturalRoll + modifier,
    terms: [{ faces: 20, results: [{ result: naturalRoll, active: true }] }]
  });
  const message = {
    visible: true,
    isContentVisible: true,
    content: "<div>Texto localizado que no necesita interpretar</div>",
    system: {
      action: { name: "Flurry of Bows" },
      rolls: { attacks: [
        { attack: d20(19, 10), damage: [{ total: 10 }, { total: 2 }] },
        { attack: d20(14, 5), damage: [{ total: 9 }] }
      ] }
    }
  };

  const summary = extractPF1AttackSummary(message);
  assert.equal(summary.label, "Flurry of Bows");
  assert.deepEqual(summary.entries.map(({ attackTotal, damageTotal }) => ({ attackTotal, damageTotal })), [
    { attackTotal: 29, damageTotal: 12 },
    { attackTotal: 19, damageTotal: 9 }
  ]);
  assert.deepEqual(summary.rollResult, {
    label: "Flurry of Bows", naturalRoll: 19, modifier: 10, total: 29
  });
});

test("FavoriteStore persiste favoritos por Actor y dominio", async () => {
  let value = {};
  const settings = { get: () => value, set: async (_module, _key, next) => { value = next; } };
  const store = new FavoriteStore({ settings });
  await store.toggle("actor-1", "skills", "per");
  await store.toggle("actor-1", "spells", "magic-missile");
  assert.deepEqual(store.list("actor-1", "skills"), ["per"]);
  assert.deepEqual(store.list("actor-1", "spells"), ["magic-missile"]);
  await store.toggle("actor-1", "skills", "per");
  assert.deepEqual(store.list("actor-1", "skills"), []);
});
