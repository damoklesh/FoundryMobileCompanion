import assert from "node:assert/strict";
import test from "node:test";

import { Dice3DService } from "../scripts/services/dice-3d-service.mjs";

test("reproduce la misma Roll mediante la API pública de Dice So Nice", async () => {
  const calls = [];
  const user = { id: "user-1" };
  const gameRef = {
    user,
    modules: new Map([["dice-so-nice", { active: true }]]),
    dice3d: {
      showForRoll: async (...args) => {
        calls.push(args);
        return true;
      }
    }
  };
  const service = new Dice3DService({ gameRef, logger: { debug: () => {} } });
  const roll = { formula: "1d20", total: 17 };

  assert.equal(service.isAvailable(), true);
  assert.equal(await service.showRoll(roll), true);
  assert.deepEqual(calls, [[roll, user, true]]);
});

test("es opcional y no intenta animar cuando Dice So Nice no está activo", async () => {
  const service = new Dice3DService({
    gameRef: { modules: new Map([["dice-so-nice", { active: false }]]) },
    logger: { debug: () => {} }
  });
  assert.equal(service.isAvailable(), false);
  assert.equal(await service.showRoll({ total: 12 }), false);
});

test("publica una sola vez y espera la animación asociada al ChatMessage", async () => {
  const events = [];
  const gameRef = {
    modules: new Map([["dice-so-nice", { active: true }]]),
    dice3d: {
      showForRoll: async () => true,
      waitFor3DAnimationByMessageID: async (id) => events.push(["wait", id])
    }
  };
  const service = new Dice3DService({ gameRef, logger: { debug: () => {} } });
  const roll = {
    async toMessage(data) {
      events.push(["message", data]);
      return { id: "message-1" };
    }
  };

  await service.publishRoll(roll, { flavor: "Shake" });
  assert.deepEqual(events, [
    ["message", { flavor: "Shake" }],
    ["wait", "message-1"]
  ]);
});

test("el opt-out 3D suspende solo el hook local durante la publicación", async () => {
  const hookStates = [];
  const gameRef = {
    modules: new Map([["dice-so-nice", { active: true }]]),
    dice3d: { showForRoll: async () => true, messageHookDisabled: false }
  };
  const service = new Dice3DService({ gameRef, logger: { debug: () => {} } });
  const roll = {
    async toMessage() {
      hookStates.push(gameRef.dice3d.messageHookDisabled);
      return { id: "message-2" };
    }
  };

  await service.publishRoll(roll, {}, { animate: false });
  assert.deepEqual(hookStates, [true]);
  assert.equal(gameRef.dice3d.messageHookDisabled, false);
});
