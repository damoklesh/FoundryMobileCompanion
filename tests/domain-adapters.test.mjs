import assert from "node:assert/strict";
import test from "node:test";

import { FoundryChatAdapter } from "../scripts/adapters/foundry-chat-adapter.mjs";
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

test("PF1AttackAdapter obtiene acciones reales y llama ItemPF.use con actionId", async () => {
  const calls = [];
  const action = {
    id: "action-1", name: "Attack", canUse: true,
    range: { value: "60", units: "ft" }, damage: { parts: [{ formula: "1d6" }] },
    getLabels: () => ({ range: "60 ft", activation: "Attack action", damage: "1d6 piercing" })
  };
  const weapon = {
    id: "weapon-1", type: "weapon", name: "Shortbow", img: "bow.webp", hasAttack: true,
    actions: [action], system: { subType: "martial" },
    use: async (options) => { calls.push(options); return { resolved: true }; }
  };
  const actor = { isOwner: true, allItems: [weapon], token: { id: "token-1" } };
  const adapter = new PF1AttackAdapter(actor);
  const rows = adapter.listAttacks({ favorites: ["weapon-1:action-1"] });

  assert.equal(rows.length, 1);
  assert.equal(rows[0].range, "60 ft");
  assert.equal(rows[0].damage, "1d6 piercing");
  assert.equal(rows[0].favorite, true);
  await adapter.useAttack("weapon-1", "action-1");
  assert.deepEqual(calls, [{ actionId: "action-1", chatMessage: true, skipDialog: true, token: actor.token }]);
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
