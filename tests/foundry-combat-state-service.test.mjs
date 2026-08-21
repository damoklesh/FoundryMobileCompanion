import assert from "node:assert/strict";
import test from "node:test";
import { FoundryCombatStateService, deriveCombatPhase } from "../scripts/foundry-combat-state-service.mjs";

function fixture({ started = true, current = "c1", next = "c2", own = ["c3"], canModify = true } = {}) {
  const combatants = own.map((id) => ({ id, actorId: "actor-1", initiative: 10 }));
  const combat = {
    id: "combat-1", started, round: 2, turn: 1,
    combatant: current ? { id: current } : null,
    nextCombatant: next ? { id: next } : null,
    combatants,
    isOwner: canModify,
    async nextTurn() { this.advanced = (this.advanced ?? 0) + 1; return this; }
  };
  return { combat, service: new FoundryCombatStateService({ actor: { id: "actor-1" }, gameRef: { combat, user: {} } }) };
}

test("deriva las cuatro fases sin conocer reglas del sistema", () => {
  assert.equal(deriveCombatPhase({ started: false, ownCombatantIds: ["a"] }), "normal");
  assert.equal(deriveCombatPhase({ started: true, ownCombatantIds: [], currentCombatantId: "a" }), "normal");
  assert.equal(deriveCombatPhase({ started: true, ownCombatantIds: ["a"], currentCombatantId: "x", nextCombatantId: "y" }), "waiting");
  assert.equal(deriveCombatPhase({ started: true, ownCombatantIds: ["a"], currentCombatantId: "x", nextCombatantId: "a" }), "upNext");
  assert.equal(deriveCombatPhase({ started: true, ownCombatantIds: ["a"], currentCombatantId: "a", nextCombatantId: "x" }), "activeTurn");
});

test("resuelve waiting, upNext y activeTurn desde Combat nativo", () => {
  const waiting = fixture({ current: "x", next: "y" }).service.getState();
  assert.equal(waiting.phase, "waiting");
  const next = fixture({ current: "x", next: "c3" }).service.getState();
  assert.equal(next.phase, "upNext");
  const active = fixture({ current: "c3", next: "x" }).service.getState();
  assert.equal(active.phase, "activeTurn");
  assert.equal(active.canEndTurn, true);
  assert.equal("combatants" in active, false);
});

test("endOwnTurn valida estado fresco y avanza una sola vez", async () => {
  const { combat, service } = fixture({ current: "c3" });
  await service.endOwnTurn();
  assert.equal(combat.advanced, 1);
  combat.combatant = { id: "other" };
  await assert.rejects(() => service.endOwnTurn());
  assert.equal(combat.advanced, 1);
});

test("canEndTurn usa canUserModify(user, action) y no invierte argumentos", () => {
  const { combat, service } = fixture({ current: "c3", canModify: false });
  const calls = [];
  combat.canUserModify = (...args) => { calls.push(args); return true; };
  assert.equal(service.getState().canEndTurn, true);
  assert.deepEqual(calls[0], [service.user, "update"]);
});
